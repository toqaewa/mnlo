import { isApproved, type ExerciseCatalog } from '../catalog';
import type { Exercise } from '../exercise';
import type { WorkoutPlan } from '../workout';
import { keepTimers, planExercise } from './workout-item';

function relatedPattern(a: string, b: Exercise['movementPattern']) {
  return a === b || ([a, b].includes('vertical_pull') && [a, b].includes('horizontal_pull'));
}

export function replacementOptions(
  plan: WorkoutPlan,
  itemId: string,
  catalog: ExerciseCatalog,
  preferences: { excludedIds: string[]; favoriteIds: string[] },
  active?: { remainingSets?: number; elapsedSeconds: number },
) {
  const item = plan.items.find((entry) => entry.id === itemId);
  const original = catalog.exercises.find((exercise) => exercise.id === item?.exerciseId && isApproved(exercise));
  const profile = original ?? item?.exerciseProfile;
  if (!item || !profile) return [];

  const excluded = new Set(preferences.excludedIds);
  const favorites = new Set(preferences.favoriteIds);
  const used = new Set(plan.items.map((entry) => entry.exerciseId));
  const otherSeconds = plan.items.reduce((sum, entry) => entry.id === itemId ? sum : sum + entry.estimatedSeconds, 0);
  const availableSeconds = plan.requestedMinutes * 60 - otherSeconds - (active?.elapsedSeconds ?? 0);

  const options = catalog.exercises.flatMap((exercise) => {
    if (!isApproved(exercise) || used.has(exercise.id) || excluded.has(exercise.id) ||
      !exercise.phases.includes(item.phase) || exercise.type !== profile.type ||
      exercise.dose.kind !== item.dose.kind || !relatedPattern(profile.movementPattern, exercise.movementPattern)) return [];
    if (active?.remainingSets !== undefined &&
      (exercise.dose.kind !== 'reps' || exercise.dose.sets < active.remainingSets)) return [];

    const shared = exercise.primaryMuscles.filter((muscle) => profile.primaryMuscles.includes(muscle)).length;
    if (!shared) return [];

    const candidate = keepTimers(exercise, item, plan.requestedMinutes);
    let replacement = planExercise(candidate, item.phase, active?.remainingSets);
    let shortened = false;
    if (active?.remainingSets === undefined && candidate.dose.kind === 'reps' && replacement.estimatedSeconds > availableSeconds) {
      const { estimatedSetSeconds, restSeconds, sets } = candidate.dose;
      const fittingSets = Math.floor((availableSeconds + restSeconds - exercise.transitionSeconds) /
        (estimatedSetSeconds + restSeconds));
      if (fittingSets >= 1 && fittingSets < sets) {
        replacement = planExercise(candidate, item.phase, fittingSets);
        shortened = true;
      }
    }

    const estimatedSeconds = otherSeconds + replacement.estimatedSeconds;
    return [{
      exercise,
      shortened,
      overBudgetSeconds: Math.max(0, -availableSeconds + replacement.estimatedSeconds),
      shared,
      exactPattern: exercise.movementPattern === profile.movementPattern,
      listed: original?.alternativeIds.includes(exercise.id) ?? false,
      favorite: favorites.has(exercise.id),
      plan: {
        ...plan,
        estimatedSeconds,
        items: plan.items.map((entry) => entry.id === itemId ? { ...replacement, id: entry.id } : entry),
      },
    }];
  });

  return options.sort((a, b) => a.overBudgetSeconds - b.overBudgetSeconds ||
    Number(b.exactPattern) - Number(a.exactPattern) ||
    Number(b.listed) - Number(a.listed) ||
    b.shared - a.shared || Number(b.favorite) - Number(a.favorite) ||
    (a.exercise.id < b.exercise.id ? -1 : Number(a.exercise.id !== b.exercise.id)));
}
