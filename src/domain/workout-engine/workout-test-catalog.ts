import type { Exercise } from '../exercise';
import type { ExerciseCatalog } from '../catalog';

export const testRepDose = { kind: 'reps', sets: 2, reps: 8, restSeconds: 60, estimatedSetSeconds: 40 } as const;

export function testExercise(id: string, fields: Partial<Exercise> = {}): Exercise {
  return {
    id,
    slug: id,
    name: `Упражнение ${id}`,
    description: 'Синтетическая запись для теста генератора',
    type: 'strength',
    primaryMuscles: ['lats'],
    secondaryMuscles: ['biceps'],
    categories: ['back'],
    equipment: ['machine'],
    movementPattern: 'vertical_pull',
    phases: ['main'],
    instructions: ['Шаг 1', 'Шаг 2', 'Шаг 3'],
    commonMistakes: ['Вариант 1', 'Вариант 2'],
    breathing: 'Условное описание',
    dose: testRepDose,
    unilateral: false,
    transitionSeconds: 20,
    alternativeIds: [],
    image: `exercises/${id}.webp`,
    imageAlt: 'Синтетическая запись',
    sources: [{ title: 'Тестовый источник', url: 'https://example.com' }],
    reviewStatus: 'approved',
    imageReviewStatus: 'approved',
    ...fields,
  };
}

export const testCatalog: ExerciseCatalog = {
  version: 'test-1',
  exercises: [
    testExercise('warm-cardio', {
      type: 'cardio', categories: ['legs'], primaryMuscles: ['quads'], secondaryMuscles: [],
      movementPattern: 'locomotion', phases: ['warmup'], dose: { kind: 'timed', durationSeconds: 140 },
    }),
    testExercise('warm-prep', {
      type: 'mobility', categories: ['mobility'], primaryMuscles: ['spinal_erectors'], secondaryMuscles: [],
      movementPattern: 'spinal_mobility', phases: ['warmup'], dose: { kind: 'timed', durationSeconds: 45 },
    }),
    testExercise('cool-stretch', {
      type: 'stretching', categories: ['mobility'], primaryMuscles: ['chest'], secondaryMuscles: [],
      movementPattern: 'chest_stretch', phases: ['cooldown'], dose: { kind: 'timed', durationSeconds: 70 },
    }),
    testExercise('pull-a', { alternativeIds: ['pull-b'] }),
    testExercise('pull-b'),
    testExercise('row', { movementPattern: 'horizontal_pull', primaryMuscles: ['upper_back'] }),
    testExercise('push', {
      movementPattern: 'horizontal_push', primaryMuscles: ['chest'], secondaryMuscles: ['shoulders', 'triceps'],
      categories: ['chest_shoulders', 'arms'],
    }),
    testExercise('arms', { movementPattern: 'elbow_flexion', primaryMuscles: ['biceps'], secondaryMuscles: [], categories: ['arms'] }),
    testExercise('squat', {
      movementPattern: 'squat', primaryMuscles: ['quads', 'glutes'], secondaryMuscles: ['hamstrings'],
      categories: ['legs', 'glutes'],
    }),
    testExercise('glutes', {
      movementPattern: 'hip_extension', primaryMuscles: ['glutes'], secondaryMuscles: ['hamstrings'],
      categories: ['glutes'],
    }),
    testExercise('core', {
      movementPattern: 'anti_extension', primaryMuscles: ['abdominals'], secondaryMuscles: [],
      categories: ['core'], unilateral: true,
      dose: { kind: 'reps', sets: 3, reps: 5, restSeconds: 90, estimatedSetSeconds: 50 },
    }),
    testExercise('mobility', {
      type: 'mobility', movementPattern: 'spinal_mobility', primaryMuscles: ['spinal_erectors'], secondaryMuscles: [],
      categories: ['mobility'], dose: { kind: 'timed', durationSeconds: 80 },
    }),
    testExercise('balance', {
      type: 'balance', movementPattern: 'single_leg_balance', primaryMuscles: ['glutes'], secondaryMuscles: [],
      categories: ['mobility'], dose: { kind: 'timed', durationSeconds: 45 },
    }),
    testExercise('text-draft', { reviewStatus: 'draft' }),
    testExercise('image-draft', { imageReviewStatus: 'draft' }),
  ],
};
