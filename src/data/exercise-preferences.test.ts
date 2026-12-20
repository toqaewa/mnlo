import { describe, expect, it, vi } from 'vitest';
import { createPreferenceStore } from './exercise-preferences';

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

function database() {
  return {
    listPreferences: vi.fn(async () => []),
    setPreference: vi.fn(async (_exerciseId: string, _preference: string, _signal: AbortSignal) => {}),
  };
}

describe('exercise preferences', () => {
  it('stores one local choice per exercise and account, and clears it on logout', async () => {
    const storage = memoryStorage();
    const a = createPreferenceStore('a', null, storage);
    const b = createPreferenceStore('b', null, storage);
    a.start();
    b.start();

    await a.change('row', 'favorite');
    expect(a.getSnapshot().values.get('row')).toBe('favorite');
    expect(b.getSnapshot().values.has('row')).toBe(false);

    await a.change('row', 'excluded');
    const restored = createPreferenceStore('a', null, storage);
    restored.start();
    expect(restored.getSnapshot().values.get('row')).toBe('excluded');
    await restored.change('row', 'neutral');
    expect(restored.getSnapshot().values.has('row')).toBe(false);

    await restored.change('row', 'favorite');
    await restored.clear();
    expect(storage.getItem(restored.key)).toBeNull();
    a.stop();
    b.stop();
  });

  it('restores the latest pending choice and sends only that choice after a network failure', async () => {
    const storage = memoryStorage();
    const repository = database();
    const store = createPreferenceStore('one', repository, storage);
    store.start();
    await vi.waitFor(() => expect(store.getSnapshot().status).toBe('saved'));

    repository.setPreference.mockRejectedValue(new Error('offline'));
    await store.change('row', 'favorite');
    await store.change('row', 'excluded');
    await store.change('row', 'neutral');
    await vi.waitFor(() => expect(store.getSnapshot().status).toBe('sync-error'));
    expect(store.getSnapshot().unsynced).toBe(true);
    expect(store.getSnapshot().values.has('row')).toBe(false);
    store.stop();

    const available = database();
    const reopened = createPreferenceStore('one', available, storage);
    reopened.start();
    await vi.waitFor(() => expect(reopened.getSnapshot().status).toBe('saved'));
    expect(available.setPreference).toHaveBeenCalledExactlyOnceWith('row', 'neutral', expect.any(AbortSignal));
    expect(reopened.getSnapshot().unsynced).toBe(false);
    reopened.stop();
  });

  it('retries a pending preference if refresh arrives before the offline request fails', async () => {
    let remote: { exerciseId: string; preference: 'favorite' }[] = [];
    let failUpload!: (error: Error) => void;
    const setPreference = vi.fn(async (exerciseId: string) => {
      remote = [{ exerciseId, preference: 'favorite' }];
    }).mockImplementationOnce(() => new Promise<never>((_, reject) => { failUpload = reject; }));
    const store = createPreferenceStore('one', { setPreference, listPreferences: async () => remote }, memoryStorage());
    store.start();
    await vi.waitFor(() => expect(store.getSnapshot().status).toBe('saved'));
    await store.change('row', 'favorite');
    await vi.waitFor(() => expect(setPreference).toHaveBeenCalledTimes(1));

    store.refresh();
    failUpload(new Error('offline'));

    await vi.waitFor(() => expect(store.getSnapshot()).toMatchObject({ status: 'saved', unsynced: false }));
    expect(setPreference).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().values.get('row')).toBe('favorite');
    store.stop();
  });

  it('keeps a newer choice queued when the previous request is still in flight', async () => {
    const repository = database();
    let finish!: () => void;
    repository.setPreference.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    const store = createPreferenceStore('one', repository, memoryStorage());
    store.start();
    await vi.waitFor(() => expect(store.getSnapshot().status).toBe('saved'));

    await store.change('row', 'favorite');
    await vi.waitFor(() => expect(repository.setPreference).toHaveBeenCalledTimes(1));
    await store.change('row', 'excluded');
    expect(store.getSnapshot().values.get('row')).toBe('excluded');
    expect(repository.setPreference).toHaveBeenCalledTimes(1);

    finish();
    await vi.waitFor(() => expect(store.getSnapshot().status).toBe('saved'));
    expect(repository.setPreference.mock.calls.map((call) => call[1])).toEqual(['favorite', 'excluded']);
    expect(store.getSnapshot().values.get('row')).toBe('excluded');
    store.stop();
  });
});
