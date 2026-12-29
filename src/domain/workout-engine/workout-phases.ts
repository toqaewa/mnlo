import type { Exercise } from '../exercise';
import type { WorkoutRequest } from '../workout';
import type { workoutTargets } from './workout-targets';

type Duration = WorkoutRequest['durationMinutes'];
type Limits = { total: number; sets: number; main: number };
type Choice = { exercise: Exercise; seconds: number };
type Targets = ReturnType<typeof workoutTargets>;

const budgets = {
  30: { usual: { total: 13, sets: 14, main: 7 }, lighter: { total: 12, sets: 12, main: 6 }, focus: 20, cardio: [] },
  45: { usual: { total: 15, sets: 17, main: 9 }, lighter: { total: 13, sets: 14, main: 7 }, focus: 29, cardio: [5] },
  60: { usual: { total: 17, sets: 20, main: 11 }, lighter: { total: 15, sets: 16, main: 9 }, focus: 32, cardio: [15, 5] },
  90: { usual: { total: 18, sets: 22, main: 12 }, lighter: { total: 16, sets: 18, main: 10 }, focus: 36, cardio: [20, 15, 5] },
};

const time = (items: Choice[]) => items.reduce((sum, item) => sum + item.seconds, 0);
const sets = (items: Choice[]) => items.reduce((sum, { exercise: { dose } }) =>
  sum + (dose.kind === 'reps' ? dose.sets : 0), 0);

function trim(pool: Choice[], targets: Targets, slots: number, maxSets: number, seconds: number, goal = seconds) {
  const kept = [...pool];
  // Remove lower-ranked extras first. A time target alone never justifies losing a goal.
  for (let i = kept.length - 1; i >= 0 && kept.length > 1; i--) {
    const item = kept[i]!;
    const overTime = time(kept) > seconds;
    const overSets = sets(kept) > maxSets;
    if (kept.length <= slots && !overTime) {
      if (overSets && item.exercise.dose.kind === 'timed') continue;
      if (!overSets && time(kept) - goal < item.seconds / 2) continue;
    }
    if (targets.some((target) => target.primary(item.exercise) &&
      !kept.some((other) => other !== item && target.primary(other.exercise)))) continue;
    kept.splice(i, 1);
  }
  return kept.length <= slots && sets(kept) <= maxSets && time(kept) <= seconds ? kept : null;
}

export function planPhases(input: {
  duration: Duration; lighter: boolean; targets: Targets; lightSeconds: number; mainSeconds: number;
  warmup: Choice[]; main: Choice[]; cooldown: Choice[]; cardio?: Exercise;
  stretches: Choice[]; warmSeconds: number; coolSeconds: number;
}) {
  const { duration, lighter, targets, warmup, main, cardio } = input;
  const budget = budgets[duration];
  const warmupWork = warmup.map(({ exercise }) => {
    if (duration !== 90 || exercise.type !== 'cardio' || exercise.dose.kind !== 'timed') return exercise;
    const durationSeconds = Math.min(8 * 60, exercise.dose.durationSeconds + input.warmSeconds - time(warmup));
    return { ...exercise, dose: { ...exercise.dose, durationSeconds } };
  });
  const maxCooldown = duration === 90 ? 6 : 4;
  const cooldown = input.cooldown.slice(0, maxCooldown);
  function fit(pool: Choice[], limit: Limits, seconds: number, extra: number, goal?: number) {
    const slots = Math.min(limit.main, limit.total - warmup.length - cooldown.length) - extra;
    return trim(pool, targets, slots, limit.sets - sets(warmup) - sets(cooldown), seconds, goal);
  }

  // Reserve the same side phases in both modes. Keep the mandatory cooldown anchor.
  let usual, light;
  let fallback;
  while (cooldown.length) {
    usual = fit(main, budget.usual, input.mainSeconds, 0);
    if (usual) {
      const eligible = usual.filter(({ seconds }) => seconds <= input.lightSeconds);
      light = eligible.length ? fit(eligible, budget.lighter, input.lightSeconds, 0, time(usual) * 0.8) : null;
      if (light) break;
      // Exclusions can require seven distinct goals with only six slots in lighter mode.
      fallback ??= { warmup: warmupWork, work: usual.map(({ exercise }) => exercise), cooldown: [...cooldown] };
    }
    cooldown.pop();
  }
  if (!usual || !light) return lighter ? undefined : fallback;

  // Select movements with A's shared timer before adjusting the 90-minute plan.
  let timerSeconds = 0;
  if (cardio) {
    for (const minutes of budget.cardio) {
      const durationSeconds = minutes * 60;
      const extra = durationSeconds + cardio.transitionSeconds;
      const normal = fit(usual, budget.usual, Math.min(budget.focus * 60, input.mainSeconds - extra), 1);
      if (!normal || time(normal) + extra <= time(usual)) continue;
      const easy = fit(normal, budget.lighter, Math.min(time(normal), input.lightSeconds - extra), 1, time(normal) * 0.8);
      if (!easy || time(easy.filter(({ exercise }) => exercise.type === 'strength')) < durationSeconds) continue;
      usual = normal;
      light = easy;
      timerSeconds = durationSeconds;
      break;
    }
  }

  // Trimming a mixed plan frees stretches that were unavailable to the first cooldown pass.
  const maxSides = Math.min(budget.usual.total - usual.length, budget.lighter.total - light.length) - Number(!!timerSeconds);
  const used = new Set([...warmup, ...usual, ...cooldown].map(({ exercise }) => exercise.id));
  for (const stretch of input.stretches) {
    if (cooldown.length >= maxCooldown || cooldown.length + warmup.length >= maxSides) break;
    if (used.has(stretch.exercise.id) || stretch.exercise.dose.kind !== 'timed') continue;
    if (time(cooldown) + stretch.seconds <= input.coolSeconds) cooldown.push(stretch);
  }
  const selected = lighter ? light : usual;
  const adjusted = new Map<Choice, Exercise>();
  if (duration === 90) {
    // Both modes keep the same rest on shared movements. Reserve the lighter timer first.
    const lightCardio = timerSeconds && cardio ? timerSeconds + cardio.transitionSeconds : 0;
    let spare = Math.min(budget.focus * 60 - time(usual), input.lightSeconds - time(light) - lightCardio);
    let strength = time(usual.filter(({ exercise }) => exercise.type === 'strength'));
    for (const choice of usual) {
      const { exercise } = choice;
      const { dose } = exercise;
      if (exercise.type !== 'strength' || dose.kind !== 'reps' || dose.sets < 2) continue;
      const extra = Math.min(120 - dose.restSeconds, Math.floor(spare / (dose.sets - 1)));
      if (extra <= 0) continue;
      spare -= extra * (dose.sets - 1);
      strength += extra * (dose.sets - 1);
      adjusted.set(choice, { ...exercise, dose: { ...dose, restSeconds: dose.restSeconds + extra } });
    }
    if (!lighter && cardio && timerSeconds) {
      const focus = strength + time(usual.filter(({ exercise }) => exercise.type !== 'strength'));
      timerSeconds = [35 * 60, 30 * 60].find((seconds) =>
        seconds <= strength && focus + seconds + cardio.transitionSeconds <= input.mainSeconds) ?? timerSeconds;
    }
  }
  const work = selected.map((choice) => adjusted.get(choice) ?? choice.exercise);
  if (timerSeconds && cardio) {
    const afterStrength = work.findIndex((exercise) => exercise.type !== 'strength');
    work.splice(afterStrength < 0 ? work.length : afterStrength, 0,
      { ...cardio, dose: { kind: 'timed', durationSeconds: timerSeconds } });
  }
  return { warmup: warmupWork, work, cooldown };
}
