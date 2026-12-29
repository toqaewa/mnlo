import * as v from 'valibot';
import { isApproved, type ExerciseCatalog } from '../catalog';
import type { Exercise } from '../exercise';
import { categories, workoutDurations, type WorkoutPlan, type WorkoutResult } from '../workout';
import { postponeWorkoutMessage, workoutCheckInSchema, workoutMode, type WorkoutCheckIn } from '../workout-check-in';
import { planExercise, type PlannedExercise } from './workout-item';
import { planPhases } from './workout-phases';
import { isCompound, isMobility, workoutTargets, workoutTemplate } from './workout-targets';

const ids = v.array(v.pipe(v.string(), v.trim(), v.nonEmpty()));
const requestSchema = v.object({
  categories: v.pipe(v.array(v.picklist(categories)), v.nonEmpty()),
  durationMinutes: v.picklist(workoutDurations),
  favoriteIds: ids,
  excludedIds: ids,
  seed: v.pipe(v.number(), v.safeInteger()),
  checkIn: v.optional(workoutCheckInSchema),
  familiarIds: v.optional(ids, []),
});

const phaseMinutes = { 30: [5, 5], 45: [5, 5], 60: [7, 5], 90: [10, 8] } as const;

export function workoutPhaseBudgets(duration: (typeof workoutDurations)[number], lighter: boolean) {
  const [warmMinutes, coolMinutes] = phaseMinutes[duration];
  const mainSeconds = (duration - warmMinutes - coolMinutes) * 60;
  return { warmup: warmMinutes * 60, main: lighter ? Math.floor(mainSeconds * 4 / 5) : mainSeconds, cooldown: coolMinutes * 60 };
}

type Candidate = {
  exercise: Exercise;
  seconds: number;
  favorite: boolean;
  tieBreak: number;
};

function hash(text: string, initial = 2_166_136_261) {
  let value = initial;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 16_777_619);
  }
  value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
  return (value ^ (value >>> 13)) >>> 0;
}

// A deterministic UUIDv8 for plan and item identities.
function stableId(text: string) {
  const hex = [0x811c9dc5, 0x9e3779b9, 0x27d4eb2f, 0x165667b1]
    .map((initial) => hash(text, initial).toString(16).padStart(8, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
}

function comparePreference(a: Candidate, b: Candidate) {
  return Number(b.favorite) - Number(a.favorite) || a.tieBreak - b.tieBreak ||
    (a.exercise.id < b.exercise.id ? -1 : Number(a.exercise.id !== b.exercise.id));
}

function mainPreference(mood: WorkoutCheckIn['mood'], familiarIds: string[]) {
  if (mood !== 'calm' && mood !== 'variety') return comparePreference;
  const familiar = new Set(familiarIds);
  function familiarity(candidate: Candidate) {
    return Number(familiar.has(candidate.exercise.id));
  }
  return mood === 'calm'
    ? (a: Candidate, b: Candidate) => familiarity(b) - familiarity(a) || comparePreference(a, b)
    : (a: Candidate, b: Candidate) => familiarity(a) - familiarity(b) ||
      Number(b.favorite) - Number(a.favorite) || b.tieBreak - a.tieBreak || comparePreference(a, b);
}

function warmupOptions(candidates: Candidate[], budget: number): Candidate[][] {
  const cardio = candidates.filter(({ exercise }) => exercise.type === 'cardio');
  const preparation = candidates.filter(({ exercise }) => exercise.type !== 'cardio');

  return [
    ...cardio.flatMap((first) => preparation
      .filter((second) => first.seconds + second.seconds <= budget).map((second) => [first, second])),
    ...[...cardio, ...preparation].map((candidate) => [candidate]),
  ];
}

function pickPhases(warmups: Candidate[][], cooldowns: Candidate[], main: Candidate[]) {
  for (const warmup of warmups) {
    for (const cooldown of cooldowns) {
      if (warmup.includes(cooldown)) continue;
      if (main.some((candidate) => candidate !== cooldown && !warmup.includes(candidate))) {
        return { warmup, cooldown };
      }
    }
  }
}

type Targets = ReturnType<typeof workoutTargets>;

// A single movement may cover several goals. There are at most six strength goals.
function coverageTime(candidates: Candidate[]) {
  const cache = new Map<string, number>();
  return function minimum(targets: Targets): number {
    const first = targets[0];
    if (!first) return 0;
    const key = targets.map((target) => target.label).join(',');
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    let best = Infinity;
    for (const { exercise, seconds } of candidates) {
      if (!first.primary(exercise) || seconds >= best) continue;
      const rest = targets.filter((target) => !target.primary(exercise));
      best = Math.min(best, seconds + minimum(rest));
    }
    cache.set(key, best);
    return best;
  };
}

function pickMain(
  candidates: Candidate[],
  budget: number,
  targets: Targets,
  preferredPatterns: Exercise['movementPattern'][] = [],
  compareChoices = comparePreference,
  minimum = coverageTime(candidates),
) {
  const chosen: Candidate[] = [];
  const uncovered = new Set(targets);
  const patterns = new Set<Exercise['movementPattern']>();
  const pool = [...candidates];

  while (true) {
    const ranked = pool.flatMap((candidate) => {
      if (candidate.seconds > budget) return [];
      const pattern = candidate.exercise.movementPattern;
      const coverage = [...uncovered].filter((target) => target.primary(candidate.exercise));
      if (!coverage.length && patterns.has(pattern)) return [];

      const primary = targets.filter((target) => target.primary(candidate.exercise)).length;
      const secondary = targets.filter((target) => target.secondary?.(candidate.exercise)).length;
      const remaining = [...uncovered].filter((target) => !coverage.includes(target));
      const fits = candidate.seconds + minimum(remaining) <= budget;
      return [{ candidate, coverage, primary, secondary, fits, preferred: preferredPatterns.includes(pattern) }];
    });

    ranked.sort((a, b) => Number(b.fits) - Number(a.fits) || b.coverage.length - a.coverage.length ||
      (a.fits ? 0 : a.candidate.seconds - b.candidate.seconds) ||
      Number(isCompound(b.candidate.exercise)) - Number(isCompound(a.candidate.exercise)) ||
      b.primary - a.primary || b.secondary - a.secondary || Number(b.preferred) - Number(a.preferred) ||
      compareChoices(a.candidate, b.candidate));

    const next = ranked[0];
    if (!next) break;
    chosen.push(next.candidate);
    budget -= next.candidate.seconds;
    patterns.add(next.candidate.exercise.movementPattern);
    next.coverage.forEach((target) => uncovered.delete(target));
    pool.splice(pool.indexOf(next.candidate), 1);
  }

  // Put compound movements before accessories regardless of the coverage search order.
  return chosen.sort((a, b) => Number(isCompound(b.exercise)) - Number(isCompound(a.exercise)));
}

export function workoutWarnings(plan: WorkoutPlan, catalog: ExerciseCatalog): string[] {
  const byId = new Map(catalog.exercises.filter(isApproved).map((exercise) => [exercise.id, exercise]));
  const main = plan.items.flatMap((item) => {
    const exercise = byId.get(item.exerciseId);
    return item.phase === 'main' && exercise ? [exercise] : [];
  });
  const missing = workoutTargets(plan.categories).filter((target) => !main.some(target.primary));
  const warnings: string[] = [];
  if (missing.length) {
    warnings.push(`В основной части не удалось подобрать упражнения для следующих целей: ${missing.map(({ label }) => label).join(', ')}.`);
  }

  const warmup = plan.items.filter((item) => item.phase === 'warmup');
  if (!warmup.some((item) => byId.get(item.exerciseId)?.type === 'cardio')) {
    warnings.push('В разминку не удалось включить кардио.');
  }
  if (!warmup.some((item) => {
    const exercise = byId.get(item.exerciseId);
    return exercise && isMobility(exercise);
  })) warnings.push('В разминку не удалось включить подготовительные движения.');

  return warnings;
}

export function generateWorkout(input: unknown, catalog: ExerciseCatalog): WorkoutResult {
  const parsed = v.safeParse(requestSchema, input);
  if (!parsed.success) return { ok: false, reason: 'invalid_request', message: 'Выбери категории и длительность тренировки.' };

  const request = parsed.output;
  const mode = workoutMode(request.checkIn);
  if (mode === 'postpone') return { ok: false, reason: 'postponed', message: postponeWorkoutMessage };
  const selected = categories.filter((category) => request.categories.includes(category));
  if (selected.includes('full_body') && selected.length > 1) {
    return { ok: false, reason: 'invalid_request', message: 'Выбери «Всё тело» или отдельные категории.' };
  }

  const exclude = new Set(request.excludedIds);
  const favorites = new Set(request.favoriteIds);
  const candidates = catalog.exercises.filter((exercise) => isApproved(exercise) && !exclude.has(exercise.id))
    .map((exercise): Candidate => ({
      exercise,
      seconds: planExercise(exercise, 'main').estimatedSeconds,
      favorite: favorites.has(exercise.id),
      tieBreak: hash(`${request.seed}:${exercise.id}`),
    })).sort(comparePreference);

  const targets = workoutTargets(selected);
  const template = workoutTemplate(selected);
  const warmups = candidates.filter(({ exercise }) => exercise.phases.includes('warmup') &&
    (exercise.type === 'cardio' || isMobility(exercise)));
  const cooldowns = candidates.filter(({ exercise }) => exercise.phases.includes('cooldown') &&
    (exercise.type === 'stretching' || exercise.type === 'mobility'));
  const main = candidates.filter(({ exercise }) => exercise.phases.includes('main') &&
    targets.some((target) => target.primary(exercise) || target.secondary?.(exercise)));
  if (!pickPhases(warmups.map((candidate) => [candidate]), cooldowns, main)) {
    return {
      ok: false, reason: 'insufficient_catalog',
      message: 'Не хватает проверенных упражнений для разминки, основной части и заминки. Попробуй выбрать другие категории.',
    };
  }

  const { warmup: warmSeconds, main: mainSeconds, cooldown: coolSeconds } =
    workoutPhaseBudgets(request.durationMinutes, false);
  const anchors = pickPhases(
    warmupOptions(warmups.filter((entry) => entry.seconds <= warmSeconds), warmSeconds),
    cooldowns.filter((entry) => entry.seconds <= coolSeconds),
    main.filter((entry) => entry.seconds <= mainSeconds),
  );
  const tooLong = {
    ok: false,
    reason: 'time_budget',
    message: mode === 'lighter'
      ? 'Для плана полегче не хватает подходящих упражнений в выбранное время. Попробуй выбрать другие категории.'
      : 'Упражнения не помещаются в выбранное время. Попробуй выбрать более долгую тренировку.',
  } as const;
  if (!anchors) return tooLong;

  const unassigned = main.filter((entry) => !anchors.warmup.includes(entry) && entry !== anchors.cooldown);
  const mobility = unassigned.filter(({ exercise }) => isMobility(exercise));
  const strength = unassigned.filter(({ exercise }) => !isMobility(exercise));
  const mobilityTargets = workoutTargets(['mobility']);
  const strengthTargets = workoutTargets(selected.filter((category) => category !== 'mobility'))
    .filter((target) => strength.some(({ exercise }) => target.primary(exercise)));

  const compareMain = mainPreference(request.checkIn?.mood, request.familiarIds);
  const mobilityPatterns = workoutTemplate(['mobility']).preferredPatterns;
  const minimum = coverageTime(strength);
  const shortestStrength = Math.min(...strength.map((entry) => entry.seconds));
  const strengthReserve = minimum(strengthTargets);

  function buildMain(seconds: number, availableMobility: Candidate[]) {
    const shortestMobility = Math.min(...availableMobility.map((entry) => entry.seconds));
    const reserve = strengthReserve + shortestMobility <= seconds ? strengthReserve : shortestStrength;
    const mobilityBudget = shortestStrength <= seconds
      ? Math.min(seconds - reserve, Math.max(Math.floor(seconds / 4), shortestMobility))
      : seconds;
    const mobilityWork = pickMain(availableMobility, mobilityBudget, mobilityTargets, mobilityPatterns, compareMain);
    const remaining = seconds - mobilityWork.reduce((sum, entry) => sum + entry.seconds, 0);
    return [
      ...pickMain(strength, remaining, strengthTargets, template.preferredPatterns, compareMain, minimum),
      ...mobilityWork,
    ];
  }

  const mainWork = buildMain(mainSeconds, mobility);
  const used = new Set([...anchors.warmup, ...mainWork, anchors.cooldown]);
  const extraCooldown = pickMain(
    cooldowns.filter((entry) => !used.has(entry) && entry.exercise.movementPattern !== anchors.cooldown.exercise.movementPattern),
    coolSeconds - anchors.cooldown.seconds,
    [],
  );

  const cooldownWork = [anchors.cooldown, ...extraCooldown];
  const phases = planPhases({
    duration: request.durationMinutes, lighter: mode === 'lighter', targets, mainSeconds,
    lightSeconds: workoutPhaseBudgets(request.durationMinutes, true).main,
    warmup: anchors.warmup, main: mainWork, cooldown: cooldownWork, warmSeconds, coolSeconds,
    stretches: cooldowns.filter(({ exercise }) => exercise.type === 'stretching'),
    cardio: candidates.find((candidate) => !used.has(candidate) &&
      candidate.exercise.type === 'cardio' && candidate.exercise.phases.includes('main'))?.exercise,
  });
  if (!phases) return tooLong;
  const items: PlannedExercise[] = [
    ...phases.warmup.map((exercise) => planExercise(exercise, 'warmup')),
    ...phases.work.map((exercise) => planExercise(exercise, 'main')),
    ...phases.cooldown.map(({ exercise }) => planExercise(exercise, 'cooldown')),
  ];
  const id = stableId(JSON.stringify([catalog.version, request.seed, selected, request.durationMinutes, items]));
  const plan: WorkoutPlan = {
    schemaVersion: 1,
    catalogVersion: catalog.version,
    id,
    title: template.title,
    categories: selected,
    requestedMinutes: request.durationMinutes,
    estimatedSeconds: items.reduce((sum, item) => sum + item.estimatedSeconds, 0),
    items: items.map((item) => ({ ...item, id: stableId(JSON.stringify([id, item.exerciseId])) })),
  };

  return { ok: true, plan, warnings: workoutWarnings(plan, catalog) };
}
