import type { Exercise, Muscle } from '../exercise';
import { categoryLabels, type Category } from '../workout';

type StrengthCategory = Exclude<Category, 'mobility' | 'full_body'>;
type Pattern = Exercise['movementPattern'];

const targetMuscles: Record<StrengthCategory, Muscle[]> = {
  back: ['lats', 'upper_back', 'spinal_erectors'],
  arms: ['biceps', 'triceps', 'forearms'],
  chest_shoulders: ['chest', 'shoulders'],
  legs: ['quads', 'hamstrings', 'calves', 'tibialis_anterior'],
  glutes: ['glutes'],
  core: ['abdominals'],
};

const compoundPatterns = new Set<Pattern>([
  'vertical_pull', 'horizontal_pull', 'horizontal_push', 'vertical_push',
  'squat', 'hip_extension', 'hip_hinge', 'step_up', 'lunge',
]);

export const isCompound = (exercise: Exercise) => compoundPatterns.has(exercise.movementPattern);

export function isMobility(exercise: Exercise) {
  return ['mobility', 'stretching', 'balance'].includes(exercise.type);
}

type Target = {
  label: string;
  primary: (exercise: Exercise) => boolean;
  secondary?: (exercise: Exercise) => boolean;
};

function matchesMuscles(exercise: Exercise, category: StrengthCategory, secondary = false) {
  const muscles = secondary ? exercise.secondaryMuscles : exercise.primaryMuscles;
  return exercise.type === 'strength' && muscles.some((muscle) => targetMuscles[category].includes(muscle));
}

const fullBodyTargets: Target[] = [
  { label: 'тяга', primary: (e) => e.type === 'strength' && ['vertical_pull', 'horizontal_pull'].includes(e.movementPattern) },
  { label: 'жим', primary: (e) => e.type === 'strength' && e.movementPattern === 'horizontal_push' },
  { label: 'нижняя часть тела', primary: (e) => matchesMuscles(e, 'legs') || matchesMuscles(e, 'glutes') },
  { label: 'кор', primary: (e) => matchesMuscles(e, 'core') },
];

export function workoutTargets(categories: Category[]): Target[] {
  return categories.flatMap((category): Target[] => {
    if (category === 'full_body') return fullBodyTargets;
    if (category === 'mobility') return [{
      label: categoryLabels.mobility,
      primary: (exercise) => isMobility(exercise) && exercise.categories.includes('mobility'),
    }];
    return [{
      label: categoryLabels[category],
      primary: (exercise) => matchesMuscles(exercise, category),
      secondary: (exercise) => exercise.categories.includes(category) && matchesMuscles(exercise, category, true),
    }];
  });
}

const templates = {
  fullBody: {
    title: 'Тренировка на всё тело',
    preferredPatterns: ['vertical_pull', 'horizontal_pull', 'horizontal_push', 'squat', 'anti_extension'],
  },
  upper: { title: 'Тренировка на верхнюю часть тела', preferredPatterns: ['horizontal_push', 'horizontal_pull', 'vertical_pull'] },
  lower: { title: 'Тренировка на нижнюю часть тела', preferredPatterns: ['squat', 'hip_extension'] },
  backArms: { title: 'Спина и руки', preferredPatterns: ['horizontal_pull', 'vertical_pull', 'elbow_flexion', 'elbow_extension'] },
  legsGlutes: { title: 'Ноги и ягодицы', preferredPatterns: ['squat', 'hip_extension', 'knee_flexion'] },
  core: { title: 'Тренировка на кор', preferredPatterns: ['anti_extension'] },
  mobility: { title: 'Растяжка и мобильность', preferredPatterns: ['spinal_mobility', 'single_leg_balance'] },
  mixed: { title: 'Смешанная тренировка', preferredPatterns: [] },
} satisfies Record<string, { title: string; preferredPatterns: Pattern[] }>;

export function workoutTemplate(categories: Category[]): { title: string; preferredPatterns: Pattern[] } {
  if (categories.includes('full_body')) return templates.fullBody;
  if (categories.length === 1) {
    const category = categories[0];
    if (category === 'core') return templates.core;
    if (category === 'mobility') return templates.mobility;
    if (category === 'legs' || category === 'glutes') return templates.lower;
    if (category === 'back' || category === 'arms') {
      return { ...templates.backArms, title: `Тренировка · ${categoryLabels[category]}` };
    }
  }
  if (categories.every((category) => category === 'back' || category === 'arms')) return templates.backArms;
  if (categories.every((category) => category === 'legs' || category === 'glutes')) return templates.legsGlutes;
  if (categories.every((category) => ['back', 'arms', 'chest_shoulders'].includes(category))) {
    return templates.upper;
  }
  return templates.mixed;
}
