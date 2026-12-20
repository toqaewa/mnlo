import { describe, expect, it, vi } from 'vitest';
import { generateWorkout } from '../domain/workout-engine/generate-workout';
import { testCatalog } from '../domain/workout-engine/workout-test-catalog';
import { createWorkoutPlayer } from './workout-player';

const result = generateWorkout({
  categories: ['full_body'], durationMinutes: 30, favoriteIds: [], excludedIds: [], seed: 1,
}, testCatalog);
if (!result.ok) throw new Error(result.message);
const { plan } = result;

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
    removeItem: (key: string) => { values.delete(key); },
  };
}

describe('workout session storage', () => {
  it('starts one session per account and restores countdowns while rejecting stale actions', async () => {
    const disk = storage();
    const first = createWorkoutPlayer('one', false, disk);
    const sameAccount = createWorkoutPlayer('one', false, disk);
    const other = createWorkoutPlayer('two', false, disk);
    first.connect();
    sameAccount.connect();

    expect(await first.start(plan, new Set())).toBe('started');
    const active = first.getSnapshot().active!;
    expect(await sameAccount.start(plan, new Set())).toBe('existing');
    expect(sameAccount.getSnapshot().active?.id).toBe(active.id);

    expect(await first.act(active.id, active.version, { type: 'start-timer' })).toBe(true);
    expect(await sameAccount.act(active.id, active.version, { type: 'skip-exercise' })).toBe(false);
    const reopened = createWorkoutPlayer('one', false, disk);
    reopened.reload();
    other.reload();
    expect(reopened.getSnapshot().active).toEqual(first.getSnapshot().active);
    expect(other.getSnapshot().active).toBeNull();
    expect(reopened.getSnapshot().active?.progress.steps[0]?.timer?.clock.state).toBe('running');
  });

  it('keeps a confirmed set after pausing, reopening and finishing the workout early', async () => {
    const disk = storage();
    const player = createWorkoutPlayer('one', true, disk);
    const disconnect = player.connect();
    const item = plan.items.find(({ dose }) => dose.kind === 'reps' && dose.sets > 1 && dose.restSeconds > 0);
    if (!item) throw new Error('Expected an exercise with multiple sets and rest');

    expect(await player.start(plan, new Set())).toBe('started');
    const session = player.getSnapshot().active!;
    expect(await player.act(session.id, session.version, { type: 'go-to', itemId: item.id })).toBe(true);
    expect(await player.act(session.id, session.version + 1, { type: 'confirm' })).toBe(true);
    expect(await player.act(session.id, session.version + 2, { type: 'pause' })).toBe(true);
    disconnect();

    const reopened = createWorkoutPlayer('one', true, disk);
    reopened.connect();
    const paused = reopened.getSnapshot().active!;
    expect(paused).toMatchObject({ status: 'paused', progress: { currentId: item.id, activeSinceMs: null } });
    expect(paused.progress.steps.find((step) => step.item.id === item.id)).toMatchObject({
      completedSets: 1,
      timer: { kind: 'rest', clock: { state: 'paused' } },
    });

    expect(await reopened.act(paused.id, paused.version, { type: 'finish', cancel: false })).toBe(true);
    const history = createWorkoutPlayer('one', true, disk);
    history.reload();
    expect(history.getSnapshot()).toMatchObject({
      active: null,
      finished: [{ id: session.id, status: 'completed', progress: { earlyFinish: true, elapsedMs: paused.progress.elapsedMs } }],
    });
    expect(history.getSnapshot().finished[0]?.progress.steps.find((step) => step.item.id === item.id)).toMatchObject({
      completedSets: 1,
      timer: null,
    });
  });

  it('leaves the previous progress after a write failure and archives completion in one write', async () => {
    const disk = storage();
    const player = createWorkoutPlayer('one', true, disk);
    player.connect();
    await player.start(plan, new Set());
    const session = player.getSnapshot().active!;
    disk.setItem.mockImplementationOnce(() => { throw new Error('quota'); });
    expect(await player.act(session.id, session.version, { type: 'skip-exercise' })).toBe(false);
    expect(player.getSnapshot()).toMatchObject({ status: 'storage-error', active: session });

    expect(await player.act(session.id, session.version, { type: 'finish', cancel: true })).toBe(true);
    const reopened = createWorkoutPlayer('one', true, disk);
    reopened.reload();
    expect(reopened.getSnapshot()).toMatchObject({
      active: null, finished: [{ id: session.id, status: 'cancelled' }],
    });
    const account = createWorkoutPlayer('one', false, disk);
    account.reload();
    expect(account.getSnapshot().finished).toEqual([]);

    await reopened.clear();
    player.reload();
    expect(player.getSnapshot().finished).toEqual([]);
  });
});
