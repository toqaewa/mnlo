import * as v from 'valibot';
import { planSchema } from './workout';

export const savedWorkoutSchema = v.object({
  id: v.pipe(v.string(), v.uuid()),
  name: v.pipe(v.string(), v.trim(), v.nonEmpty()),
  plan: planSchema,
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  created_at: v.pipe(v.string(), v.nonEmpty()),
  updated_at: v.pipe(v.string(), v.nonEmpty()),
});

export type SavedWorkout = v.InferOutput<typeof savedWorkoutSchema>;
