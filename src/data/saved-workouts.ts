import * as v from 'valibot';
import { savedWorkoutSchema, type SavedWorkout } from '../domain/saved-workout';
import type { WorkoutPlan } from '../domain/workout';
import type { createUserRepository } from './user-repository';

const operationSchema = v.picklist(['create', 'update', 'delete']);
const localWorkoutSchema = v.object({
  workout: savedWorkoutSchema,
  pending: v.boolean(),
  change: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0)), 0),
  operation: v.optional(operationSchema),
  attempt: v.optional(v.object({
    change: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    operation: operationSchema,
    workout: savedWorkoutSchema,
  })),
  conflict: v.optional(v.object({ remote: v.nullable(savedWorkoutSchema) })),
});
type LocalWorkout = v.InferOutput<typeof localWorkoutSchema>;
type Repository = Pick<ReturnType<typeof createUserRepository>, 'listSavedWorkouts' | 'createSavedWorkout' |
  'getSavedWorkout' | 'updateSavedWorkout' | 'deleteSavedWorkout'>;
type Status = 'loading' | 'idle' | 'syncing' | 'sync-error' | 'storage-error';

export function createSavedWorkoutsStore(userId: string, repository: Repository | null, getStorage: () => Storage) {
  const prefix = `mnlo:saved-workouts:${repository ? 'account' : 'dev'}:${userId}:`;
  const listeners = new Set<() => void>();
  let snapshot: { programs: LocalWorkout[]; status: Status } = { programs: [], status: 'loading' };
  let owner: AbortController | null = null;
  let running: AbortController | null = null;
  let shouldReadRemote = false;
  let refreshVersion = 0;

  function publish(status: Status, programs = snapshot.programs) {
    snapshot = { programs, status };
    listeners.forEach((listener) => listener());
  }

  function readLocal() {
    const storage = getStorage();
    const entries: LocalWorkout[] = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      let json: unknown;
      try {
        json = JSON.parse(raw);
      } catch {
        continue;
      }
      const result = v.safeParse(localWorkoutSchema, json);
      if (result.success && key === prefix + result.output.workout.id) entries.push(result.output);
    }
    return entries.sort((a, b) => b.workout.updated_at.localeCompare(a.workout.updated_at));
  }

  function writeLocal(value: LocalWorkout) {
    getStorage().setItem(prefix + value.workout.id, JSON.stringify(value));
  }

  function removeLocal(id: string) {
    getStorage().removeItem(prefix + id);
  }

  function reload() {
    try {
      publish(snapshot.status === 'storage-error' ? 'idle' : snapshot.status, readLocal());
    } catch {
      publish('storage-error');
    }
  }

  async function withStorage<T>(change: () => T) {
    return typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(`${prefix}storage`, async () => change())
      : change();
  }

  async function submit(
    client: Repository, attempt: NonNullable<LocalWorkout['attempt']>, signal: AbortSignal,
  ): Promise<{ ok: true; workout?: SavedWorkout } | { ok: false; remote: SavedWorkout | null }> {
    const { workout, operation } = attempt;
    if (operation === 'update') return client.updateSavedWorkout(workout, signal);
    if (operation === 'delete') return client.deleteSavedWorkout(workout, signal);
    try {
      return { ok: true as const, workout: await client.createSavedWorkout(workout, signal) };
    } catch (error) {
      if (signal.aborted) throw error;
      const remote = await client.getSavedWorkout(workout.id, signal);
      if (!remote) throw error;
      return { ok: false as const, remote };
    }
  }

  function synchronize() {
    if (!owner || !repository || running === owner) return;
    const controller = owner;
    const client = repository;
    const { signal } = controller;
    const refreshAtStart = refreshVersion;
    running = controller;

    async function flush() {
      while (!signal.aborted) {
        const attempt = await withStorage(() => {
          if (signal.aborted) return;
          const entries = readLocal();
          const next = entries.find((entry) => entry.pending && !entry.conflict);
          if (!next) return;
          const attempt = next.attempt ?? {
            operation: next.operation ?? 'create', change: next.change, workout: next.workout,
          };
          if (!next.attempt) writeLocal({ ...next, attempt });
          publish('syncing', entries);
          return attempt;
        });

        if (attempt) {
          const result = await submit(client, attempt, signal);
          await withStorage(() => {
            if (signal.aborted) return;
            const latest = readLocal().find(({ workout }) => workout.id === attempt.workout.id);
            if (!latest) return;
            if (!result.ok) {
              writeLocal({ ...latest, attempt: undefined, conflict: { remote: result.remote } });
            } else if (result.workout) {
              if (latest.change === attempt.change) {
                writeLocal({ workout: result.workout, pending: false, change: latest.change });
              } else {
                writeLocal({
                  ...latest,
                  workout: { ...latest.workout, revision: result.workout.revision },
                  operation: latest.operation === 'delete' ? 'delete' : 'update',
                  attempt: undefined,
                });
              }
            } else {
              removeLocal(latest.workout.id);
            }
          });
        } else if (shouldReadRemote) {
          shouldReadRemote = false;
          const remote = await client.listSavedWorkouts(signal);
          await withStorage(() => {
            if (signal.aborted) return;
            const remoteIds = new Set(remote.map((workout) => workout.id));
            const current = new Map(readLocal().map((entry) => [entry.workout.id, entry]));
            for (const workout of remote) {
              const entry = current.get(workout.id);
              if (!entry?.pending) writeLocal({ workout, pending: false, change: entry?.change ?? 0 });
              else if (entry.conflict) writeLocal({ ...entry, conflict: { remote: workout } });
            }
            for (const entry of current.values()) {
              if (!remoteIds.has(entry.workout.id)) {
                if (!entry.pending) removeLocal(entry.workout.id);
                else if (entry.conflict) writeLocal({ ...entry, conflict: { remote: null } });
              }
            }
          });
        } else {
          if (!signal.aborted) publish('idle', readLocal());
          return;
        }
      }
    }

    const operation = typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(`${prefix}sync`, { signal }, flush)
      : flush();
    void operation.catch(() => {
      if (!signal.aborted) {
        shouldReadRemote = true;
        try {
          publish('sync-error', readLocal());
        } catch {
          publish('storage-error');
        }
      }
    }).finally(() => {
      if (running === controller) running = null;
      if (!signal.aborted && snapshot.status !== 'storage-error' &&
        (snapshot.status === 'idle' || refreshVersion !== refreshAtStart) &&
        (shouldReadRemote || snapshot.programs.some(({ pending, conflict }) => pending && !conflict))) synchronize();
    });
  }

  function refresh() {
    reload();
    if (repository && snapshot.status !== 'storage-error') {
      shouldReadRemote = true;
      refreshVersion += 1;
      synchronize();
    }
  }

  function stop() {
    owner?.abort();
    owner = null;
  }

  async function changeLocal(change: () => boolean) {
    const current = owner;
    try {
      const updated = await withStorage(() => Boolean(current && !current.signal.aborted && change()));
      if (updated) {
        reload();
        synchronize();
      }
      return updated;
    } catch {
      publish('storage-error');
      return false;
    }
  }

  return {
    prefix,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start() {
      owner = new AbortController();
      publish(repository ? 'loading' : 'idle');
      refresh();
      return stop;
    },
    stop,
    refresh,
    reload,
    save(id: string, name: string, plan: WorkoutPlan) {
      if (!owner) return false;
      try {
        const programs = readLocal();
        if (!programs.some(({ workout }) => workout.id === id)) {
          const now = new Date().toISOString();
          const workout = v.parse(savedWorkoutSchema, {
            id, name, plan, revision: 0, created_at: now, updated_at: now,
          });
          writeLocal({ workout, pending: Boolean(repository), change: 0 });
        }
        publish(repository ? 'syncing' : 'idle', readLocal());
        synchronize();
        return true;
      } catch {
        publish('storage-error');
        return false;
      }
    },
    edit(id: string, change: number, revision: number, name: string, plan: WorkoutPlan) {
      return changeLocal(() => {
        const entry = readLocal().find(({ workout }) => workout.id === id);
        if (!entry || entry.change !== change || entry.workout.revision !== revision || entry.operation === 'delete') return false;
        const workout = v.parse(savedWorkoutSchema, {
          ...entry.workout, name, plan, updated_at: new Date().toISOString(),
        });
        const operation = entry.pending ? entry.operation ?? 'create' : 'update';
        writeLocal({ ...entry, workout, pending: Boolean(repository), change: change + 1, operation });
        return true;
      });
    },
    remove(id: string, change: number, revision: number) {
      return changeLocal(() => {
        const entry = readLocal().find(({ workout }) => workout.id === id);
        if (!entry || entry.change !== change || entry.workout.revision !== revision) return false;
        if (!repository || (entry.pending && (!entry.operation || entry.operation === 'create') && !entry.attempt && !entry.conflict)) {
          removeLocal(id);
        } else {
          writeLocal({ ...entry, operation: 'delete', pending: true, change: change + 1 });
        }
        return true;
      });
    },
    resolve(id: string, choice: 'local' | 'remote') {
      return changeLocal(() => {
        const entry = readLocal().find(({ workout }) => workout.id === id);
        if (!entry?.conflict) return false;
        const { remote } = entry.conflict;
        if (choice === 'remote') {
          if (remote) writeLocal({ workout: remote, pending: false, change: entry.change + 1 });
          else removeLocal(id);
        } else if (!remote && entry.operation === 'delete') {
          removeLocal(id);
        } else {
          writeLocal({
            ...entry,
            workout: { ...entry.workout, revision: remote?.revision ?? 0 },
            operation: remote ? entry.operation === 'delete' ? 'delete' : 'update' : 'create',
            conflict: undefined,
            attempt: undefined,
          });
        }
        return true;
      });
    },
    clear() {
      stop();
      try {
        const storage = getStorage();
        for (let index = storage.length - 1; index >= 0; index--) {
          const key = storage.key(index);
          if (key?.startsWith(prefix)) storage.removeItem(key);
        }
        publish('idle', []);
      } catch {
        publish('storage-error', []);
      }
    },
  };
}

export type SavedWorkoutsStore = ReturnType<typeof createSavedWorkoutsStore>;
