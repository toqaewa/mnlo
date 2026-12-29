import type { Exercise } from '../exercise';
import type { WorkoutItem, WorkoutPhase } from '../workout';

export type PlannedExercise = Omit<WorkoutItem, 'id'>;

export function planExercise(exercise: Exercise, phase: WorkoutPhase, sets?: number): PlannedExercise {
  const { dose, transitionSeconds } = exercise;
  const item = {
    exerciseId: exercise.id,
    nameSnapshot: exercise.name,
    phase,
    exerciseProfile: {
      type: exercise.type, movementPattern: exercise.movementPattern, primaryMuscles: [...exercise.primaryMuscles],
      unilateral: exercise.unilateral,
    },
  };
  if (dose.kind === 'timed') {
    return { ...item, dose: { ...dose }, estimatedSeconds: dose.durationSeconds + transitionSeconds };
  }

  const count = sets ?? dose.sets;
  // The catalog's time per set already covers both sides for unilateral movements.
  const estimatedSeconds = count * dose.estimatedSetSeconds + (count - 1) * dose.restSeconds + transitionSeconds;
  return { ...item, dose: { kind: 'reps', sets: count, reps: dose.reps, restSeconds: dose.restSeconds }, estimatedSeconds };
}

export function keepTimers(exercise: Exercise, item: WorkoutItem, minutes: number): Exercise {
  if (exercise.type === 'cardio' && item.dose.kind === 'timed') return { ...exercise, dose: item.dose };
  if (minutes === 90 && item.dose.kind === 'reps' && exercise.dose.kind === 'reps' && exercise.dose.sets > 1 &&
    (item.exerciseId === exercise.id || item.dose.sets > 1)) {
    return { ...exercise, dose: { ...exercise.dose, restSeconds: item.dose.restSeconds } };
  }
  return exercise;
}
