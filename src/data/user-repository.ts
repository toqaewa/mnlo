import type { SupabaseClient } from '@supabase/supabase-js';
import * as v from 'valibot';
import type { ExercisePreference } from '../domain/exercise';
import { savedWorkoutSchema, type SavedWorkout } from '../domain/saved-workout';
import { planSchema } from '../domain/workout';
import type { Database } from './database';

const storedPreference = v.picklist(['favorite', 'excluded']);
const savedWorkoutFields = 'id, name, plan, revision, created_at, updated_at';

export function createUserRepository(client: SupabaseClient<Database>, userId: string) {
  async function findSavedWorkout(id: string, signal: AbortSignal) {
    const { data, error } = await client.from('saved_workouts').select(savedWorkoutFields)
      .eq('user_id', userId).eq('id', id).abortSignal(signal).maybeSingle();
    if (error) throw error;
    return data ? v.parse(savedWorkoutSchema, data) : null;
  }

  return {
    getSavedWorkout: findSavedWorkout,
    async listPreferences(signal: AbortSignal) {
      const { data, error } = await client
        .from('exercise_preferences')
        .select('exercise_id, preference')
        .eq('user_id', userId)
        .abortSignal(signal);
      if (error) throw error;

      return data.map(({ exercise_id, preference }) => ({
        exerciseId: exercise_id,
        preference: v.parse(storedPreference, preference),
      }));
    },

    async setPreference(exerciseId: string, preference: ExercisePreference, signal: AbortSignal) {
      const table = client.from('exercise_preferences');
      const { error } = await (preference === 'neutral'
        ? table.delete().eq('user_id', userId).eq('exercise_id', exerciseId)
        : table.upsert({ user_id: userId, exercise_id: exerciseId, preference }, {
            onConflict: 'user_id,exercise_id',
          })).abortSignal(signal);
      if (error) throw error;
    },

    async listSavedWorkouts(signal: AbortSignal) {
      const workouts: SavedWorkout[] = [];
      const pageSize = 200;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await client.from('saved_workouts').select(savedWorkoutFields)
          .eq('user_id', userId).order('updated_at', { ascending: false }).order('id')
          .range(offset, offset + pageSize - 1).abortSignal(signal);
        if (error) throw error;
        workouts.push(...v.parse(v.array(savedWorkoutSchema), data));
        if (data.length < pageSize) return workouts;
      }
    },

    async createSavedWorkout(workout: SavedWorkout, signal: AbortSignal) {
      const { id, name, plan, created_at } = workout;
      const { data, error } = await client.from('saved_workouts')
        .insert({ id, name, plan, created_at, user_id: userId })
        .select(savedWorkoutFields).abortSignal(signal).single();
      if (!error) return v.parse(savedWorkoutSchema, data);
      if (signal.aborted) throw error;

      // An earlier attempt may have committed even if the response was lost.
      const existing = await client.from('saved_workouts')
        .select(savedWorkoutFields)
        .eq('user_id', userId).eq('id', id).abortSignal(signal).maybeSingle();
      if (existing.error || !existing.data) throw error;
      const saved = v.parse(savedWorkoutSchema, existing.data);
      if (saved.name !== name || JSON.stringify(saved.plan) !== JSON.stringify(v.parse(planSchema, plan))) throw error;
      return saved;
    },

    async updateSavedWorkout(workout: SavedWorkout, signal: AbortSignal) {
      const { id, name, plan, revision } = workout;
      const { data, error } = await client.from('saved_workouts')
        .update({ name, plan }).eq('user_id', userId).eq('id', id).eq('revision', revision)
        .select(savedWorkoutFields).abortSignal(signal).maybeSingle();
      if (!error && data) return { ok: true as const, workout: v.parse(savedWorkoutSchema, data) };
      if (signal.aborted) throw error;

      const remote = await findSavedWorkout(id, signal);
      if (remote?.name === name && JSON.stringify(remote.plan) === JSON.stringify(v.parse(planSchema, plan))) {
        return { ok: true as const, workout: remote };
      }
      if (error && remote?.revision === revision) throw error;
      return { ok: false as const, remote };
    },

    async deleteSavedWorkout(workout: SavedWorkout, signal: AbortSignal) {
      const { id, revision } = workout;
      const { data, error } = await client.from('saved_workouts').delete()
        .eq('user_id', userId).eq('id', id).eq('revision', revision)
        .select('id').abortSignal(signal).maybeSingle();
      if (!error && data) return { ok: true as const };
      if (signal.aborted) throw error;

      const remote = await findSavedWorkout(id, signal);
      if (!remote) return { ok: true as const };
      if (error && remote.revision === revision) throw error;
      return { ok: false as const, remote };
    },
  };
}
