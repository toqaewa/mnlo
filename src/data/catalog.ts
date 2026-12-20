import { isApproved } from '../domain/catalog';

export const exerciseCatalog = __MNLO_CATALOG__;
export const approvedExercises = new Map(
  exerciseCatalog.exercises.filter(isApproved).map((exercise) => [exercise.id, exercise]),
);
