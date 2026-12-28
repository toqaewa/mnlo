import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { createWorkoutSession, updateWorkoutSession, type WorkoutSession } from '../domain/player/session';
import { generateWorkout } from '../domain/workout-engine/generate-workout';
import { testCatalog } from '../domain/workout-engine/workout-test-catalog';
import type { Database } from './database';
import { createSessionRepository, historyPageSize, type RemoteSession, type SessionRepository } from './session-repository';
import { createWorkoutPlayer } from './workout-player';

const result = generateWorkout({
  categories: ['full_body'], durationMinutes: 30, favoriteIds: [], excludedIds: [], seed: 1,
}, testCatalog);
if (!result.ok) throw new Error(result.message);
const { plan } = result;

const userId = 'c61e74ed-9b90-4400-b124-30d31e883099';
const remoteId = '95e671f5-8741-45b1-8123-a37d56436e2a';
const timestamp = 2000;
const serverSource = '6b10e64b-f7fc-4ed8-bede-7e53cbdd440e';

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

function mockServer() {
  const records = new Map<string, RemoteSession>();
  const writes: string[] = [];
  let offline = false;
  let loseUpdate = false;
  const active = (session: WorkoutSession) => session.status === 'active' || session.status === 'paused';
  const finished = () => [...records.values()].map(({ session }) => session).filter((session) => !active(session))
    .sort((a, b) => b.finishedAtMs! - a.finishedAtMs! || b.id.localeCompare(a.id));

  const repo: SessionRepository = {
    async syncRows(watched) {
      if (offline) throw new Error('offline');
      return [...records.values()].filter(({ session }) => active(session) || watched.includes(session.id));
    },
    async overview(knownCount) {
      const items = finished();
      return items.length === knownCount ? null : { total: items.length, latestId: items[0]?.id ?? null, familiarIds: [] };
    },
    async history(cursor) {
      if (offline) throw new Error('offline');
      const all = finished();
      const offset = cursor ? all.findIndex(({ id }) => id === cursor.id) + 1 : 0;
      const items = all.slice(offset, offset + historyPageSize);
      const last = items.at(-1);
      return {
        items,
        next: last && offset + items.length < all.length ? { finishedAt: new Date(last.finishedAtMs!).toISOString(), id: last.id } : null,
      };
    },
    async detail(id) {
      return finished().find((item) => item.id === id) ?? null;
    },
    async insert(session) {
      if (offline) throw new Error('offline');
      const existing = records.get(session.id);
      if (existing) return { kind: 'row', row: existing };
      const other = [...records.values()].find(({ session }) => active(session));
      if (other) return { kind: 'other-active', row: other };
      const row = { session: structuredClone(session), revision: 0 };
      records.set(session.id, row);
      writes.push('insert:' + session.status);
      return { kind: 'row', row };
    },
    async update(session, revision) {
      if (offline) throw new Error('offline');
      const current = records.get(session.id);
      if (!current) throw new Error('Missing row');
      if (current.revision !== revision || !active(current.session)) return current;
      const row = { session: structuredClone(session), revision: revision + 1 };
      records.set(session.id, row);
      writes.push('update:' + session.status);
      if (loseUpdate) {
        loseUpdate = false;
        offline = true;
        throw new Error('lost response');
      }
      return row;
    },
  };
  return {
    repo, writes, records,
    offline(value: boolean) { offline = value; },
    loseNextUpdate() { loseUpdate = true; },
  };
}

describe('session synchronization', () => {
  it('keeps confirmed history on the server and only current progress on disk', async () => {
    const disk = memoryStorage();
    const server = mockServer();
    const player = createWorkoutPlayer(userId, false, disk, server.repo);
    for (let i = 0; i < 250; i++) {
      const active = createWorkoutSession(plan, crypto.randomUUID(), timestamp + i, new Set());
      const session = updateWorkoutSession(active, { type: 'finish', cancel: true }, 4000 + i);
      server.records.set(session.id, { revision: 1, session });
    }
    const history = vi.spyOn(server.repo, 'history');
    const detail = vi.spyOn(server.repo, 'detail');
    player.connect();
    await vi.waitFor(() => expect(player.getSnapshot().overview?.total).toBe(250));
    expect(player.getSnapshot().finished).toEqual([]);
    expect(history).not.toHaveBeenCalled();
    expect(detail).not.toHaveBeenCalled();
    await Promise.all([player.loadHistory(), player.loadHistory()]);
    expect(player.getSnapshot().history?.items).toHaveLength(20);
    expect(history).toHaveBeenCalledTimes(1);
    server.offline(true);
    await player.loadHistory();
    expect(player.getSnapshot().historyStatus).toBe('error');
    expect(player.getSnapshot().history?.items).toHaveLength(20);
    server.offline(false);
    await player.loadHistory();
    expect(history.mock.calls[2]?.[0]).toEqual(history.mock.calls[1]?.[0]);
    player.refresh();
    await vi.waitFor(() => expect(player.getSnapshot().syncStatus).toBe('idle'));
    expect(player.getSnapshot().history?.items).toHaveLength(40);
    expect(history).toHaveBeenCalledTimes(3);
    await player.start(plan, new Set());
    const current = player.getSnapshot().active!;
    await player.act(current.id, current.version, { type: 'pause' });
    await vi.waitFor(() => expect(server.records.get(current.id)?.session.status).toBe('paused'));
    expect(JSON.parse(disk.getItem(player.key)!)).toMatchObject({
      active: { id: current.id, status: 'paused' }, finished: [], syncEntries: [{ id: current.id }],
    });
    player.disconnect();

    server.offline(true);
    const reopened = createWorkoutPlayer(userId, false, disk, server.repo);
    reopened.connect();
    await vi.waitFor(() => expect(reopened.getSnapshot().syncStatus).toBe('error'));
    expect(reopened.getSnapshot()).toMatchObject({ active: { status: 'paused' }, finished: [] });
    server.offline(false);
    reopened.refresh();
    await vi.waitFor(() => expect(reopened.getSnapshot().overview?.total).toBe(250));
    expect(reopened.getSnapshot().history).toBeNull();
    await reopened.loadHistory();
    expect(reopened.getSnapshot().history?.items[0]?.finishedAtMs).toBe(4249);
    reopened.disconnect();
  });

  it('refreshes a finished session from another device and ignores an outdated history page', async () => {
    const server = mockServer();
    const first = createWorkoutSession(plan, remoteId, timestamp, new Set());
    server.records.set(remoteId, { session: first, revision: 0 });
    const player = createWorkoutPlayer(userId, false, memoryStorage(), server.repo);
    player.connect();
    await vi.waitFor(() => expect(player.getSnapshot().overview?.total).toBe(0));
    let respond!: () => void;
    vi.spyOn(server.repo, 'history').mockImplementationOnce(() => new Promise((resolve) => {
      respond = () => resolve({ items: [], next: null });
    }));
    const request = player.loadHistory();
    const done = updateWorkoutSession(first, { type: 'finish', cancel: true }, 4000);
    const second = createWorkoutSession(plan, crypto.randomUUID(), 5000, new Set());
    server.records.set(remoteId, { session: done, revision: 1 });
    server.records.set(second.id, { session: second, revision: 0 });
    player.refresh();
    await vi.waitFor(() => expect(player.getSnapshot().overview?.total).toBe(1));
    respond();
    await request;
    expect(player.getSnapshot()).toMatchObject({
      active: { id: second.id }, finished: [{ id: remoteId }], history: null, historyStatus: 'idle',
    });
    player.disconnect();
  });

  it('keeps synchronizing progress when the history overview fails', async () => {
    const server = mockServer();
    vi.spyOn(server.repo, 'overview').mockRejectedValueOnce(new Error('unavailable'));
    const player = createWorkoutPlayer(userId, false, memoryStorage(), server.repo);
    player.connect();
    await vi.waitFor(() => expect(player.getSnapshot().overviewError).toBe(true));
    await player.start(plan, new Set());
    await vi.waitFor(() => expect(server.writes).toEqual(['insert:active']));
    player.refresh();
    await vi.waitFor(() => expect(player.getSnapshot().overviewError).toBe(false));
    player.disconnect();
  });

  it('compacts an old cache offline without losing a workout that still needs uploading', async () => {
    const disk = memoryStorage();
    const server = mockServer();
    const player = createWorkoutPlayer(userId, false, disk, server.repo);
    const first = createWorkoutSession(plan, remoteId, timestamp, new Set());
    const confirmed = updateWorkoutSession(first, { type: 'finish', cancel: true }, 4000);
    const second = createWorkoutSession(plan, crypto.randomUUID(), 5000, new Set());
    const pending = updateWorkoutSession(second, { type: 'finish', cancel: true }, 6000);
    server.records.set(remoteId, { revision: 1, session: confirmed });
    disk.setItem(player.key, JSON.stringify({
      schemaVersion: 1, active: null, finished: [pending, confirmed],
      syncEntries: [{ id: remoteId, revision: 1, pending: false, attempt: null, conflict: null }],
    }));
    server.offline(true);
    player.connect();
    await vi.waitFor(() => expect(player.getSnapshot().syncStatus).toBe('error'));
    expect(player.getSnapshot().unsynced).toBe(true);
    expect(JSON.parse(disk.getItem(player.key)!)).toMatchObject({
      finished: [pending], syncEntries: [{ id: pending.id, pending: true }],
    });
    player.disconnect();

    server.offline(false);
    const reopened = createWorkoutPlayer(userId, false, disk, server.repo);
    reopened.connect();
    await vi.waitFor(() => expect(reopened.getSnapshot().overview?.total).toBe(2));
    await reopened.loadHistory();
    expect(reopened.getSnapshot().history?.items).toHaveLength(2);
    expect(reopened.getSnapshot().unsynced).toBe(false);
    expect(server.writes).toEqual(['insert:active', 'update:cancelled']);
    expect(JSON.parse(disk.getItem(player.key)!)).toMatchObject({ finished: [], syncEntries: [] });
    reopened.disconnect();
    await reopened.clear();
    expect(reopened.getSnapshot().finished).toEqual([]);
  });

  it('inserts active before terminal for multiple offline workouts and preserves the same UUIDs', async () => {
    const disk = memoryStorage();
    const server = mockServer();
    server.offline(true);
    const device = createWorkoutPlayer(userId, false, disk, server.repo);
    device.connect();

    for (let index = 0; index < 2; index++) {
      expect(await device.start(plan, new Set(), serverSource)).toBe('started');
      const session = device.getSnapshot().active!;
      expect(await device.act(session.id, session.version, { type: 'finish', cancel: true })).toBe(true);
    }
    await vi.waitFor(() => expect(device.getSnapshot().syncStatus).toBe('error'));
    const ids = device.getSnapshot().finished.map(({ id }) => id);
    device.disconnect();

    server.offline(false);
    const reopened = createWorkoutPlayer(userId, false, disk, server.repo);
    reopened.connect();
    await vi.waitFor(() => expect(reopened.getSnapshot().syncEntries.every(({ pending }) => !pending)).toBe(true));
    expect(new Set(server.records.keys())).toEqual(new Set(ids));
    expect(server.writes).toEqual(['insert:active', 'update:cancelled', 'insert:active', 'update:cancelled']);
    expect([...server.records.values()].every(({ session }) => session.sourceWorkoutId === serverSource)).toBe(true);
    reopened.disconnect();
  });

  it('recognizes a lost acknowledgement and applies later local progress once', async () => {
    const disk = memoryStorage();
    const server = mockServer();
    const device = createWorkoutPlayer(userId, false, disk, server.repo);
    device.connect();
    await device.start(plan, new Set());
    await vi.waitFor(() => expect(device.getSnapshot().syncEntries[0]).toMatchObject({ pending: false, revision: 0 }));

    server.loseNextUpdate();
    const before = device.getSnapshot().active!;
    await device.act(before.id, before.version, { type: 'pause' });
    await vi.waitFor(() => expect(device.getSnapshot().syncStatus).toBe('error'));
    const paused = device.getSnapshot().active!;
    await device.act(paused.id, paused.version, { type: 'finish', cancel: true });
    device.disconnect();

    server.offline(false);
    const recovered = createWorkoutPlayer(userId, false, disk, server.repo);
    recovered.connect();
    await vi.waitFor(() => expect(recovered.getSnapshot().syncEntries).toEqual([]));
    expect(server.records.get(before.id)?.revision).toBe(2);
    expect(server.writes).toEqual(['insert:active', 'update:paused', 'update:cancelled']);
    expect(recovered.getSnapshot().finished[0]?.id).toBe(before.id);
    recovered.disconnect();
  });

  it('retries the same session if refresh arrives before the offline upload fails', async () => {
    const server = mockServer();
    let failUpload!: (error: Error) => void;
    const insert = vi.spyOn(server.repo, 'insert').mockImplementationOnce(() =>
      new Promise<never>((_, reject) => { failUpload = reject; }));
    const player = createWorkoutPlayer(userId, false, memoryStorage(), server.repo);
    player.connect();
    await player.start(plan, new Set());
    const session = player.getSnapshot().active!;
    await vi.waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
    await player.act(session.id, session.version, { type: 'finish', cancel: true });

    player.refresh();
    failUpload(new Error('offline'));

    await vi.waitFor(() => expect(player.getSnapshot().syncEntries).toEqual([]));
    expect(server.records.get(session.id)?.revision).toBe(1);
    expect(insert.mock.calls.map(([attempt]) => attempt.id)).toEqual([session.id, session.id]);
    expect(server.writes).toEqual(['insert:active', 'update:cancelled']);
    player.disconnect();
  });

  it('keeps both versions until the user chooses the local progress', async () => {
    const server = mockServer();
    const remote = createWorkoutSession(plan, remoteId, timestamp, new Set());
    server.records.set(remoteId, { revision: 0, session: remote });
    const device = createWorkoutPlayer(userId, false, memoryStorage(), server.repo);
    device.connect();
    await vi.waitFor(() => expect(device.getSnapshot().active?.id).toBe(remoteId));
    const version = device.getSnapshot().active!.version;
    const advanced = updateWorkoutSession(remote, { type: 'skip-exercise' }, 3000);
    server.records.set(remoteId, { revision: 1, session: advanced });

    await device.act(remoteId, version, { type: 'pause' });
    await vi.waitFor(() => expect(device.getSnapshot().syncEntries[0]?.conflict).toMatchObject({
      kind: 'revision', remote: { revision: 1 },
    }));
    expect(device.getSnapshot().active?.status).toBe('paused');
    expect(server.records.get(remoteId)?.session.status).toBe('active');

    expect(await device.resolve(remoteId, 'local')).toBe(true);
    await vi.waitFor(() => expect(server.records.get(remoteId)).toMatchObject({ revision: 2, session: { status: 'paused' } }));
    device.disconnect();
  });

  it('keeps an offline result when a different server session is active, then uploads it after closure', async () => {
    const server = mockServer();
    const remote = createWorkoutSession(plan, remoteId, timestamp, new Set());
    server.records.set(remoteId, { revision: 0, session: remote });
    server.offline(true);
    const player = createWorkoutPlayer(userId, false, memoryStorage(), server.repo);
    player.connect();
    await player.start(plan, new Set());
    const local = player.getSnapshot().active!;
    await player.act(local.id, local.version, { type: 'finish', cancel: true });
    server.offline(false);
    await vi.waitFor(() => expect(player.getSnapshot().syncStatus).toBe('error'));
    player.refresh();

    await vi.waitFor(() => expect(player.getSnapshot().active?.id).toBe(remoteId));
    const active = player.getSnapshot().active!;
    expect(player.getSnapshot().syncEntries.find(({ id }) => id === local.id)?.conflict?.kind).toBe('other-active');
    await player.act(active.id, active.version, { type: 'finish', cancel: true });
    await vi.waitFor(() => expect(server.records.get(local.id)?.session.status).toBe('cancelled'));
    await player.loadHistory();
    expect(player.getSnapshot().history?.items.map(({ id }) => id)).toEqual(expect.arrayContaining([remoteId, local.id]));
    player.disconnect();
  });

  it('accepts a terminal server version without attempting to overwrite it', async () => {
    const server = mockServer();
    const remote = createWorkoutSession(plan, remoteId, timestamp, new Set());
    server.records.set(remoteId, { revision: 0, session: remote });
    const device = createWorkoutPlayer(userId, false, memoryStorage(), server.repo);
    device.connect();
    await vi.waitFor(() => expect(device.getSnapshot().active?.id).toBe(remoteId));
    const cancelled = updateWorkoutSession(remote, { type: 'finish', cancel: true }, 4000);
    server.records.set(remoteId, { revision: 1, session: cancelled });
    await device.act(remoteId, device.getSnapshot().active!.version, { type: 'pause' });
    await vi.waitFor(() => expect(device.getSnapshot().syncEntries[0]?.conflict?.kind).toBe('revision'));

    expect(await device.resolve(remoteId, 'local')).toBe(false);
    expect(await device.resolve(remoteId, 'remote')).toBe(true);
    expect(device.getSnapshot().active).toBeNull();
    expect(device.getSnapshot().finished[0]).toMatchObject({ id: remoteId, status: 'cancelled' });
    expect(server.writes).toEqual([]);
    device.disconnect();
  });
});

describe('session repository', () => {
  it('pages only summary fields using the exact timestamp and UUID of the last visible row', async () => {
    const time = '2026-01-02T03:04:05.123456+00:00';
    const rows = Array.from({ length: 21 }, () => ({
      id: crypto.randomUUID(), status: 'completed', started_at: time, finished_at: time,
      title: plan.title, elapsed: 0, early: false,
    }));
    const fetch = vi.fn<typeof globalThis.fetch>()
      .mockResolvedValueOnce(Response.json(rows))
      .mockResolvedValueOnce(Response.json(rows.slice(20)));
    const client = createClient<Database>('https://mnlo.example', 'sb_publishable_test', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch },
    });
    const repo = createSessionRepository(client, userId);
    const { signal } = new AbortController();
    const first = await repo.history(null, signal);
    const second = await repo.history(first.next, signal);
    expect(first.items).toHaveLength(20);
    expect(second.next).toBeNull();
    const query = new URL(String(fetch.mock.calls[1]?.[0])).searchParams;
    expect(query.get('user_id')).toBe('eq.' + userId);
    expect(query.get('limit')).toBe('21');
    expect(query.get('select')?.split(',')).not.toContain('plan');
    expect(query.get('select')?.split(',')).not.toContain('progress');
    expect(query.get('order')).toBe('finished_at.desc,id.desc');
    expect(query.get('or')).toBe(`(finished_at.lt.${time},and(finished_at.eq.${time},id.lt.${rows[19]!.id}))`);
    expect(await repo.detail('invalid', signal)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('uses the owner and revision filters and verifies the row after a lost response', async () => {
    const initial = createWorkoutSession(plan, remoteId, timestamp, new Set(), serverSource);
    const session = updateWorkoutSession(initial, { type: 'pause' }, 4000);
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe('/rest/v1/workout_sessions');
      expect(url.searchParams.get('user_id')).toBe('eq.' + userId);
      expect(url.searchParams.get('id')).toBe('eq.' + remoteId);
      if (init?.method === 'PATCH') {
        expect(url.searchParams.get('revision')).toBe('eq.0');
        expect(url.searchParams.get('status')).toBe('in.(active,paused)');
        expect(JSON.parse(String(init.body))).toEqual({ status: 'paused', finished_at: null, progress: session.progress });
        throw new Error('response lost');
      }
      return Response.json([{
        id: remoteId, source_workout_id: serverSource, plan, status: 'paused',
        progress: session.progress, revision: 1, started_at: new Date(timestamp).toISOString(), finished_at: null,
      }]);
    });
    const client = createClient<Database>('https://mnlo.example', 'sb_publishable_test', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch },
    });
    const repository = createSessionRepository(client, userId);
    await expect(repository.update(session, 0, new AbortController().signal)).resolves.toEqual({ revision: 1, session });
    expect(fetch.mock.calls.map(([, options]) => options?.method)).toEqual(['PATCH', 'GET']);
  });
});
