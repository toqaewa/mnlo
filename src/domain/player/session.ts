import * as v from 'valibot';
import { planSchema, sessionStatuses, workoutItemSchema, type WorkoutItem, type WorkoutPlan } from '../workout';
import { isShavasana } from '../yoga';
import { nextRestHint, restHintsSchema } from './rest-hints';

const uuid = v.pipe(v.string(), v.uuid());
const nonnegativeInteger = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const timerClockSchema = v.variant('state', [
  v.object({ state: v.literal('running'), deadlineMs: nonnegativeInteger }),
  v.object({ state: v.literal('paused'), remainingMs: nonnegativeInteger, resumeWithWorkout: v.boolean() }),
]);

const timerSchema = v.object({
  kind: v.picklist(['work', 'rest']),
  clock: timerClockSchema,
});
const stepSchema = v.object({
  item: workoutItemSchema,
  status: v.picklist(['pending', 'completed', 'skipped', 'replaced']),
  completedSets: nonnegativeInteger,
  unilateral: v.boolean(),
  timer: v.nullable(timerSchema),
});

export const workoutSessionSchema = v.pipe(
  v.object({
    version: nonnegativeInteger,
    id: uuid,
    sourceWorkoutId: v.optional(v.nullable(uuid), null),
    plan: planSchema,
    status: v.picklist(sessionStatuses),
    startedAtMs: nonnegativeInteger,
    finishedAtMs: v.nullable(nonnegativeInteger),
    progress: v.object({
      schemaVersion: v.literal(1),
      steps: v.pipe(v.array(stepSchema), v.nonEmpty()),
      currentId: v.nullable(uuid),
      elapsedMs: nonnegativeInteger,
      activeSinceMs: v.nullable(nonnegativeInteger),
      earlyFinish: v.boolean(),
      restHints: v.optional(restHintsSchema),
      shavasanaStarted: v.optional(v.literal(true)),
    }),
  }),
  v.check(({ status, finishedAtMs, startedAtMs, progress }) => {
    const { steps, currentId, activeSinceMs } = progress;
    const terminal = status === 'completed' || status === 'cancelled';
    return (terminal === (finishedAtMs !== null)) &&
      (finishedAtMs === null || finishedAtMs >= startedAtMs) &&
      ((status === 'active') === (activeSinceMs !== null)) &&
      new Set(steps.map(({ item }) => item.id)).size === steps.length &&
      (currentId === null || steps.some((step) => step.item.id === currentId && step.status !== 'replaced')) &&
      (!terminal || currentId === null) &&
      steps.every(({ item, completedSets, status: stepStatus, timer }) => {
        const sets = item.dose.kind === 'reps' ? item.dose.sets : 0;
        return completedSets <= sets &&
          (stepStatus !== 'completed' || completedSets === sets) &&
          (stepStatus !== 'pending' || sets === 0 || completedSets < sets) &&
          (!timer || (stepStatus === 'pending' && (timer.kind === 'work') === (item.dose.kind === 'timed'))) &&
          (timer?.clock.state !== 'running' || (status === 'active' && item.id === currentId));
      });
  }, 'Несогласованный прогресс тренировки.'),
);

export type WorkoutSession = v.InferOutput<typeof workoutSessionSchema>;
export type SessionStep = v.InferOutput<typeof stepSchema>;
type TimerClock = v.InferOutput<typeof timerClockSchema>;
type SessionTimer = v.InferOutput<typeof timerSchema>;

type StepAction =
  | { type: 'start-timer' }
  | { type: 'pause-timer' }
  | { type: 'resume-timer' }
  | { type: 'extend-timer' }
  | { type: 'skip-timer' }
  | { type: 'continue-after-rest' }
  | { type: 'confirm'; restHintsEnabled?: boolean }
  | { type: 'skip-exercise' }
  | { type: 'replace'; item: WorkoutItem; unilateral: boolean };

export type PlayerAction = StepAction
  | { type: 'go-to'; itemId: string }
  | { type: 'start-shavasana' }
  | { type: 'dismiss-rest-hint' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'finish'; cancel: boolean };

function freshStep(item: WorkoutItem, unilateral: boolean): SessionStep {
  return { item, status: 'pending', completedSets: 0, unilateral, timer: null };
}

export function createWorkoutSession(
  plan: WorkoutPlan, id: string, now: number, unilateralIds: ReadonlySet<string>, sourceWorkoutId: string | null = null,
) {
  const snapshot = v.parse(planSchema, plan);
  return v.parse(workoutSessionSchema, {
    version: 0,
    id,
    sourceWorkoutId,
    plan: snapshot,
    status: 'active',
    startedAtMs: now,
    finishedAtMs: null,
    progress: {
      schemaVersion: 1,
      steps: snapshot.items.map((item) => freshStep(item, item.exerciseProfile?.unilateral ?? unilateralIds.has(item.exerciseId))),
      currentId: snapshot.items[0]?.id,
      elapsedMs: 0,
      activeSinceMs: now,
      earlyFinish: false,
    },
  });
}

export function remainingTime(clock: TimerClock, now: number) {
  return clock.state === 'running' ? Math.max(0, clock.deadlineMs - now) : clock.remainingMs;
}

export function elapsedWorkoutTime(session: WorkoutSession, now: number) {
  const { elapsedMs, activeSinceMs } = session.progress;
  return elapsedMs + (activeSinceMs === null ? 0 : Math.max(0, now - activeSinceMs));
}

export function sessionPlanSteps(session: WorkoutSession) {
  const { steps, shavasanaStarted } = session.progress;
  return shavasanaStarted ? steps : steps.filter(({ item }) => !isShavasana(item));
}

export function sessionStats(session: WorkoutSession) {
  const steps = sessionPlanSteps(session);
  return {
    exercises: steps.filter((step) => step.status === 'completed' && !step.item.yoga?.transition).length,
    sets: steps.reduce((sum, step) => sum + step.completedSets, 0),
    skipped: steps.filter((step) => step.status === 'skipped').length,
    pending: steps.filter((step) => step.status === 'pending').length,
  };
}

function pausedTimer(timer: SessionTimer, now: number, resumeWithWorkout: boolean): SessionTimer {
  return {
    ...timer,
    clock: { state: 'paused', remainingMs: remainingTime(timer.clock, now), resumeWithWorkout },
  };
}

function runningTimer(kind: SessionTimer['kind'], milliseconds: number, now: number): SessionTimer {
  return { kind, clock: { state: 'running', deadlineMs: now + milliseconds } };
}

function updateStep(step: SessionStep, action: StepAction, now: number): SessionStep {
  const { item, timer } = step;
  const { dose } = item;
  const remaining = timer ? remainingTime(timer.clock, now) : 0;

  switch (action.type) {
    case 'start-timer':
      return dose.kind === 'timed' && !timer && !item.yoga?.transition
        ? { ...step, timer: runningTimer('work', dose.durationSeconds * 1000, now) }
        : step;
    case 'pause-timer':
      return timer?.clock.state === 'running' && remaining > 0
        ? { ...step, timer: pausedTimer(timer, now, false) }
        : step;
    case 'resume-timer':
      return timer?.clock.state === 'paused' && remaining > 0
        ? { ...step, timer: runningTimer(timer.kind, remaining, now) }
        : step;
    case 'extend-timer':
      if (!timer) return step;
      return {
        ...step,
        timer: timer.clock.state === 'paused' && remaining > 0
          ? { ...timer, clock: { ...timer.clock, remainingMs: remaining + 15_000 } }
          : runningTimer(timer.kind, remaining + 15_000, now),
      };
    case 'skip-timer':
      return timer && remaining > 0
        ? { ...step, timer: { ...timer, clock: { state: 'paused', remainingMs: 0, resumeWithWorkout: false } } }
        : step;
    case 'continue-after-rest':
      return timer?.kind === 'rest' && remaining === 0 ? { ...step, timer: null } : step;
    case 'confirm':
      if (dose.kind === 'timed') {
        const ready = item.yoga?.transition || (timer?.kind === 'work' && (item.yoga || remaining === 0));
        return ready ? { ...step, status: 'completed', timer: null } : step;
      }
      if (timer) return step;
      const completedSets = step.completedSets + 1;
      if (completedSets === dose.sets) return { ...step, status: 'completed', completedSets };
      return {
        ...step,
        completedSets,
        timer: dose.restSeconds > 0 ? runningTimer('rest', dose.restSeconds * 1000, now) : null,
      };
    case 'skip-exercise':
      return { ...step, status: 'skipped', timer: null };
    case 'replace':
      return { ...step, status: 'replaced', timer: null };
  }
}

export function updateWorkoutSession(session: WorkoutSession, action: PlayerAction, now: number): WorkoutSession {
  if (session.status === 'completed' || session.status === 'cancelled') return session;
  const { progress } = session;
  const index = progress.steps.findIndex(({ item }) => item.id === progress.currentId);
  const current = progress.steps[index];
  const nextVersion = session.version + 1;

  function changeStep(step: SessionStep) {
    return progress.steps.map((entry, i) => i === index ? step : entry);
  }

  function closeRestHint() {
    return progress.restHints?.open ? { ...progress, restHints: { ...progress.restHints, open: false } } : progress;
  }

  if (action.type === 'dismiss-rest-hint') {
    const updated = closeRestHint();
    return updated === progress ? session : { ...session, version: nextVersion, progress: updated };
  }

  if (action.type === 'pause' && session.status === 'active') {
    const timer = current?.timer;
    const steps = current && timer?.clock.state === 'running'
      ? changeStep({ ...current, timer: pausedTimer(timer, now, true) })
      : progress.steps;
    return {
      ...session, version: nextVersion, status: 'paused',
      progress: { ...closeRestHint(), steps, activeSinceMs: null, elapsedMs: elapsedWorkoutTime(session, now) },
    };
  }
  if (action.type === 'resume' && session.status === 'paused') {
    const timer = current?.timer;
    const steps = current && timer?.clock.state === 'paused' && timer.clock.resumeWithWorkout
      ? changeStep({ ...current, timer: runningTimer(timer.kind, timer.clock.remainingMs, now) })
      : progress.steps;
    return { ...session, version: nextVersion, status: 'active', progress: { ...progress, steps, activeSinceMs: now } };
  }
  if (action.type === 'go-to') {
    if (action.itemId === progress.currentId ||
      !sessionPlanSteps(session).some((step) => step.item.id === action.itemId && step.status !== 'replaced')) return session;
    const steps = current?.timer
      ? changeStep({ ...current, timer: pausedTimer(current.timer, now, false) })
      : progress.steps;
    return { ...session, version: nextVersion, progress: { ...closeRestHint(), steps, currentId: action.itemId } };
  }
  if (action.type === 'start-shavasana') {
    if (!session.plan.yoga || session.status !== 'active' || progress.currentId !== null ||
      progress.shavasanaStarted || sessionStats(session).pending > 0) return session;
    const first = progress.steps.find(({ item }) => isShavasana(item));
    if (!first) return session;
    return {
      ...session, version: nextVersion,
      progress: { ...progress, currentId: first.item.id, shavasanaStarted: true },
    };
  }
  if (action.type === 'finish') {
    const { exercises, sets } = sessionStats(session);
    const pending = progress.steps.some(({ item, status }) => status === 'pending' && !isShavasana(item));
    const completed = !action.cancel && (exercises > 0 || sets > 0);
    return {
      ...session,
      version: nextVersion,
      status: completed ? 'completed' : 'cancelled',
      finishedAtMs: Math.max(session.startedAtMs, now),
      progress: {
        ...closeRestHint(),
        steps: progress.steps.map((step) => step.timer ? { ...step, timer: null } : step),
        currentId: null,
        elapsedMs: elapsedWorkoutTime(session, now),
        activeSinceMs: null,
        earlyFinish: completed && pending,
      },
    };
  }
  if (action.type === 'pause' || action.type === 'resume' || current?.status !== 'pending' || session.status !== 'active') {
    return session;
  }

  if (action.type === 'replace') {
    if (session.plan.yoga || action.item.phase !== current.item.phase || action.item.dose.kind !== current.item.dose.kind ||
      progress.steps.some(({ item }) => item.id === action.item.id || item.exerciseId === action.item.exerciseId)) return session;
    if (action.item.dose.kind === 'reps' && current.item.dose.kind === 'reps' && current.completedSets > 0 &&
      action.item.dose.sets !== current.item.dose.sets - current.completedSets) return session;
    const next = freshStep(action.item, action.unilateral);
    next.timer = current.timer?.kind === 'rest' ? current.timer : null;
    const steps = changeStep(updateStep(current, action, now));
    steps.splice(index + 1, 0, next);
    return { ...session, version: nextVersion, progress: { ...closeRestHint(), steps, currentId: next.item.id } };
  }

  const next = updateStep(current, action, now);
  if (next === current) return session;
  const steps = changeStep(next);
  const canAdvance = (step: SessionStep) => step.status === 'pending' &&
    (progress.shavasanaStarted || !isShavasana(step.item));
  const following = next.status === 'pending' ? next : (
    steps.slice(index + 1).find(canAdvance) ?? steps.slice(0, index).find(canAdvance)
  );
  const leavesBreak = action.type === 'confirm' || action.type === 'continue-after-rest' || action.type === 'skip-exercise';
  const updated = { ...(leavesBreak ? closeRestHint() : progress), steps, currentId: following?.item.id ?? null };
  if (action.type === 'confirm' && action.restHintsEnabled && !session.plan.yoga &&
    current.item.dose.kind === 'reps' && following?.item.dose.kind === 'reps') {
    const restHints = nextRestHint(progress.restHints, elapsedWorkoutTime(session, now));
    if (restHints) updated.restHints = restHints;
  }
  return { ...session, version: nextVersion, progress: updated };
}
