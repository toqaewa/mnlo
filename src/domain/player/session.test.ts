import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { generateWorkout } from '../workout-engine/generate-workout';
import { testCatalog } from '../workout-engine/workout-test-catalog';
import { playerReplacementOptions } from './replacement';
import { currentRestHint } from './rest-hints';
import {
  createWorkoutSession,
  elapsedWorkoutTime,
  remainingTime,
  sessionStats,
  updateWorkoutSession,
  workoutSessionSchema,
  type PlayerAction,
  type WorkoutSession,
} from './session';

const result = generateWorkout({
  categories: ['full_body'], durationMinutes: 45, favoriteIds: ['pull-a'], excludedIds: [], seed: 1,
}, testCatalog);
if (!result.ok) throw new Error(result.message);
const { plan } = result;
const sessionId = '95e671f5-8741-45b1-8123-a37d56436e2a';
const replacementId = '6b10e64b-f7fc-4ed8-bede-7e53cbdd440e';

function start() {
  return createWorkoutSession(plan, sessionId, 1000, new Set(['core']));
}

function current(session: WorkoutSession) {
  const step = session.progress.steps.find(({ item }) => item.id === session.progress.currentId);
  if (!step) throw new Error('Expected a current exercise');
  return step;
}

function send(session: WorkoutSession, action: PlayerAction, now: number) {
  const next = updateWorkoutSession(session, action, now);
  expect(v.safeParse(workoutSessionSchema, next).success).toBe(true);
  return next;
}

function go(session: WorkoutSession, exerciseId: string, now: number) {
  const step = session.progress.steps.find(({ item }) => item.exerciseId === exerciseId);
  if (!step) throw new Error('Missing exercise ' + exerciseId);
  return send(session, { type: 'go-to', itemId: step.item.id }, now);
}

describe('session player', () => {
  it('starts on the first step with a separate plan snapshot and no timer', () => {
    const session = start();
    expect(session.status).toBe('active');
    expect(session.plan).toEqual(plan);
    expect(session.plan).not.toBe(plan);
    expect(current(session)).toMatchObject({ item: plan.items[0], timer: null, completedSets: 0 });
    expect(session.progress.steps.find(({ item }) => item.exerciseId === 'core')?.unilateral).toBe(true);
  });

  it('requires explicit start and confirmation of timed work even after the deadline and reload', () => {
    const session = start();
    expect(send(session, { type: 'confirm' }, 100_000)).toBe(session);
    const counting = send(session, { type: 'start-timer' }, 2000);
    const restored = v.parse(workoutSessionSchema, JSON.parse(JSON.stringify(counting)));
    expect(current(restored).timer?.clock).toEqual({ state: 'running', deadlineMs: 142_000 });
    expect(remainingTime(current(restored).timer!.clock, 500_000)).toBe(0);
    expect(sessionStats(restored).exercises).toBe(0);
    expect(send(restored, { type: 'confirm' }, 141_000)).toBe(restored);
    const confirmed = send(restored, { type: 'confirm' }, 142_000);
    expect(confirmed.progress.steps[0]?.status).toBe('completed');
    expect(sessionStats(confirmed)).toMatchObject({ exercises: 1, sets: 0 });
    expect(current(confirmed).item.exerciseId).toBe('warm-prep');
  });

  it('starts rest after a set, supports timer pause, extension and skip, and advances after the final set', () => {
    const session = go(start(), 'pull-a', 2000);
    const afterSet = send(session, { type: 'confirm' }, 3000);
    expect(current(afterSet)).toMatchObject({
      completedSets: 1, timer: { kind: 'rest', clock: { state: 'running', deadlineMs: 63_000 } },
    });
    expect(send(afterSet, { type: 'confirm' }, 74_000)).toBe(afterSet);
    const paused = send(afterSet, { type: 'pause-timer' }, 13_000);
    expect(remainingTime(current(paused).timer!.clock, 83_000)).toBe(50_000);
    const extended = send(paused, { type: 'extend-timer' }, 83_000);
    const resumed = send(extended, { type: 'resume-timer' }, 84_000);
    expect(current(resumed).timer?.clock).toEqual({ state: 'running', deadlineMs: 149_000 });
    const skippedTimer = send(resumed, { type: 'skip-timer' }, 85_000);
    expect(current(skippedTimer).completedSets).toBe(1);
    const nextSet = send(skippedTimer, { type: 'continue-after-rest' }, 86_000);
    const done = send(nextSet, { type: 'confirm' }, 90_000);
    expect(sessionStats(done)).toMatchObject({ exercises: 1, sets: 2, skipped: 0 });
    expect(current(done).item.exerciseId).not.toBe('pull-a');
  });

  it('only opens a hint after a confirmed set and uses workout time without pauses', () => {
    const confirm = { type: 'confirm', restHintsEnabled: true } as const;
    const timed = send(start(), { type: 'start-timer' }, 1000);
    expect(currentRestHint(send(timed, confirm, 421_000).progress.restHints)).toBeUndefined();

    const session = go(start(), 'pull-a', 2000);
    const paused = send(session, { type: 'pause' }, 61_000);
    expect(send(paused, confirm, 661_000)).toBe(paused);
    const resumed = send(paused, { type: 'resume' }, 661_000);
    expect(send(resumed, confirm, 1_020_999).progress.restHints).toBeUndefined();

    const rest = send(resumed, confirm, 1_021_000);
    expect(current(rest).timer?.kind).toBe('rest');
    expect(currentRestHint(rest.progress.restHints)).toMatch(/воды/);
    const sameRest = send(rest, { type: 'pause-timer' }, 1_022_000);
    expect(sameRest.progress.restHints).toEqual(rest.progress.restHints);
    const pausedAgain = send(sameRest, { type: 'pause' }, 1_023_000);
    const resumedAgain = send(pausedAgain, { type: 'resume' }, 1_024_000);
    expect(resumedAgain.progress.restHints).toMatchObject({ shown: 1, open: false, lastShownAtMs: 420_000 });
    expect(currentRestHint(resumedAgain.progress.restHints)).toBeUndefined();
  });

  it('also shows hints between single-set exercises without replaying dismissed topics after reload', () => {
    const items = plan.items.flatMap((item) => item.dose.kind === 'reps' ? [{ ...item, dose: { ...item.dose, sets: 1 } }] : []);
    const session = createWorkoutSession({ ...plan, items }, sessionId, 1000, new Set());
    const confirm = { type: 'confirm', restHintsEnabled: true } as const;
    const disabled = send(session, { ...confirm, restHintsEnabled: false }, 421_000);
    expect(disabled.progress.restHints).toBeUndefined();

    const first = send(disabled, confirm, 422_000);
    expect(current(first).timer).toBeNull();
    expect(currentRestHint(first.progress.restHints)).toMatch(/воды/);
    const dismissed = send(first, { type: 'dismiss-rest-hint' }, 423_000);
    const reopened = v.parse(workoutSessionSchema, JSON.parse(JSON.stringify(dismissed)));
    expect(currentRestHint(reopened.progress.restHints)).toBeUndefined();
    const tooSoon = send(reopened, confirm, 841_999);
    expect(currentRestHint(tooSoon.progress.restHints)).toBeUndefined();
    const second = send(tooSoon, confirm, 842_000);
    expect(currentRestHint(second.progress.restHints)).toMatch(/дыханию/);
    const navigated = go(second, items[0]!.exerciseId, 843_000);
    expect(currentRestHint(navigated.progress.restHints)).toBeUndefined();
    expect(navigated.progress.restHints?.shown).toBe(2);
  });

  it('shows each of the three reminders once and stops at the last set', () => {
    const confirm = { type: 'confirm', restHintsEnabled: true } as const;
    let session = start();
    const shown = new Set<string>();
    let now = 421_000;
    // Use real rest transitions so later sets can also reach the seven-minute threshold.
    while (session.progress.currentId) {
      const step = current(session);
      if (step.item.dose.kind === 'timed') {
        session = send(session, { type: 'skip-exercise' }, now);
        continue;
      }
      const next = send(session, confirm, now);
      expect(next).not.toBe(session);
      const reminder = currentRestHint(next.progress.restHints);
      if (reminder) {
        expect(shown.has(reminder)).toBe(false);
        shown.add(reminder);
      }
      session = send(next, { type: 'dismiss-rest-hint' }, now);
      now += 421_000;
      if (session.progress.currentId && current(session).timer?.kind === 'rest') {
        session = send(session, { type: 'continue-after-rest' }, now);
      }
    }
    expect(shown.size).toBe(3);
    const last = plan.items.find(({ dose }) => dose.kind === 'reps');
    if (!last || last.dose.kind !== 'reps') throw new Error('Expected a set');
    const lastOnly = createWorkoutSession({ ...plan, items: [{ ...last, dose: { ...last.dose, sets: 1 } }] }, sessionId, 1000, new Set());
    const completed = send(lastOnly, confirm, 421_000);
    expect(completed.progress.currentId).toBeNull();
    expect(completed.progress.restHints).toBeUndefined();
  });

  it('keeps elapsed time and a running timer frozen on workout pause and resumes both correctly', () => {
    const running = send(start(), { type: 'start-timer' }, 2000);
    const paused = send(running, { type: 'pause' }, 12_000);
    expect(elapsedWorkoutTime(paused, 100_000)).toBe(11_000);
    expect(remainingTime(current(paused).timer!.clock, 100_000)).toBe(130_000);
    expect(send(paused, { type: 'skip-exercise' }, 100_000)).toBe(paused);
    const restored = v.parse(workoutSessionSchema, JSON.parse(JSON.stringify(paused)));
    const resumed = send(restored, { type: 'resume' }, 100_000);
    expect(current(resumed).timer?.clock).toEqual({ state: 'running', deadlineMs: 230_000 });
    expect(elapsedWorkoutTime(resumed, 101_000)).toBe(12_000);
    const stopClock = send(resumed, { type: 'skip-timer' }, 105_000);
    const worked = send(stopClock, { type: 'confirm' }, 106_000);
    const finished = send(worked, { type: 'finish', cancel: false }, 110_000);
    expect(finished.status).toBe('completed');
    expect(finished.progress).toMatchObject({ earlyFinish: true, elapsedMs: 21_000 });
    expect(elapsedWorkoutTime(finished, 200_000)).toBe(21_000);
  });

  it('preserves a paused countdown during free navigation and supports read-only review of a skipped step', () => {
    const counting = send(start(), { type: 'start-timer' }, 2000);
    const other = go(counting, 'core', 12_000);
    const back = go(other, 'warm-cardio', 22_000);
    expect(current(back).timer?.clock).toEqual({ state: 'paused', remainingMs: 130_000, resumeWithWorkout: false });
    expect(elapsedWorkoutTime(back, 22_000)).toBe(21_000);
    const skipped = send(back, { type: 'skip-exercise' }, 23_000);
    const review = go(skipped, 'warm-cardio', 24_000);
    expect(current(review).status).toBe('skipped');
    expect(send(review, { type: 'confirm' }, 25_000)).toBe(review);
    expect(sessionStats(review).skipped).toBe(1);
  });

  it('replaces only the remaining sets and retains the original step, clock and plan snapshot', () => {
    const session = go(start(), 'pull-a', 2000);
    const partial = send(session, { type: 'confirm' }, 4000);
    const initial = current(partial);
    const [option] = playerReplacementOptions(partial, initial, testCatalog, {
      favoriteIds: [], excludedIds: [],
    }, 5000);
    const replacement = option?.plan.items.find(({ id }) => id === initial.item.id);
    if (!replacement || !option) throw new Error('Expected a replacement');
    expect(replacement.dose).toMatchObject({ kind: 'reps', sets: 1 });
    const excluded = playerReplacementOptions(partial, initial, testCatalog, {
      favoriteIds: ['pull-b'], excludedIds: ['pull-b'],
    }, 5000);
    expect(excluded).toHaveLength(0);

    const replaced = send(partial, {
      type: 'replace', item: { ...replacement, id: replacementId }, unilateral: option.exercise.unilateral,
    }, 5000);
    expect(replaced.plan).toEqual(plan);
    expect(replaced.progress.steps.find(({ item }) => item.id === initial.item.id)).toMatchObject({
      status: 'replaced', completedSets: 1, timer: null, item: initial.item,
    });
    expect(current(replaced)).toMatchObject({
      item: { id: replacementId, exerciseId: 'pull-b', dose: { kind: 'reps', sets: 1 } },
      timer: initial.timer,
    });
    expect(sessionStats(replaced)).toMatchObject({ exercises: 0, sets: 1, skipped: 0 });
  });

  it('keeps cancellation separate from an early finish or a plan that was fully accounted for', () => {
    const cancelled = send(start(), { type: 'finish', cancel: false }, 5000);
    expect(cancelled).toMatchObject({ status: 'cancelled', progress: { earlyFinish: false } });

    let session = go(start(), 'pull-a', 2000);
    session = send(session, { type: 'confirm' }, 3000);
    const abandoned = send(session, { type: 'finish', cancel: true }, 4000);
    expect(abandoned.status).toBe('cancelled');
    expect(sessionStats(abandoned).sets).toBe(1);

    while (session.progress.currentId) session = send(session, { type: 'skip-exercise' }, 5000);
    const done = send(session, { type: 'finish', cancel: false }, 6000);
    expect(done).toMatchObject({ status: 'completed', progress: { earlyFinish: false } });
    expect(sessionStats(done)).toMatchObject({ sets: 1, skipped: plan.items.length, pending: 0 });
    expect(send(done, { type: 'resume' }, 7000)).toBe(done);
  });
});
