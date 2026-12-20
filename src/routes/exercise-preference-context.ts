import { createContext, useContext, useSyncExternalStore } from 'react';
import type { PreferenceStore } from '../data/exercise-preferences';

export const ExercisePreferenceContext = createContext<PreferenceStore | null>(null);

export function useExercisePreferences() {
  const store = useContext(ExercisePreferenceContext);
  if (!store) throw new Error('ExercisePreferenceContext is missing');

  return {
    ...useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot),
    change: store.change,
    refresh: store.refresh,
  };
}
