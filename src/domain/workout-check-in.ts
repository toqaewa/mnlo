import * as v from 'valibot';

export const workoutCheckInSchema = v.strictObject({
  wellbeing: v.optional(v.picklist(['usual', 'easier', 'unwell'])),
  energy: v.optional(v.picklist(['low', 'usual', 'high'])),
  mood: v.optional(v.picklist(['calm', 'neutral', 'variety'])),
});

export type WorkoutCheckIn = v.InferOutput<typeof workoutCheckInSchema>;

export const postponeWorkoutMessage = 'Отложи тренировку на сегодня.';

export function workoutMode(checkIn?: WorkoutCheckIn) {
  if (checkIn?.wellbeing === 'unwell') return 'postpone';
  if (checkIn?.wellbeing === 'easier' || checkIn?.energy === 'low') return 'lighter';
  return 'usual';
}
