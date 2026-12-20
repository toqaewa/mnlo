import { isApproved, type ExerciseCatalog } from '../catalog';
import { replacementOptions } from '../workout-engine/replace-exercise';
import { planExercise } from '../workout-engine/workout-item';
import { elapsedWorkoutTime, type SessionStep, type WorkoutSession } from './session';

export function playerReplacementOptions(
  session: WorkoutSession,
  current: SessionStep,
  catalog: ExerciseCatalog,
  preferences: Parameters<typeof replacementOptions>[3],
  now: number,
) {
  const available = new Map(catalog.exercises.filter(isApproved).map((exercise) => [exercise.id, exercise]));
  const items = session.progress.steps.filter((step) => step.status === 'pending').map((step) => {
    const { item } = step;
    const exercise = available.get(item.exerciseId);
    if (item.dose.kind !== 'reps' || step.completedSets === 0 || exercise?.dose.kind !== 'reps') return item;
    return {
      ...planExercise(exercise, item.phase, item.dose.sets - step.completedSets),
      id: item.id,
    };
  });

  return replacementOptions(
    { ...session.plan, items },
    current.item.id,
    catalog,
    {
      ...preferences,
      excludedIds: [...preferences.excludedIds, ...session.progress.steps.map(({ item }) => item.exerciseId)],
    },
    {
      remainingSets: current.item.dose.kind === 'reps' && current.completedSets > 0
        ? current.item.dose.sets - current.completedSets
        : undefined,
      elapsedSeconds: Math.floor(elapsedWorkoutTime(session, now) / 1000),
    },
  );
}
