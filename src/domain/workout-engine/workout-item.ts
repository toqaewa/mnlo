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
