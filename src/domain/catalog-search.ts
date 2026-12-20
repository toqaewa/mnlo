import {
  equipmentLabels,
  exerciseTypeLabels,
  muscleLabels,
  type Equipment,
  type Exercise,
  type ExercisePreference,
  type Muscle,
  type StoredPreference,
} from './exercise';

export type CatalogFilters = {
  query: string;
  muscle: Muscle | null;
  equipment: Equipment | null;
  preference: ExercisePreference | null;
};

export const emptyCatalogFilters: CatalogFilters = {
  query: '',
  muscle: null,
  equipment: null,
  preference: null,
};

function normalize(text: string) {
  return text.toLocaleLowerCase('ru').replaceAll('ё', 'е');
}

export function filterExercises(
  exercises: Exercise[],
  filters: CatalogFilters,
  preferences: ReadonlyMap<string, StoredPreference>,
) {
  const terms = normalize(filters.query).trim().split(/\s+/).filter(Boolean);
  return exercises.filter((exercise) => {
    const muscles = [...exercise.primaryMuscles, ...exercise.secondaryMuscles];
    if (filters.muscle && !muscles.includes(filters.muscle)) return false;
    if (filters.equipment && !exercise.equipment.includes(filters.equipment)) return false;
    if (filters.preference && filters.preference !== (preferences.get(exercise.id) ?? 'neutral')) return false;
    if (!terms.length) return true;

    const searchText = normalize([
      exercise.name, exercise.description, exercise.slug, exerciseTypeLabels[exercise.type],
      ...muscles.map((muscle) => muscleLabels[muscle]),
      ...exercise.equipment.map((item) => equipmentLabels[item]),
    ].join(' '));
    return terms.every((term) => searchText.includes(term));
  });
}
