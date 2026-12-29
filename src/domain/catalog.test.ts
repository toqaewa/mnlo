import { describe, expect, it } from 'vitest';
import pilot from '../../catalog/exercises.json';
import { selectCatalog, validateCatalog } from './catalog';
import { emptyCatalogFilters, filterExercises } from './catalog-search';
import type { Exercise, StoredPreference } from './exercise';
import { generateWorkout } from './workout-engine/generate-workout';
import { categories, workoutDurations, workoutPhases, type WorkoutRequest } from './workout';

const catalog = validateCatalog(pilot);
const published = selectCatalog(catalog, false);
const [first, second] = catalog.exercises as [Exercise, Exercise, ...Exercise[]];

function withExercises(...exercises: unknown[]) {
  return { version: 'test', exercises };
}

function approved(exercise: Exercise): Exercise {
  return {
    ...exercise,
    reviewStatus: 'approved',
    imageReviewStatus: 'approved',
    image: `exercises/${exercise.slug}.webp`,
    imageAlt: 'Описание положения',
  };
}

describe('exercise catalog', () => {
  it('publishes the reviewed catalog across categories and phases', () => {
    expect(published.exercises).toHaveLength(63);
    expect(new Set(published.exercises.flatMap((exercise) => exercise.categories)))
      .toEqual(new Set(categories.filter((category) => category !== 'full_body')));
    expect(new Set(published.exercises.flatMap((exercise) => exercise.phases)))
      .toEqual(new Set(workoutPhases));
    expect(published.exercises.every(({ reviewStatus, imageReviewStatus, image }) =>
      reviewStatus === 'approved' && imageReviewStatus === 'approved' && image !== '')).toBe(true);
    expect(selectCatalog(catalog, true)).toEqual(catalog);
  });

  it('keeps unreviewed stretches out of plans even when marked as favorites', () => {
    const stretches = published.exercises.filter(({ type }) => type === 'stretching');
    expect(stretches).toHaveLength(9);
    const id = stretches[0]!.id;
    const source = { ...catalog, exercises: catalog.exercises.map((x) =>
      x.id === id ? { ...x, imageReviewStatus: 'draft' as const } : x) };
    const request: WorkoutRequest = {
      categories: ['mobility'], durationMinutes: 90, seed: 1, favoriteIds: [id], excludedIds: [],
    };
    expect(generateWorkout(request, source)).toEqual(generateWorkout(request, selectCatalog(source, false)));
  });

  it('can generate the default full-body workout with cardio and a press', () => {
    const result = generateWorkout({
      categories: ['full_body'], durationMinutes: 30, seed: 1, favoriteIds: [], excludedIds: [],
    }, published);

    if (!result.ok) throw new Error(result.message);

    expect(result.warnings).toEqual([]);
    expect(new Set(result.plan.items.map(({ phase }) => phase))).toEqual(new Set(workoutPhases));
    expect(result.plan.items).toContainEqual(expect.objectContaining({
      phase: 'warmup',
      exerciseProfile: expect.objectContaining({ type: 'cardio' }),
      dose: { kind: 'timed', durationSeconds: 180 },
    }));
    expect(result.plan.items).toContainEqual(expect.objectContaining({
      phase: 'main',
      exerciseProfile: expect.objectContaining({ movementPattern: 'horizontal_push' }),
    }));
    expect(result.plan.items).toContainEqual(expect.objectContaining({
      exerciseId: 'cat-cow',
      phase: 'cooldown',
      dose: { kind: 'timed', durationSeconds: 60 },
    }));
  });

  it.each(workoutDurations)('lightens the published mixed plan at %i min without changing other phases', (durationMinutes) => {
    const request: WorkoutRequest = {
      categories: ['legs', 'back', 'mobility'], durationMinutes, seed: 1, favoriteIds: [], excludedIds: [],
    };
    const usual = generateWorkout(request, published);
    const lighter = generateWorkout({ ...request, checkIn: { energy: 'low' } }, published);
    if (!usual.ok || !lighter.ok) throw new Error('Expected both plans');
    expect(lighter.warnings).toEqual([]);
    expect(lighter.plan.estimatedSeconds).toBeLessThan(usual.plan.estimatedSeconds);
    const sides = (items: typeof usual.plan.items) =>
      items.filter(({ phase }) => phase !== 'main').map(({ id, ...item }) => item);
    expect(sides(lighter.plan.items)).toEqual(sides(usual.plan.items));
    for (const item of lighter.plan.items) {
      const original = usual.plan.items.find((other) => other.exerciseId === item.exerciseId);
      if (durationMinutes === 90 && item.phase === 'main' && item.exerciseProfile?.type === 'cardio') {
        expect(item.estimatedSeconds).toBeLessThanOrEqual(original!.estimatedSeconds);
      } else expect(original?.dose).toEqual(item.dose);
    }
  });

  it.each([
    { primaryMuscles: ['unknown'] },
    { movementPattern: 'unknown' },
    { slug: 'верхняя-тяга' },
    { phases: [] },
    { instructions: ['Один шаг'] },
    { dose: { kind: 'timed', durationSeconds: 0 } },
    { sources: [{ title: 'Пробный', url: 'javascript:example' }] },
  ])('rejects invalid exercise data: %o', (change) => {
    expect(() => validateCatalog(withExercises({ ...first, ...change }))).toThrow('Ошибка каталога');
  });

  it('rejects duplicate IDs, duplicate slugs, dangling links and self-links', () => {
    expect(() => validateCatalog(withExercises(first, { ...second, id: first.id }))).toThrow('ID');
    expect(() => validateCatalog(withExercises(first, { ...second, slug: first.slug }))).toThrow('slug');
    expect(() => validateCatalog(withExercises({ ...first, alternativeIds: ['missing'] }))).toThrow('альтернативу');
    expect(() => validateCatalog(withExercises({ ...first, alternativeIds: [first.id] }))).toThrow('альтернативу');
  });

  it('allows reciprocal alternatives but publishes links only to approved entries', () => {
    const ready = { ...approved(first), alternativeIds: [second.id] };
    const draft: Exercise = { ...approved(second), reviewStatus: 'draft', alternativeIds: [first.id] };
    expect(selectCatalog(validateCatalog(withExercises(ready, draft)), false).exercises)
      .toEqual([{ ...ready, alternativeIds: [] }]);
    expect(selectCatalog(validateCatalog(withExercises(ready, approved(draft))), false).exercises).toHaveLength(2);
    expect(selectCatalog(validateCatalog(withExercises({ ...ready, alternativeIds: [], imageReviewStatus: 'draft' })), false)
      .exercises).toEqual([]);
  });

  it('requires an approved image to have the expected relative path and alt text', () => {
    expect(() => validateCatalog(withExercises({ ...approved(first), imageAlt: '' }))).toThrow('изображения');
    expect(() => validateCatalog(withExercises({ ...first, image: '/outside.webp' }))).toThrow('изображения');
  });
});

describe('exercise search', () => {
  const values = new Map<string, StoredPreference>([
    ['lat-pulldown', 'favorite'],
    ['seated-row', 'excluded'],
  ]);

  it('normalizes case, ё and whitespace and matches across fields', () => {
    expect(filterExercises(published.exercises, { ...emptyCatalogFilters, query: '  МЕРТВЫЙ  BUG ' }, values)
      .map(({ id }) => id)).toEqual(['dead-bug']);
    expect(filterExercises(published.exercises, { ...emptyCatalogFilters, query: 'гантели сгибание' }, values)
      .map(({ id }) => id)).toEqual(['dumbbell-biceps-curl', 'hammer-curl', 'seated-wrist-curl']);
  });

  it('combines muscle (including secondary), equipment and preference filters', () => {
    const filters = { ...emptyCatalogFilters, query: 'тяга', muscle: 'biceps', equipment: 'machine' } as const;
    expect(filterExercises(published.exercises, { ...filters, preference: 'favorite' }, values)
      .map(({ id }) => id)).toEqual(['lat-pulldown']);
    expect(filterExercises(published.exercises, { ...filters, preference: 'excluded' }, values)
      .map(({ id }) => id)).toEqual(['seated-row']);
    expect(filterExercises(published.exercises, { ...filters, preference: 'neutral' }, values)).toEqual([]);
  });
});
