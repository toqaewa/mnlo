import * as v from 'valibot';
import type { WorkoutCheckIn } from './workout-check-in.ts';

export const categories = [
  'back',
  'arms',
  'chest_shoulders',
  'legs',
  'glutes',
  'core',
  'mobility',
  'full_body',
] as const;

export const workoutDurations = [30, 45, 60, 90] as const;

export type Category = (typeof categories)[number];
export const categoryLabels: Record<Category, string> = {
  back: 'Спина',
  arms: 'Руки',
  chest_shoulders: 'Грудь и плечи',
  legs: 'Ноги',
  glutes: 'Ягодицы',
  core: 'Кор',
  mobility: 'Растяжка и мобильность',
  full_body: 'Всё тело',
};
export type WorkoutRequest = {
  categories: Category[];
  durationMinutes: (typeof workoutDurations)[number];
  favoriteIds: string[];
  excludedIds: string[];
  seed: number;
  checkIn?: WorkoutCheckIn;
  familiarIds?: string[];
};

const positiveInteger = v.pipe(v.number(), v.integer(), v.minValue(1));
const nonnegativeInteger = v.pipe(v.number(), v.integer(), v.minValue(0));
const text = v.pipe(v.string(), v.nonEmpty());
const uuid = v.pipe(v.string(), v.uuid());

export const workoutPhases = ['warmup', 'main', 'cooldown'] as const;
export type WorkoutPhase = (typeof workoutPhases)[number];

export const yogaSections = ['setup', 'sun', 'warriors', 'balance', 'stretch', 'moon', 'shavasana'] as const;
export type YogaSection = (typeof yogaSections)[number];

const doseSchema = v.variant('kind', [
  v.object({
    kind: v.literal('reps'),
    sets: positiveInteger,
    reps: positiveInteger,
    restSeconds: nonnegativeInteger,
  }),
  v.object({
    kind: v.literal('timed'),
    durationSeconds: positiveInteger,
  }),
]);

export const workoutItemSchema = v.object({
  id: uuid,
  exerciseId: text,
  nameSnapshot: text,
  phase: v.picklist(workoutPhases),
  dose: doseSchema,
  estimatedSeconds: positiveInteger,
  exerciseProfile: v.optional(v.object({
    type: v.picklist(['strength', 'cardio', 'mobility', 'stretching', 'balance']),
    movementPattern: text,
    primaryMuscles: v.array(text),
    unilateral: v.optional(v.boolean()),
  })),
  yoga: v.optional(v.object({
    section: v.picklist(yogaSections),
    instructions: text,
    transition: v.optional(v.literal(true)),
  })),
});

export const planSchema = v.object({
  schemaVersion: v.literal(1),
  catalogVersion: text,
  id: uuid,
  title: text,
  categories: v.pipe(v.array(v.picklist(categories)), v.nonEmpty()),
  requestedMinutes: positiveInteger,
  estimatedSeconds: positiveInteger,
  items: v.pipe(v.array(workoutItemSchema), v.nonEmpty()),
  yoga: v.optional(v.object({ useBlock: v.boolean() })),
});

export type Dose = v.InferOutput<typeof doseSchema>;
export type WorkoutItem = v.InferOutput<typeof workoutItemSchema>;
export type WorkoutPlan = v.InferOutput<typeof planSchema>;

export type WorkoutResult =
  | { ok: true; plan: WorkoutPlan; warnings: string[] }
  | { ok: false; reason: 'invalid_request' | 'insufficient_catalog' | 'time_budget' | 'postponed'; message: string };

export const sessionStatuses = ['active', 'paused', 'completed', 'cancelled'] as const;
export type SessionStatus = (typeof sessionStatuses)[number];
