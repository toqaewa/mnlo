import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import raw from '../../../catalog/exercises.json';
import { isApproved, selectCatalog, validateCatalog } from '../catalog';
import { categories, workoutPhases, type WorkoutPlan, type WorkoutRequest } from '../workout';
import { generateWorkout, workoutPhaseBudgets } from './generate-workout';
import { replacementOptions } from './replace-exercise';
import { isCompound } from './workout-targets';

const catalog = validateCatalog(raw);
const published = selectCatalog(catalog, false);
const request: WorkoutRequest = {
  categories: ['full_body'], durationMinutes: 90, favoriteIds: [], excludedIds: [], seed: 1,
};
function generate(changes: Partial<WorkoutRequest> = {}, source = published) {
  const result = generateWorkout({ ...request, ...changes }, source);
  if (!result.ok) throw new Error(result.message);
  expect(result.warnings).toEqual([]);
  return result.plan;
}
const cardio = (plan: WorkoutPlan) => plan.items.find((item) =>
  item.phase === 'main' && item.exerciseProfile?.type === 'cardio');
const sets = (plan: WorkoutPlan) =>
  plan.items.reduce((sum, { dose }) => sum + (dose.kind === 'reps' ? dose.sets : 0), 0);

it('publishes the six illustrated stretches and the reviewed strength doses', () => {
  const ids = [
    'standing-upper-back-stretch', 'cross-body-shoulder-stretch', 'overhead-triceps-stretch',
    'supine-glute-stretch', 'side-lying-quad-stretch', 'seated-inner-thigh-stretch',
  ];
  for (const id of ids) {
    const stretch = published.exercises.find((exercise) => exercise.id === id)!;
    expect(isApproved(stretch) && existsSync('public/' + stretch.image)).toBe(true);
    expect(generate({ favoriteIds: [id] }).items.some((item) => item.exerciseId === id)).toBe(true);
  }
  const doubles = published.exercises.filter(({ dose }) => dose.kind === 'reps' && dose.sets === 2);
  expect(doubles).toHaveLength(15);
  expect(doubles.every((exercise) => exercise.type === 'strength' && isCompound(exercise))).toBe(true);
  expect(published.exercises.every(({ dose }) => dose.kind !== 'reps' || dose.sets <= 2)).toBe(true);
  expect(generate({}, catalog)).toEqual(generate({}, published));
  expect(generate().catalogVersion).toBe(published.version);
});

it.each([
  [30, 0, [13, 14, 7], [12, 12, 6]],
  [45, 5, [15, 17, 9], [13, 14, 7]],
  [60, 15, [17, 20, 11], [15, 16, 9]],
  [90, 20, [18, 22, 12], [16, 18, 10]],
] as const)('respects paired phase and volume limits for every selection at %i min', (durationMinutes, minutes, normal, light) => {
  for (let mask = 0; mask < 128; mask++) {
    const input: WorkoutRequest = {
      ...request, durationMinutes, seed: mask + 1,
      categories: mask ? categories.slice(0, 7).filter((_, bit) => mask & (1 << bit)) : ['full_body'],
    };
    const usual = generate(input);
    const easier = generate({ ...input, checkIn: { energy: 'low' } });
    const sides = (plan: WorkoutPlan) => plan.items.filter((item) => item.phase !== 'main').map(({ id, ...item }) => item);
    expect(sides(easier)).toEqual(sides(usual));
    expect(sets(easier)).toBeLessThanOrEqual(sets(usual));
    expect(easier.estimatedSeconds).toBeLessThanOrEqual(usual.estimatedSeconds);
    expect(cardio(easier)?.exerciseId).toBe(cardio(usual)?.exerciseId);
    if (durationMinutes !== 90) expect(cardio(easier)?.dose).toEqual(cardio(usual)?.dose);
    for (const [plan, [total, maxSets, maxMain]] of [[usual, normal], [easier, light]] as const) {
      expect(plan.items.length).toBeLessThanOrEqual(total);
      expect(sets(plan)).toBeLessThanOrEqual(maxSets);
      expect(new Set(plan.items.map((item) => item.exerciseId)).size).toBe(plan.items.length);
      const budgets = workoutPhaseBudgets(durationMinutes, plan === easier);
      for (const phase of workoutPhases) {
        const items = plan.items.filter((item) => item.phase === phase);
        expect(items.length).toBeGreaterThan(0);
        expect(items.reduce((sum, item) => sum + item.estimatedSeconds, 0)).toBeLessThanOrEqual(budgets[phase]);
        if (phase === 'main') expect(items.length).toBeLessThanOrEqual(maxMain);
        if (phase === 'cooldown') expect(items.length).toBeLessThanOrEqual(durationMinutes === 90 ? 6 : 4);
      }
      if (durationMinutes !== 90) expect(plan.items[0]?.dose).toEqual({ kind: 'timed', durationSeconds: 180 });
      const expected = durationMinutes === 90 && plan === usual ? 30 : minutes;
      if (!minutes || mask === 64) expect(cardio(plan)).toBeUndefined();
      else if (!mask) expect(cardio(plan)).toMatchObject({
        dose: { kind: 'timed', durationSeconds: expected * 60 }, estimatedSeconds: expected * 60 + 45,
      });
    }
  }
});

it.each([
  [1, 475, 2092, 30, 17],
  [2, 475, 2133, 35, 18],
  [18, 480, 2160, 35, 18],
])('adapts timers within the 90-minute budgets without adding volume for seed %i', (seed, warmup, strength, minutes, count) => {
  const plan = generate({ seed });
  const light = generate({ seed, checkIn: { energy: 'low' } });
  expect(plan.items).toHaveLength(18);
  expect(sets(plan)).toBe(count);
  expect(plan.items[0]?.dose).toEqual({ kind: 'timed', durationSeconds: warmup });
  const lifts = plan.items.filter((item) => item.exerciseProfile?.type === 'strength');
  expect(lifts.reduce((sum, item) => sum + item.estimatedSeconds, 0)).toBe(strength);
  for (const { dose, exerciseId } of lifts) {
    if (dose.kind !== 'reps' || dose.sets < 2) continue;
    expect(dose.restSeconds).toBeLessThanOrEqual(120);
    if (strength < 2160) expect(dose.restSeconds).toBe(120);
    const shared = light.items.find((item) => item.exerciseId === exerciseId);
    if (shared) expect(shared.dose).toEqual(dose);
  }
  expect(cardio(plan)?.dose).toEqual({ kind: 'timed', durationSeconds: minutes * 60 });
  expect(cardio(light)?.dose).toEqual({ kind: 'timed', durationSeconds: 1200 });
});

it('retains the shorter timer for a short strength block and skips unavailable machines', () => {
  expect(cardio(generate({ categories: ['legs'] }))?.dose).toEqual({ kind: 'timed', durationSeconds: 900 });
  const excludedIds = published.exercises.filter((x) => x.type === 'cardio').map((x) => x.id);
  const result = generateWorkout({ ...request, excludedIds }, published);
  expect(result.ok && result.plan.items.every((x) => x.exerciseProfile?.type !== 'cardio')).toBe(true);
});

it('keeps both cardio timers and rest on replacement and respects exclusions, including favorite stretches', () => {
  const plan = generate();
  const warmup = plan.items[0]!;
  const [machine] = replacementOptions(plan, warmup.id, published, request);
  expect(machine?.plan.items[0]?.dose).toEqual(warmup.dose);
  const lift = plan.items.find((x) => x.dose.kind === 'reps' && x.dose.sets > 1)!;
  const [swap] = replacementOptions(plan, lift.id, published, request);
  expect(swap?.plan.items.find((x) => x.id === lift.id)?.dose).toMatchObject({ sets: 2, restSeconds: 120 });
  const item = cardio(plan)!;
  const [option] = replacementOptions(plan, item.id, published, request);
  expect(option?.plan.estimatedSeconds).toBe(plan.estimatedSeconds);
  expect(option?.plan.items.find((x) => x.id === item.id)?.dose).toEqual(item.dose);
  const excludedIds = [item.exerciseId, option!.exercise.id, 'cross-body-shoulder-stretch'];
  const filtered = generate({ excludedIds, favoriteIds: excludedIds });
  expect(cardio(filtered)).toBeUndefined();
  expect(filtered.items.some((x) => excludedIds.includes(x.exerciseId))).toBe(false);
  expect(replacementOptions(plan, item.id, published, { excludedIds, favoriteIds: [] })).toEqual([]);
});

it('places cardio before mobility and uses released stretches for the mixed cooldown', () => {
  const plan = generate({ categories: ['back', 'legs', 'mobility'] });
  const main = plan.items.filter((x) => x.phase === 'main');
  const index = main.indexOf(cardio(plan)!);
  expect(index).toBeGreaterThan(0);
  expect(index).toBeLessThan(main.length - 1);
  expect(main.slice(0, index).every((x) => x.exerciseProfile?.type === 'strength')).toBe(true);
  expect(plan.items.filter((x) => x.phase === 'cooldown' && x.exerciseProfile?.type === 'stretching').length)
    .toBeGreaterThan(1);
});

it('still offers the ordinary plan when exclusions force more goals than lighter slots', () => {
  const keep = ['lat-pulldown', 'hammer-curl', 'wall-push-up', 'seated-leg-curl', 'glute-bridge', 'dead-bug'];
  const input = {
    ...request, durationMinutes: 30 as const, categories: categories.slice(0, 7),
    excludedIds: published.exercises.filter((x) => x.type === 'strength' && !keep.includes(x.id)).map((x) => x.id),
  };
  expect(generate(input).items.filter((x) => x.phase === 'main')).toHaveLength(7);
  expect(generateWorkout({ ...input, checkIn: { energy: 'low' } }, published)).toMatchObject({ ok: false, reason: 'time_budget' });
});
