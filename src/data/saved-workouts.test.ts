import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import type { SavedWorkout } from '../domain/saved-workout';
import { generateWorkout } from '../domain/workout-engine/generate-workout';
import { testCatalog } from '../domain/workout-engine/workout-test-catalog';
import type { Database } from './database';
import { createSavedWorkoutsStore } from './saved-workouts';
import { createUserRepository } from './user-repository';

const id = '32cb078e-b9e5-4c28-9c19-44a7bdd082fd';
const userId = 'c61e74ed-9b90-4400-b124-30d31e883099';
const generated = generateWorkout({
  categories: ['full_body'], durationMinutes: 30, favoriteIds: [], excludedIds: [], seed: 1,
}, testCatalog);
if (!generated.ok) throw new Error(generated.message);
const { plan } = generated;
const unusedEdits = {
  getSavedWorkout: async () => null,
  updateSavedWorkout: async () => { throw new Error('Unexpected update'); },
  deleteSavedWorkout: async () => { throw new Error('Unexpected delete'); },
};

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
    clear: () => { values.clear(); },
  };
}

describe('saving program snapshots', () => {
  it('keeps one immutable local snapshot per save ID and isolates it by account', () => {
    const storage = memoryStorage();
    const first = createSavedWorkoutsStore('one', null, () => storage);
    const second = createSavedWorkoutsStore('two', null, () => storage);
    first.start();
    second.start();
    const draft = structuredClone(plan);
    expect(first.save(id, 'План', draft)).toBe(true);
    draft.items[0]!.nameSnapshot = 'Другая запись';
    expect(first.save(id, 'План', plan)).toBe(true);
    expect(first.getSnapshot().programs).toHaveLength(1);
    expect(first.getSnapshot().programs[0]?.workout.plan).toEqual(plan);
    second.reload();
    expect(second.getSnapshot().programs).toEqual([]);
    first.clear();
    expect(storage.length).toBe(0);
    expect(first.getSnapshot().programs).toEqual([]);
    second.stop();
  });

  it('restores a pending insert and retries the same UUID after network recovery', async () => {
    const storage = memoryStorage();
    const make = vi.fn(async (_workout: SavedWorkout, _signal: AbortSignal) => {
      throw new Error('offline');
    });
    const first = createSavedWorkoutsStore(userId, {
      ...unusedEdits, listSavedWorkouts: async () => [], createSavedWorkout: make,
    }, () => storage);
    first.start();
    expect(first.save(id, 'План', plan)).toBe(true);
    await vi.waitFor(() => expect(first.getSnapshot().status).toBe('sync-error'));
    expect(first.getSnapshot().programs[0]).toMatchObject({ pending: true, workout: { id } });
    first.stop();

    const sent: SavedWorkout[] = [];
    const second = createSavedWorkoutsStore(userId, {
      ...unusedEdits,
      listSavedWorkouts: async () => sent,
      createSavedWorkout: async (workout) => {
        sent.push(workout);
        return workout;
      },
    }, () => storage);
    second.start();
    await vi.waitFor(() => expect(second.getSnapshot().status).toBe('idle'));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ id, name: 'План', plan });
    expect(second.getSnapshot().programs[0]).toMatchObject({ pending: false, workout: { id } });
    second.stop();
  });

  it('retries a pending program if refresh arrives before the offline upload fails', async () => {
    const sent: SavedWorkout[] = [];
    let failUpload!: (error: Error) => void;
    const createSavedWorkout = vi.fn(async (workout: SavedWorkout) => {
      sent.push(workout);
      return workout;
    }).mockImplementationOnce(() => new Promise<never>((_, reject) => { failUpload = reject; }));
    const storage = memoryStorage();
    const store = createSavedWorkoutsStore(userId, {
      ...unusedEdits, listSavedWorkouts: async () => sent, createSavedWorkout,
    }, () => storage);
    store.start();
    store.save(id, 'План', plan);
    await vi.waitFor(() => expect(createSavedWorkout).toHaveBeenCalledTimes(1));

    store.refresh();
    failUpload(new Error('offline'));

    await vi.waitFor(() => expect(store.getSnapshot().programs[0]).toMatchObject({ pending: false, workout: { id } }));
    expect(createSavedWorkout.mock.calls.map(([workout]) => workout.id)).toEqual([id, id]);
    expect(sent).toHaveLength(1);
    store.stop();
  });

  it('updates the same record when a program is edited during its initial insert', async () => {
    const storage = memoryStorage();
    let remote: SavedWorkout | null = null;
    let finishInsert: (() => void) | undefined;
    const update = vi.fn(async (workout: SavedWorkout) => {
      remote = { ...workout, revision: workout.revision + 1 };
      return { ok: true as const, workout: remote };
    });
    const store = createSavedWorkoutsStore(userId, {
      ...unusedEdits,
      getSavedWorkout: async () => remote,
      listSavedWorkouts: async () => remote ? [remote] : [],
      createSavedWorkout: async (workout) => new Promise((resolve) => {
        finishInsert = () => { remote = workout; resolve(workout); };
      }),
      updateSavedWorkout: update,
    }, () => storage);
    store.start();
    expect(store.save(id, 'План', plan)).toBe(true);
    await vi.waitFor(() => expect(finishInsert).toBeDefined());
    expect(await store.edit(id, 0, 0, 'Изменённый план', plan)).toBe(true);
    finishInsert?.();
    await vi.waitFor(() => expect(store.getSnapshot().programs[0]).toMatchObject({
      pending: false, workout: { id, name: 'Изменённый план', revision: 1 },
    }));
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id, revision: 0, name: 'Изменённый план' }), expect.any(AbortSignal),
    );
    store.stop();
  });

  it('lets the user review a conflicting server edit before applying a pending delete', async () => {
    const storage = memoryStorage();
    const timestamp = '2026-12-20T12:00:00.000Z';
    let remote: SavedWorkout | null = { id, name: 'Мой план', plan, revision: 0, created_at: timestamp, updated_at: timestamp };
    const remove = vi.fn(async (workout: SavedWorkout) => {
      if (remote && remote.revision !== workout.revision) return { ok: false as const, remote };
      remote = null;
      return { ok: true as const };
    });
    const store = createSavedWorkoutsStore(userId, {
      ...unusedEdits,
      createSavedWorkout: async (workout) => workout,
      listSavedWorkouts: async () => remote ? [remote] : [],
      deleteSavedWorkout: remove,
    }, () => storage);
    store.start();
    await vi.waitFor(() => expect(store.getSnapshot().programs).toHaveLength(1));
    remote = { ...remote, name: 'На другом устройстве', revision: 1 };
    expect(await store.remove(id, 0, 0)).toBe(true);
    await vi.waitFor(() => expect(store.getSnapshot().programs[0]?.conflict).toMatchObject({
      remote: { name: 'На другом устройстве', revision: 1 },
    }));
    expect(remote).not.toBeNull();
    expect(await store.resolve(id, 'local')).toBe(true);
    await vi.waitFor(() => expect(store.getSnapshot().programs).toHaveLength(0));
    expect(remove.mock.calls.map(([workout]) => workout.revision)).toEqual([0, 1]);
    store.stop();
  });
});

describe('saved-workout repository', () => {
  const timestamp = '2026-12-20T12:00:00.000Z';
  const record: SavedWorkout = { id, name: 'План', plan, revision: 0, created_at: timestamp, updated_at: timestamp };

  function repository(fetch: typeof globalThis.fetch) {
    return createUserRepository(createClient<Database>('https://mnlo.example', 'sb_publishable_test', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch },
    }), userId);
  }

  it('reads back the same snapshot if the insert already committed', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const url = new URL(String(input));
      if (init?.method === 'POST') {
        expect(JSON.parse(String(init.body))).toMatchObject({ id, user_id: userId, plan });
        return Response.json({ code: '23505', message: 'duplicate UUID' }, { status: 409 });
      }
      expect(init?.method).toBe('GET');
      expect(url.searchParams.get('id')).toBe('eq.' + id);
      expect(url.searchParams.get('user_id')).toBe('eq.' + userId);
      // PostgreSQL JSONB may return properties in another order.
      const { items, ...rest } = plan;
      return Response.json([{ ...record, plan: { items, ...rest } }]);
    });
    await expect(repository(fetch).createSavedWorkout(record, new AbortController().signal)).resolves.toEqual(record);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not overwrite a conflicting snapshot with the same UUID', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => init?.method === 'POST'
      ? Response.json({ code: '23505', message: 'duplicate UUID' }, { status: 409 })
      : Response.json([{ ...record, name: 'Другая программа' }]));
    await expect(repository(fetch).createSavedWorkout(record, new AbortController().signal)).rejects.toMatchObject({ code: '23505' });
    expect(fetch.mock.calls.map(([, init]) => init?.method)).toEqual(['POST', 'GET']);
  });

  it('applies compare-and-swap filters to both updates and deletes', async () => {
    const updated = { ...record, name: 'Новое название', revision: 4 };
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const { searchParams } = new URL(String(input));
      expect(searchParams.get('id')).toBe('eq.' + id);
      expect(searchParams.get('user_id')).toBe('eq.' + userId);
      expect(searchParams.get('revision')).toBe('eq.3');
      if (init?.method === 'PATCH') {
        expect(JSON.parse(String(init.body))).toEqual({ name: updated.name, plan });
        return Response.json([updated]);
      }
      return Response.json([{ id }]);
    });
    const repo = repository(fetch);
    const before = { ...record, revision: 3 };
    await expect(repo.updateSavedWorkout({ ...before, name: updated.name }, new AbortController().signal))
      .resolves.toEqual({ ok: true, workout: updated });
    await expect(repo.deleteSavedWorkout(before, new AbortController().signal)).resolves.toEqual({ ok: true });
    expect(fetch.mock.calls.map(([, init]) => init?.method)).toEqual(['PATCH', 'DELETE']);
  });
});
