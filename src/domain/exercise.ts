import * as v from 'valibot';
import { categories, workoutPhases } from './workout.ts';

export const muscleLabels = {
  lats: 'Широчайшие мышцы спины',
  upper_back: 'Верх спины',
  spinal_erectors: 'Мышцы вдоль позвоночника',
  chest: 'Грудные мышцы',
  shoulders: 'Плечи',
  biceps: 'Бицепсы',
  triceps: 'Трицепсы',
  forearms: 'Предплечья',
  quads: 'Передняя поверхность бедра',
  hamstrings: 'Задняя поверхность бедра',
  adductors: 'Внутренняя поверхность бедра',
  glutes: 'Ягодичные мышцы',
  calves: 'Икры',
  tibialis_anterior: 'Передняя поверхность голени',
  abdominals: 'Мышцы живота',
  hip_flexors: 'Сгибатели бедра',
} as const;

export const equipmentLabels = {
  machine: 'Силовой тренажёр',
  cable: 'Блочный тренажёр',
  dumbbells: 'Гантели',
  dowel: 'Гимнастическая палка',
  bench: 'Скамья',
  mat: 'Коврик',
  treadmill: 'Беговая дорожка',
  elliptical: 'Эллипс',
  stationary_bike: 'Велотренажёр',
  step: 'Ступень',
  chair: 'Стул',
  wall: 'Стена для опоры',
  none: 'Без оборудования',
} as const;

export const exerciseTypeLabels = {
  strength: 'Силовое упражнение',
  cardio: 'Кардио',
  mobility: 'Мобильность',
  stretching: 'Растяжка',
  balance: 'Баланс',
} as const;

export const preferenceLabels = {
  favorite: 'В избранном',
  excluded: 'Исключено',
  neutral: 'Без отметки',
} as const;

export type Muscle = keyof typeof muscleLabels;
export type Equipment = keyof typeof equipmentLabels;
export type ExercisePreference = keyof typeof preferenceLabels;
export type StoredPreference = Exclude<ExercisePreference, 'neutral'>;

const movementPatterns = [
  'vertical_pull', 'horizontal_pull', 'horizontal_push', 'vertical_push', 'face_pull',
  'horizontal_adduction', 'horizontal_abduction', 'shoulder_abduction', 'shoulder_flexion',
  'shoulder_extension', 'shoulder_external_rotation', 'scapular_elevation',
  'elbow_flexion', 'elbow_extension', 'wrist_flexion', 'wrist_extension', 'loaded_carry',
  'squat', 'hip_extension', 'hip_abduction', 'hip_hinge', 'knee_flexion', 'knee_extension',
  'calf_raise', 'ankle_dorsiflexion', 'step_up', 'lunge',
  'anti_extension', 'anti_rotation', 'anti_lateral_flexion', 'trunk_extension', 'trunk_flexion',
  'locomotion', 'spinal_mobility', 'thoracic_rotation', 'lateral_flexion',
  'chest_stretch', 'calf_stretch', 'hamstring_stretch', 'upper_back_stretch', 'shoulder_stretch',
  'triceps_stretch', 'glute_stretch', 'quad_stretch', 'adductor_stretch', 'single_leg_balance', 'tandem_walk',
] as const;

const text = v.pipe(v.string(), v.trim(), v.nonEmpty());
const slug = v.pipe(v.string(), v.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/));
const positiveInteger = v.pipe(v.number(), v.safeInteger(), v.minValue(1));
const nonnegativeInteger = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const reviewStatus = v.picklist(['draft', 'approved']);
const muscles = v.picklist(Object.keys(muscleLabels) as Muscle[]);
const equipment = v.picklist(Object.keys(equipmentLabels) as Equipment[]);
const exerciseTypes = v.picklist(Object.keys(exerciseTypeLabels) as (keyof typeof exerciseTypeLabels)[]);

const dose = v.variant('kind', [
  v.strictObject({
    kind: v.literal('reps'),
    sets: positiveInteger,
    reps: positiveInteger,
    restSeconds: nonnegativeInteger,
    estimatedSetSeconds: positiveInteger,
  }),
  v.strictObject({ kind: v.literal('timed'), durationSeconds: positiveInteger }),
]);

export const exerciseSchema = v.strictObject({
  id: text,
  slug,
  name: text,
  description: text,
  type: exerciseTypes,
  primaryMuscles: v.pipe(v.array(muscles), v.nonEmpty()),
  secondaryMuscles: v.array(muscles),
  categories: v.pipe(v.array(v.picklist(categories.filter((category) => category !== 'full_body'))), v.nonEmpty()),
  equipment: v.pipe(v.array(equipment), v.nonEmpty()),
  movementPattern: v.picklist(movementPatterns),
  phases: v.pipe(v.array(v.picklist(workoutPhases)), v.nonEmpty()),
  instructions: v.pipe(v.array(text), v.minLength(3), v.maxLength(5)),
  commonMistakes: v.pipe(v.array(text), v.minLength(2), v.maxLength(3)),
  breathing: text,
  dose,
  unilateral: v.boolean(),
  transitionSeconds: nonnegativeInteger,
  alternativeIds: v.array(text),
  image: v.string(),
  imageAlt: v.string(),
  sources: v.pipe(v.array(v.strictObject({
    title: text,
    url: v.pipe(v.string(), v.url(), v.startsWith('https://')),
  })), v.nonEmpty()),
  reviewStatus,
  imageReviewStatus: reviewStatus,
});

export type Exercise = v.InferOutput<typeof exerciseSchema>;
