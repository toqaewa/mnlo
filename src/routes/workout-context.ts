import { createContext, useContext, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';
import type { SavedWorkoutsStore } from '../data/saved-workouts';
import type { WorkoutPlayer } from '../data/workout-player';
import type { StoredPreference } from '../domain/exercise';
import type { WorkoutPlan, WorkoutRequest } from '../domain/workout';

export type WorkoutPreview = {
  plan: WorkoutPlan;
  request?: Pick<WorkoutRequest, 'categories' | 'durationMinutes' | 'seed' | 'checkIn' | 'familiarIds'>;
  sourceWorkoutId?: string | null;
  returnTo?: { kind: 'program' | 'history'; id: string };
  saveId: string;
};

export const WorkoutContext = createContext<{
  preview: WorkoutPreview | null;
  setPreview: Dispatch<SetStateAction<WorkoutPreview | null>>;
  programs: SavedWorkoutsStore;
  player: WorkoutPlayer;
} | null>(null);

export function useWorkoutContext() {
  const context = useContext(WorkoutContext);
  if (!context) throw new Error('WorkoutContext is missing');
  return context;
}

export function useSavedPrograms() {
  const { programs } = useWorkoutContext();
  return useSyncExternalStore(programs.subscribe, programs.getSnapshot, programs.getSnapshot);
}

export function useWorkoutSession() {
  const { player } = useWorkoutContext();
  return useSyncExternalStore(player.subscribe, player.getSnapshot, player.getSnapshot);
}

export function workoutPreferences(values: ReadonlyMap<string, StoredPreference>) {
  const favoriteIds: string[] = [];
  const excludedIds: string[] = [];
  for (const [id, preference] of values) {
    (preference === 'favorite' ? favoriteIds : excludedIds).push(id);
  }
  return { favoriteIds, excludedIds };
}

export function newWorkoutSeed(previous?: number) {
  const value = crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
  return value === previous ? (value + 1) >>> 0 : value;
}
