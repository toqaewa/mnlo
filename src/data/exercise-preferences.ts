import * as v from 'valibot';
import type { ExercisePreference, StoredPreference } from '../domain/exercise';

const row = { exerciseId: v.pipe(v.string(), v.nonEmpty()) };
const saved = v.object({ ...row, preference: v.picklist(['favorite', 'excluded']) });
const change = v.object({ ...row, preference: v.picklist(['favorite', 'excluded', 'neutral']) });
const cacheSchema = v.object({ saved: v.nullable(v.array(saved)), pending: v.array(change) });

type Cache = v.InferOutput<typeof cacheSchema>;
type PreferenceRepository = {
  listPreferences(signal: AbortSignal): Promise<NonNullable<Cache['saved']>>;
  setPreference(exerciseId: string, preference: ExercisePreference, signal: AbortSignal): Promise<void>;
};

type SyncStatus = 'loading' | 'saving' | 'saved' | 'sync-error' | 'storage-error' | 'local';

function applyPreference(saved: NonNullable<Cache['saved']>, change: Cache['pending'][number]) {
  const others = saved.filter(({ exerciseId }) => exerciseId !== change.exerciseId);
  return change.preference === 'neutral'
    ? others
    : [...others, { exerciseId: change.exerciseId, preference: change.preference }];
}

export function createPreferenceStore(
  userId: string,
  repository: PreferenceRepository | null,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
) {
  const key = `mnlo:exercise-preferences:${repository ? 'account' : 'dev'}:${userId}`;
  const empty = { saved: repository ? null : [], pending: [] };
  const listeners = new Set<() => void>();
  let cache: Cache = empty;
  let controller: AbortController | null = null;
  let running: AbortController | null = null;
  let refreshNeeded = Boolean(repository);
  let refreshVersion = 0;

  function makeSnapshot(status: SyncStatus) {
    return {
      status,
      known: cache.saved !== null,
      unsynced: cache.pending.length > 0,
      values: new Map<string, StoredPreference>(
        cache.pending.reduce(applyPreference, cache.saved ?? [])
          .map(({ exerciseId, preference }) => [exerciseId, preference]),
      ) as ReadonlyMap<string, StoredPreference>,
    };
  }

  let snapshot = makeSnapshot(repository ? 'loading' : 'local');

  function publish(status: SyncStatus) {
    snapshot = makeSnapshot(status);
    listeners.forEach((listener) => listener());
  }

  function load() {
    let stored: string | null;
    try {
      stored = storage.getItem(key);
    } catch {
      publish('storage-error');
      return false;
    }

    try {
      cache = stored ? v.parse(cacheSchema, JSON.parse(stored)) : empty;
    } catch {
      cache = empty;
    }
    return true;
  }

  function persist(next: Cache) {
    try {
      storage.setItem(key, JSON.stringify(next));
      cache = next;
      return true;
    } catch {
      publish('storage-error');
      return false;
    }
  }

  function withLock<T>(suffix: string, callback: () => T | Promise<T>, signal?: AbortSignal): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.locks) {
      return navigator.locks.request(`${key}:${suffix}`, { signal }, callback);
    }
    return Promise.resolve().then(callback);
  }

  function updateCache(update: (current: Cache) => Cache, signal: AbortSignal) {
    return withLock('storage', () => !signal.aborted && load() && persist(update(cache)), signal);
  }

  function synchronize() {
    if (!repository || !controller || running === controller) return;
    const owner = controller;
    const { signal } = owner;
    const client = repository;
    const refreshAtStart = refreshVersion;
    running = owner;

    async function flush() {
      if (signal.aborted || !load()) return;
      publish(cache.saved === null ? 'loading' : 'saving');

      while (!signal.aborted) {
        const next = cache.pending[0];
        if (next) {
          await client.setPreference(next.exerciseId, next.preference, signal);
          if (!await updateCache((current) => ({
            saved: applyPreference(current.saved ?? [], next),
            // A newer choice made during this request remains queued.
            pending: current.pending.filter((change) => (
              change.exerciseId !== next.exerciseId || change.preference !== next.preference
            )),
          }), signal)) return;
        } else if (refreshNeeded) {
          refreshNeeded = false;
          const saved = await client.listPreferences(signal);
          if (!await updateCache((current) => ({ ...current, saved }), signal)) return;
        } else {
          publish('saved');
          return;
        }
      }
    }

    // Only one tab can send updates for this account at a time when Web Locks are available.
    void withLock('sync', flush, signal).catch(() => {
      if (signal.aborted) return;
      refreshNeeded = true;
      publish('sync-error');
    }).finally(() => {
      if (running === owner) running = null;
      if (!signal.aborted && snapshot.status !== 'storage-error' &&
        refreshVersion !== refreshAtStart && refreshNeeded) synchronize();
    });
  }

  function refresh() {
    if (!load()) return;
    refreshNeeded = true;
    refreshVersion += 1;
    if (repository) synchronize();
    else publish('local');
  }

  function stop() {
    controller?.abort();
    controller = null;
  }

  return {
    key,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start() {
      controller = new AbortController();
      refresh();
      return stop;
    },
    stop,
    refresh,
    reload() {
      if (load()) publish(snapshot.status);
    },
    async change(exerciseId: string, preference: ExercisePreference) {
      if (!controller) return;
      const { signal } = controller;
      const next = { exerciseId, preference };
      try {
        const updated = await updateCache((current) => repository
          ? { ...current, pending: [...current.pending.filter((item) => item.exerciseId !== exerciseId), next] }
          : { ...current, saved: applyPreference(current.saved ?? [], next) }, signal);
        if (!updated || signal.aborted) return;
        publish(repository ? 'saving' : 'local');
        synchronize();
      } catch {
        if (!signal.aborted) publish('storage-error');
      }
    },
    async clear() {
      stop();
      cache = empty;
      try {
        await withLock('storage', () => storage.removeItem(key));
      } catch {
        publish('storage-error');
      }
    },
  };
}

export type PreferenceStore = ReturnType<typeof createPreferenceStore>;
