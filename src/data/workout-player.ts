import * as v from 'valibot';
import {
  createWorkoutSession,
  updateWorkoutSession,
  workoutSessionSchema,
  type PlayerAction,
  type WorkoutSession,
} from '../domain/player/session';
import type { WorkoutPlan } from '../domain/workout';
import {
  remoteSessionSchema, sameSession, type HistoryOverview, type HistoryPage, type RemoteSession, type SessionRepository,
} from './session-repository';

const conflictSchema = v.object({ kind: v.picklist(['revision', 'other-active']), remote: remoteSessionSchema });
const syncEntrySchema = v.object({
  id: v.pipe(v.string(), v.uuid()),
  revision: v.nullable(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  pending: v.boolean(),
  attempt: v.nullable(workoutSessionSchema),
  conflict: v.nullable(conflictSchema),
});

const playerStorageSchema = v.pipe(
  v.object({
    schemaVersion: v.literal(1),
    active: v.nullable(workoutSessionSchema),
    finished: v.array(workoutSessionSchema),
    syncEntries: v.optional(v.array(syncEntrySchema), []),
  }),
  v.check(({ active, finished }) =>
    (!active || active.status === 'active' || active.status === 'paused') &&
    finished.every((session) => session.status === 'completed' || session.status === 'cancelled'),
  ),
);

type PlayerStorage = v.InferOutput<typeof playerStorageSchema>;
type SyncEntry = v.InferOutput<typeof syncEntrySchema>;
type SyncStatus = 'local' | 'idle' | 'syncing' | 'error';
type PlayerSnapshot = PlayerStorage & {
  status: 'loading' | 'ready' | 'storage-error';
  syncStatus: SyncStatus;
  unsynced: boolean;
  overview: HistoryOverview | null;
  overviewError: boolean;
  history: HistoryPage | null;
  historyStatus: 'idle' | 'loading' | 'error';
};

function isActive(session: WorkoutSession) {
  return session.status === 'active' || session.status === 'paused';
}

function getSession(value: PlayerStorage, id: string) {
  return value.active?.id === id ? value.active : value.finished.find((session) => session.id === id);
}

function newestFirst(a: WorkoutSession, b: WorkoutSession) {
  return (b.finishedAtMs ?? 0) - (a.finishedAtMs ?? 0);
}

function setSession(value: PlayerStorage, session: WorkoutSession) {
  const active = isActive(session);
  const finished = value.finished.filter(({ id }) => id !== session.id);
  if (!active) finished.push(session);
  return {
    ...value,
    active: active ? session : value.active?.id === session.id ? null : value.active,
    finished: finished.sort(newestFirst),
  };
}

function setEntry(value: PlayerStorage, entry: SyncEntry) {
  return { ...value, syncEntries: [...value.syncEntries.filter(({ id }) => id !== entry.id), entry] };
}

function emptyEntry(id: string): SyncEntry {
  return { id, revision: null, pending: true, attempt: null, conflict: null };
}

function takeRemote(value: PlayerStorage, remote: RemoteSession) {
  const previous = getSession(value, remote.session.id);
  const session = previous && !sameSession(previous, remote.session)
    ? { ...remote.session, version: previous.version + 1 }
    : previous ?? remote.session;
  return setEntry(setSession(value, session), {
    ...emptyEntry(session.id), pending: false, revision: remote.revision,
  });
}

function initialSnapshot(session: WorkoutSession) {
  const unilateral = new Set(session.progress.steps.filter((step) => step.unilateral).map(({ item }) => item.exerciseId));
  return createWorkoutSession(session.plan, session.id, session.startedAtMs, unilateral, session.sourceWorkoutId);
}

export function createWorkoutPlayer(
  userId: string,
  mock: boolean,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
  repository: SessionRepository | null = null,
) {
  const key = `mnlo:workout-player:${mock ? 'dev' : 'account'}:${userId}`;
  const empty: PlayerStorage = { schemaVersion: 1, active: null, finished: [], syncEntries: [] };
  const listeners = new Set<() => void>();
  const initial: PlayerSnapshot = {
    ...empty, status: 'loading', syncStatus: repository ? 'idle' : 'local', unsynced: false,
    overview: null, overviewError: false, history: null, historyStatus: 'idle',
  };
  let snapshot = initial;
  let lastResult: WorkoutSession | null = null;
  let owner: AbortController | null = null;
  let running: AbortController | null = null;
  let shouldReadRemote = false;
  let refreshVersion = 0;
  let overviewVersion = 0;
  let pageVersion = 0;
  let loaded: { raw: string | null; value: PlayerStorage } | undefined;

  function publish(changes: Partial<PlayerSnapshot>) {
    snapshot = { ...snapshot, ...changes };
    listeners.forEach((listener) => listener());
  }

  function publishReady(value: PlayerStorage) {
    const finished = lastResult ? [...value.finished, lastResult].sort(newestFirst) : value.finished;
    const unsynced = value.finished.length > 0 || (value.active !== null &&
      !value.syncEntries.some((entry) => entry.id === value.active?.id && !entry.pending));
    publish({ ...value, finished, status: 'ready', unsynced });
  }

  function load() {
    const raw = storage.getItem(key);
    if (loaded?.raw === raw) return loaded.value;
    if (raw === null) {
      lastResult = null;
      snapshot = initial;
    }
    const value = raw === null ? empty : v.parse(playerStorageSchema, JSON.parse(raw));
    loaded = { raw, value };
    return value;
  }

  function persist(value: PlayerStorage) {
    let result = lastResult;
    // Completed server rows are immutable. Only the active session and the outbox need to survive a reload.
    if (repository && value.finished.length) {
      const synced = new Set(value.syncEntries.filter((entry) =>
        !entry.pending && !entry.conflict && !entry.attempt && entry.revision !== null && entry.id !== value.active?.id
      ).map(({ id }) => id));
      if (synced.size) {
        const latest = value.finished.find(({ id }) => synced.has(id));
        if (latest && (!result || newestFirst(latest, result) <= 0)) result = latest;
        value = {
          ...value,
          finished: value.finished.filter(({ id }) => !synced.has(id)),
          syncEntries: value.syncEntries.filter(({ id }) => !synced.has(id)),
        };
      }
    }
    const raw = JSON.stringify(value);
    if (loaded?.raw !== raw) storage.setItem(key, raw);
    if (result !== lastResult) overviewVersion++;
    lastResult = result;
    loaded = { raw, value };
    publishReady(value);
  }

  async function transaction<Result>(change: () => Result, onError: Result): Promise<Result> {
    try {
      return typeof navigator !== 'undefined' && navigator.locks
        ? await navigator.locks.request(key, async () => change())
        : change();
    } catch {
      publish({ status: 'storage-error' });
      return onError;
    }
  }

  function reload() {
    try {
      publishReady(load());
    } catch {
      publish({ status: 'storage-error' });
    }
  }

  // Reading the archive must not hold the cross-tab lock for progress uploads.
  async function refreshOverview(client: SessionRepository, signal: AbortSignal) {
    const version = ++overviewVersion;
    try {
      const overview = await client.overview(snapshot.overview?.total ?? -1, signal);
      if (signal.aborted || version !== overviewVersion) return;
      if (overview) {
        let { finished } = snapshot;
        if (lastResult && overview.latestId !== lastResult.id) {
          finished = finished.filter((item) => item !== lastResult);
          lastResult = null;
        }
        // The first page may already be loading alongside the initial overview.
        if (snapshot.overview || snapshot.overviewError) {
          pageVersion++;
          publish({ finished, overview, overviewError: false, history: null, historyStatus: 'idle' });
        } else publish({ finished, overview });
      } else if (snapshot.overviewError) publish({ overviewError: false });
    } catch {
      if (!signal.aborted && version === overviewVersion) publish({ overviewError: true });
    }
  }

  function synchronize() {
    if (!owner || !repository || running === owner) return;
    const client = repository;
    const controller = owner;
    const { signal } = controller;
    const refreshAtStart = refreshVersion;
    running = controller;
    publish({ syncStatus: 'syncing' });

    async function flush() {
      while (!signal.aborted) {
        const job = await transaction(() => {
          if (signal.aborted) return null;
          let value = load();

          // Compact older caches even if the next network request fails.
          if (value.finished.length && value.syncEntries.some((entry) => !entry.pending && entry.id !== value.active?.id)) {
            persist(value);
            value = load();
          }

          // Local sessions from before server sync was enabled enter the same queue.
          const legacy = [value.active, ...value.finished].find((session) =>
            session && !value.syncEntries.some(({ id }) => id === session.id));
          if (legacy) {
            value = setEntry(value, emptyEntry(legacy.id));
            persist(value);
          }

          const candidates = value.syncEntries.filter(({ pending, conflict }) => pending && !conflict);
          const entry = candidates.find(({ revision }) => revision !== null) ??
            candidates.sort((a, b) => (getSession(value, a.id)?.startedAtMs ?? 0) - (getSession(value, b.id)?.startedAtMs ?? 0))[0];
          const session = entry && getSession(value, entry.id);
          if (!entry || !session) return null;

          const attempt = entry.attempt ?? (entry.revision === null ? initialSnapshot(session) : session);
          if (!entry.attempt) persist(setEntry(value, { ...entry, attempt }));
          return { entry, attempt };
        }, null);
        if (signal.aborted || snapshot.status === 'storage-error') return;

        if (job) {
          const { entry, attempt } = job;
          const result = entry.revision === null
            ? await client.insert(attempt, signal)
            : { kind: 'row' as const, row: await client.update(attempt, entry.revision, signal) };
          const written = await transaction(() => {
            if (signal.aborted) return false;
            const value = load();
            const latest = getSession(value, entry.id);
            if (!latest) return false;

            if (result.kind === 'other-active' || (!sameSession(attempt, result.row.session) && !sameSession(latest, result.row.session))) {
              if (result.kind === 'other-active') shouldReadRemote = true;
              persist(setEntry(value, {
                ...entry, attempt: null,
                conflict: { kind: result.kind === 'other-active' ? 'other-active' : 'revision', remote: result.row },
              }));
              return true;
            }

            persist(setEntry(value, {
              ...entry, attempt: null, revision: result.row.revision,
              pending: !sameSession(latest, result.row.session),
            }));
            if (!isActive(result.row.session)) shouldReadRemote = true;
            return true;
          }, false);
          if (!written) return;
        } else if (shouldReadRemote) {
          shouldReadRemote = false;
          // A session active on this device may already be finished on another one.
          const watched = snapshot.syncEntries.filter((entry) =>
            entry.id === snapshot.active?.id || entry.conflict?.kind === 'revision');
          const rows = await client.syncRows(watched.map(({ id }) => id), signal);
          const written = await transaction(() => {
            if (signal.aborted) return false;
            let value = load();
            const remoteActive = rows.find(({ session }) => isActive(session));
            for (const entry of value.syncEntries) {
              if (entry.conflict?.kind === 'other-active' && !remoteActive) {
                value = setEntry(value, { ...entry, conflict: null });
              }
            }
            // Apply terminal rows first, so a newly started session cannot hide the previous result.
            for (const row of [...rows.filter(({ session }) => !isActive(session)), ...(remoteActive ? [remoteActive] : [])]) {
              const entry = value.syncEntries.find(({ id }) => id === row.session.id);
              if (entry?.pending) {
                if (entry.conflict?.kind === 'revision') {
                  value = setEntry(value, { ...entry, conflict: { kind: 'revision', remote: row } });
                }
                continue;
              }
              if (isActive(row.session) && value.active && value.active.id !== row.session.id) {
                const local = value.syncEntries.find(({ id }) => id === value.active?.id);
                if (local?.pending) {
                  value = setEntry(value, { ...local, conflict: { kind: 'other-active', remote: row } });
                  continue;
                }
              }
              value = takeRemote(value, row);
            }
            persist(value);
            return true;
          }, false);
          if (!written) return;
          void refreshOverview(client, signal);
        } else {
          return;
        }
      }
    }

    const operation = typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(`${key}:sync`, { signal }, flush)
      : flush();
    void operation.then(() => {
      if (!signal.aborted) publish({ syncStatus: 'idle' });
    }).catch(() => {
      if (!signal.aborted) {
        shouldReadRemote = true;
        publish({ syncStatus: 'error' });
      }
    }).finally(() => {
      if (running === controller) running = null;
      // An online event can arrive before an earlier offline request rejects.
      if (!signal.aborted && snapshot.status === 'ready' &&
        (snapshot.syncStatus === 'idle' || refreshVersion !== refreshAtStart) &&
        (shouldReadRemote || snapshot.syncEntries.some(({ pending, conflict }) => pending && !conflict))) synchronize();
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

  function disconnect() {
    owner?.abort();
    owner = null;
    if (snapshot.historyStatus === 'loading') publish({ historyStatus: 'idle' });
  }

  function markPending(value: PlayerStorage, id: string) {
    if (!repository) return value;
    const existing = value.syncEntries.find((entry) => entry.id === id);
    return setEntry(value, { ...(existing ?? emptyEntry(id)), pending: true });
  }

  return {
    key,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    connect() {
      owner = new AbortController();
      refresh();
      return disconnect;
    },
    disconnect,
    reload,
    refresh,
    async loadHistory() {
      const { history, historyStatus } = snapshot;
      if (!repository || !owner || historyStatus === 'loading' || (history && !history.next)) return;
      const { signal } = owner;
      const version = pageVersion;
      publish({ historyStatus: 'loading' });
      try {
        const page = await repository.history(history?.next ?? null, signal);
        if (signal.aborted || version !== pageVersion) return;
        const items = history ? [...history.items, ...page.items] : page.items;
        publish({ history: { items, next: page.next }, historyStatus: 'idle' });
      } catch {
        if (!signal.aborted && version === pageVersion) publish({ historyStatus: 'error' });
      }
    },
    detail: repository?.detail,
    async start(plan: WorkoutPlan, unilateralIds: ReadonlySet<string>, sourceWorkoutId: string | null = null) {
      const current = owner;
      const result = await transaction<'started' | 'existing' | 'error'>(() => {
        if (!current || current.signal.aborted) return 'error';
        const value = load();
        if (value.active) {
          publishReady(value);
          return 'existing';
        }
        const active = createWorkoutSession(plan, crypto.randomUUID(), Date.now(), unilateralIds, sourceWorkoutId);
        persist(markPending(setSession(value, active), active.id));
        return 'started';
      }, 'error');
      if (result === 'started') synchronize();
      return result;
    },
    async act(id: string, version: number, action: PlayerAction) {
      const current = owner;
      const updated = await transaction(() => {
        if (!current || current.signal.aborted) return false;
        const value = load();
        const active = value.active;
        if (!active || active.id !== id || active.version !== version) {
          publishReady(value);
          return false;
        }
        const next = updateWorkoutSession(active, action, Date.now());
        if (active === next) return false;
        persist(markPending(setSession(value, next), id));
        return true;
      }, false);
      if (updated) synchronize();
      return updated;
    },
    async resolve(id: string, choice: 'local' | 'remote') {
      const current = owner;
      const resolved = await transaction(() => {
        if (!current || current.signal.aborted) return false;
        let value = load();
        const entry = value.syncEntries.find((item) => item.id === id);
        if (!entry?.conflict) return false;
        const { kind, remote } = entry.conflict;
        if (choice === 'local') {
          if (kind !== 'revision' || !isActive(remote.session)) return false;
          persist(setEntry(value, { ...entry, revision: remote.revision, attempt: null, conflict: null, pending: true }));
          return true;
        }
        if (kind === 'other-active') {
          if (value.active?.id === remote.session.id) return true;
          // A finished local session can be uploaded after the server's active session ends.
          if (value.active?.id === id) value = {
            ...value, active: null, syncEntries: value.syncEntries.filter((item) => item.id !== id),
          };
          else if (value.active && value.active.id !== remote.session.id) return false;
        } else if (isActive(remote.session) && value.active && value.active.id !== id) {
          return false;
        }
        persist(takeRemote(value, remote));
        return true;
      }, false);
      if (resolved) refresh();
      return resolved;
    },
    clear() {
      return transaction(() => {
        storage.removeItem(key);
        loaded = undefined;
        lastResult = null;
        publish({ ...initial, status: 'ready' });
        return true;
      }, false);
    },
  };
}

export type WorkoutPlayer = ReturnType<typeof createWorkoutPlayer>;
