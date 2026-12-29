import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { isApproved, validateCatalog } from '../catalog';
import { categories, planSchema, workoutDurations, workoutPhases, type Category, type WorkoutRequest } from '../workout';
import { generateWorkout } from './generate-workout';
import { replacementOptions } from './replace-exercise';
import { planExercise } from './workout-item';
import { testCatalog, testExercise } from './workout-test-catalog';

const request: WorkoutRequest = {
  categories: ['full_body'], durationMinutes: 30, favoriteIds: [], excludedIds: [], seed: 1,
};
const catalog = validateCatalog(testCatalog);

function generate(input: Partial<WorkoutRequest> = {}, source = catalog) {
  const result = generateWorkout({ ...request, ...input }, source);
  if (!result.ok) throw new Error(result.message);
  return result;
}

const selectable = categories.filter((category) => category !== 'full_body');
const combinations: Category[][] = [
  ['full_body'],
  ...Array.from({ length: (1 << selectable.length) - 1 }, (_, index) =>
    selectable.filter((_, bit) => (index + 1) & (1 << bit))),
];
const byId = new Map(catalog.exercises.map((exercise) => [exercise.id, exercise]));
const chosenIds = (input: Partial<WorkoutRequest> = {}) => generate(input).plan.items.map(({ exerciseId }) => exerciseId);

describe('workout generator', () => {
  it.each(workoutDurations)('covers all valid category combinations at %i minutes', (durationMinutes) => {
    const [warmupLimit, cooldownLimit] = durationMinutes === 90 ? [600, 480] : durationMinutes === 60 ? [420, 300] : [300, 300];
    for (const selection of combinations) {
      const { plan, warnings } = generate({ categories: selection, durationMinutes });
      expect(warnings, selection.join(',')).toEqual([]);
      expect(v.safeParse(planSchema, plan).success).toBe(true);
      expect(new Set(plan.items.map((item) => item.phase))).toEqual(new Set(workoutPhases));
      expect(plan.estimatedSeconds).toBe(plan.items.reduce((sum, item) => sum + item.estimatedSeconds, 0));
      expect(plan.estimatedSeconds).toBeLessThanOrEqual(durationMinutes * 60);
      const allocated = (phase: string) => plan.items.filter((item) => item.phase === phase)
        .reduce((sum, item) => sum + item.estimatedSeconds, 0);
      expect(allocated('warmup')).toBeLessThanOrEqual(warmupLimit);
      expect(allocated('cooldown')).toBeLessThanOrEqual(cooldownLimit);
      expect(allocated('main')).toBeLessThanOrEqual(durationMinutes * 60 - warmupLimit - cooldownLimit);
    }
  });

  it('is reproducible after normalizing categories and reordering catalog rows', () => {
    const a = generate({ categories: ['arms', 'back', 'arms'] });
    const b = generate({ categories: ['back', 'arms'] }, { ...catalog, exercises: [...catalog.exercises].reverse() });
    expect(a).toEqual(b);
  });

  it('varies equal choices with the seed and keeps IDs and exercise selections unique', () => {
    const plans = Array.from({ length: 64 }, (_, seed) => generate({ seed }).plan);
    expect(new Set(plans.map((plan) => plan.id)).size).toBe(plans.length);
    expect(new Set(plans.map((plan) => plan.items.map((item) => item.exerciseId).join(','))).size).toBeGreaterThan(1);
    for (const plan of plans) {
      expect(new Set(plan.items.map((item) => item.id)).size).toBe(plan.items.length);
      expect(new Set(plan.items.map((item) => item.exerciseId)).size).toBe(plan.items.length);
      expect(plan.items.every((item) => {
        const exercise = byId.get(item.exerciseId);
        return exercise && isApproved(exercise) && exercise.phases.includes(item.phase);
      })).toBe(true);
    }
  });

  it.each([
    null,
    { ...request, categories: [] },
    { ...request, categories: ['legs', 'full_body'] },
    { ...request, categories: ['typo'] },
    { ...request, durationMinutes: 15 },
    { ...request, excludedIds: [null] },
    { ...request, seed: Infinity },
  ])('rejects invalid input %j', (input) => {
    expect(generateWorkout(input, catalog)).toMatchObject({ ok: false, reason: 'invalid_request' });
  });

  it('rejects all-excluded, empty, draft-only and incomplete catalogs', () => {
    const excludedIds = catalog.exercises.map(({ id }) => id);
    const draftOnly = { ...catalog, exercises: catalog.exercises.filter((exercise) => !isApproved(exercise)) };
    const noCooldown = { ...catalog, exercises: catalog.exercises.filter(({ phases }) => !phases.includes('cooldown')) };
    for (const source of [draftOnly, noCooldown, { ...catalog, exercises: [] }]) {
      expect(generateWorkout(request, source)).toMatchObject({ ok: false, reason: 'insufficient_catalog' });
    }
    expect(generateWorkout({ ...request, excludedIds }, catalog)).toMatchObject({ ok: false, reason: 'insufficient_catalog' });
  });

  it('reports a time-budget failure when a required phase cannot fit', () => {
    const hugeCooldown = { ...catalog, exercises: catalog.exercises.map((exercise) =>
      exercise.id === 'cool-stretch' ? { ...exercise, transitionSeconds: 350 } : exercise) };
    expect(generateWorkout(request, hugeCooldown)).toMatchObject({ ok: false, reason: 'time_budget' });
    expect(generate({ durationMinutes: 90 }, hugeCooldown).plan.items.some(({ phase }) => phase === 'cooldown')).toBe(true);
  });

  it('keeps phase-specific exclusions and treats favorites as a bonus only among eligible candidates', () => {
    expect(chosenIds({ favoriteIds: ['pull-b', 'text-draft', 'image-draft'] })).toContain('pull-b');
    const ids = chosenIds({ favoriteIds: ['pull-b', 'warm-cardio'], excludedIds: ['pull-b', 'warm-cardio'] });
    expect(ids).toContain('pull-a');
    expect(ids).not.toContain('pull-b');
    expect(ids).not.toContain('warm-cardio');
    expect(ids).not.toContain('text-draft');
    expect(ids).not.toContain('image-draft');
    expect(generate({ excludedIds: ['warm-cardio'] }).warnings).toContain('В разминку не удалось включить кардио.');
  });

  it('only adapts warmup and rest timers at 90 minutes and reports missing movement targets', () => {
    const { plan, warnings } = generate({
      durationMinutes: 90, excludedIds: ['push', 'core'],
    });
    expect(warnings[0]).toContain('жим, кор');
    expect(plan.estimatedSeconds).toBeLessThan(90 * 60);
    for (const item of plan.items) {
      const exercise = byId.get(item.exerciseId)!;
      const { dose } = exercise;
      const adjusted = exercise.type === 'cardio' && dose.kind === 'timed'
        ? { ...dose, durationSeconds: 480 }
        : exercise.type === 'strength' && dose.kind === 'reps' && dose.sets > 1
          ? { ...dose, restSeconds: 120 } : dose;
      expect(item).toMatchObject(planExercise({ ...exercise, dose: adjusted }, item.phase));
    }
  });

  it('reserves mobility work in a mixed plan and keeps the mobility-only main non-strength', () => {
    const mobility = generate({ categories: ['mobility'] }).plan.items.filter(({ phase }) => phase === 'main');
    expect(mobility.every(({ exerciseId }) => ['mobility', 'balance'].includes(exerciseId))).toBe(true);
    const mixed = generate({ categories: ['legs', 'mobility'] }).plan.items.filter(({ phase }) => phase === 'main');
    expect(mixed.map(({ exerciseId }) => exerciseId)).toEqual(expect.arrayContaining(['squat', 'mobility']));
  });

  it('uses the catalog time for both sides exactly once and only rests between sets', () => {
    const core = generate({ categories: ['core'] }).plan.items.find(({ exerciseId }) => exerciseId === 'core');
    expect(core?.estimatedSeconds).toBe(3 * 50 + 2 * 90 + 20);
  });

  it('selects a shorter eligible movement when a longer favorite would leave another target uncovered', () => {
    const longer = { ...catalog, exercises: catalog.exercises.map((exercise) => exercise.id === 'pull-b'
      ? { ...exercise, transitionSeconds: 1070 }
      : exercise) };
    const { plan, warnings } = generate({ categories: ['back', 'legs'], favoriteIds: ['pull-b'] }, longer);
    expect(warnings).toEqual([]);
    expect(plan.items.map(({ exerciseId }) => exerciseId)).toContain('squat');
    expect(plan.items.map(({ exerciseId }) => exerciseId)).not.toContain('pull-b');
  });

  it('reserves time for all remaining goals together, including mixed mobility', () => {
    const source = { ...catalog, exercises: catalog.exercises.map((exercise) => exercise.id === 'pull-b'
      ? { ...exercise, transitionSeconds: 500 } : exercise) };
    const { plan, warnings } = generate({
      categories: ['back', 'legs', 'core', 'mobility'], favoriteIds: ['pull-b'],
    }, source);
    expect(warnings).toEqual([]);
    const main = plan.items.filter((item) => item.phase === 'main').map((item) => item.exerciseId);
    expect(main).toEqual(expect.arrayContaining(['squat', 'core', 'mobility']));
    expect(main).not.toContain('pull-b');
  });
});

describe('workout check-in', () => {
  it('keeps the only exercise for a goal even if it exceeds 80% of a short plan', () => {
    const input: Partial<WorkoutRequest> = { categories: ['core'], durationMinutes: 90 };
    const usual = generate(input).plan;
    expect(generate({ ...input, checkIn: { energy: 'low' } }).plan).toEqual(usual);
  });

  it('keeps the original plan for blank or neutral answers and for high energy', () => {
    const usual = generate();
    expect(generate({ checkIn: {} })).toEqual(usual);
    expect(generate({ checkIn: { wellbeing: 'usual', energy: 'high', mood: 'neutral' } })).toEqual(usual);
  });

  it('postpones when the user feels unwell and rejects unknown check-in values', () => {
    expect(generateWorkout({ ...request, checkIn: { wellbeing: 'unwell', energy: 'high' } }, catalog))
      .toMatchObject({ ok: false, reason: 'postponed' });
    expect(generateWorkout({ ...request, checkIn: { energy: 'unknown' } }, catalog))
      .toMatchObject({ ok: false, reason: 'invalid_request' });
  });

  it('uses the 80% main limit once, keeps both other phases and preserves catalog doses', () => {
    const source = { ...catalog, exercises: catalog.exercises.map((exercise) => exercise.id === 'core'
      ? { ...exercise, transitionSeconds: 640 } : exercise) };
    const categories: Category[] = ['back', 'core'];
    const usual = generate({ categories }, source).plan;
    const lighter = generate({ categories, checkIn: { energy: 'low' } }, source);
    expect(generate({ categories, checkIn: { wellbeing: 'easier', energy: 'high' } }, source)).toEqual(lighter);
    expect(generate({ categories, checkIn: { wellbeing: 'easier', energy: 'low' } }, source)).toEqual(lighter);
    expect(generateWorkout({ ...request, categories: ['core'], checkIn: { energy: 'low' } }, source))
      .toMatchObject({ ok: false, reason: 'time_budget' });

    const main = lighter.plan.items.filter(({ phase }) => phase === 'main');
    expect(usual.items.some(({ exerciseId }) => exerciseId === 'core')).toBe(true);
    expect(main.some(({ exerciseId }) => exerciseId === 'core')).toBe(false);
    expect(main.length).toBeGreaterThan(0);
    expect(main.reduce((time, item) => time + item.estimatedSeconds, 0)).toBeLessThanOrEqual(16 * 60);
    expect(lighter.warnings[0]).toContain('Кор');
    expect(lighter.plan.items.filter(({ phase }) => phase !== 'main').map(({ exerciseId }) => exerciseId))
      .toEqual(usual.items.filter(({ phase }) => phase !== 'main').map(({ exerciseId }) => exerciseId));
    for (const item of lighter.plan.items) {
      expect(item.dose).toEqual(planExercise(byId.get(item.exerciseId)!, item.phase).dose);
    }
  });

  it('uses mood to choose between suitable exercises and still honors exclusions', () => {
    const familiarIds = ['pull-a'];
    const calm: Partial<WorkoutRequest> = { checkIn: { mood: 'calm' }, familiarIds, favoriteIds: ['pull-b'] };
    const variety: Partial<WorkoutRequest> = { checkIn: { mood: 'variety' }, familiarIds, favoriteIds: ['pull-a'] };
    expect(chosenIds(calm)).toContain('pull-a');
    expect(chosenIds(variety)).toContain('pull-b');
    expect(chosenIds({ ...calm, excludedIds: ['pull-a'] })).not.toContain('pull-a');
    expect(generate({ checkIn: { mood: 'variety' }, familiarIds }))
      .toEqual(generate({ checkIn: { mood: 'variety' }, familiarIds }, { ...catalog, exercises: [...catalog.exercises].reverse() }));
  });
});

describe('exercise replacement', () => {
  const { plan } = generate({ favoriteIds: ['pull-a'], excludedIds: ['pull-b'] });
  const original = plan.items.find(({ exerciseId }) => exerciseId === 'pull-a')!;
  const preferences = { favoriteIds: [], excludedIds: [] };

  it('keeps phase and slot, recalculates time, and leaves the original plan intact', () => {
    const [option] = replacementOptions(plan, original.id, catalog, preferences);
    expect(option?.exercise.id).toBe('pull-b');
    expect(option?.plan.items.find(({ id }) => id === original.id)).toMatchObject({
      exerciseId: 'pull-b', phase: 'main', nameSnapshot: 'Упражнение pull-b',
    });
    expect(option?.plan.estimatedSeconds).toBe(plan.estimatedSeconds);
    expect(plan.items.find(({ id }) => id === original.id)).toBe(original);
  });

  it('rejects current exercises, draft, excluded, wrong phase, pattern, or primary muscles', () => {
    const incompatible = [
      testExercise('wrong-muscle', { primaryMuscles: ['quads'] }),
      testExercise('wrong-pattern', { movementPattern: 'elbow_flexion' }),
      testExercise('wrong-phase', { phases: ['warmup'] }),
      testExercise('wrong-type', { type: 'mobility' }),
    ];
    expect(replacementOptions(plan, original.id, { ...catalog, exercises: [...catalog.exercises, ...incompatible] }, {
      favoriteIds: ['pull-b', 'text-draft'],
      excludedIds: ['pull-b'],
    })).toEqual([]);
    expect(replacementOptions(plan, 'missing', catalog, preferences)).toEqual([]);
  });

  it('reduces sets to fit when possible and reports an overrun when one set cannot fit', () => {
    const constrained = {
      ...plan,
      estimatedSeconds: 1800,
      items: plan.items.map((item, index) => index === 0
        ? { ...item, estimatedSeconds: item.estimatedSeconds + 1800 - plan.estimatedSeconds }
        : item),
    };
    const replacements = {
      ...catalog,
      exercises: catalog.exercises.map((exercise) => exercise.id === 'pull-b' ? {
        ...exercise, dose: { kind: 'reps' as const, sets: 3, reps: 8, restSeconds: 80, estimatedSetSeconds: 80 },
      } : exercise),
    };
    const [short] = replacementOptions(constrained, original.id, replacements, preferences);
    expect(short).toMatchObject({ shortened: true, overBudgetSeconds: 0 });
    expect(short?.plan.items.find(({ id }) => id === original.id)?.dose).toMatchObject({ kind: 'reps', sets: 1 });

    const tooLong = {
      ...replacements,
      exercises: replacements.exercises.map((exercise) => exercise.id === 'pull-b'
        ? { ...exercise, transitionSeconds: 220 }
        : exercise),
    };
    const [long] = replacementOptions(constrained, original.id, tooLong, preferences);
    expect(long?.shortened).toBe(false);
    expect(long?.overBudgetSeconds).toBeGreaterThan(0);
    expect(long?.plan.estimatedSeconds).toBe(1800 + (long?.overBudgetSeconds ?? 0));
  });
});
