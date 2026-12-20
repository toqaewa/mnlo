import type { SupabaseClient } from '@supabase/supabase-js';
import * as v from 'valibot';
import { workoutSessionSchema, type WorkoutSession } from '../domain/player/session';
import type { Database } from './database';

export const remoteSessionSchema = v.object({
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  session: workoutSessionSchema,
});

export type RemoteSession = v.InferOutput<typeof remoteSessionSchema>;
type SessionRow = Database['public']['Tables']['workout_sessions']['Row'];
type SessionColumns = Omit<SessionRow, 'user_id' | 'updated_at'>;
const fields = 'id, source_workout_id, status, plan, progress, revision, started_at, finished_at';

function readSession(row: SessionColumns) {
  return v.parse(remoteSessionSchema, {
    revision: row.revision,
    session: {
      version: row.revision,
      id: row.id,
      sourceWorkoutId: row.source_workout_id,
      status: row.status,
      plan: row.plan,
      progress: row.progress,
      startedAtMs: Date.parse(row.started_at),
      finishedAtMs: row.finished_at === null ? null : Date.parse(row.finished_at),
    },
  });
}

export function sameSession(a: WorkoutSession, b: WorkoutSession) {
  const { version: _a, ...first } = v.parse(workoutSessionSchema, a);
  const { version: _b, ...second } = v.parse(workoutSessionSchema, b);
  return JSON.stringify(first) === JSON.stringify(second);
}

export function createSessionRepository(client: SupabaseClient<Database>, userId: string) {
  const table = () => client.from('workout_sessions');

  async function find(id: string, signal: AbortSignal) {
    const { data, error } = await table().select(fields)
      .eq('user_id', userId).eq('id', id).abortSignal(signal).maybeSingle();
    if (error) throw error;
    return data ? readSession(data) : null;
  }

  return {
    async list(signal: AbortSignal) {
      const sessions: RemoteSession[] = [];
      const pageSize = 200;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await table().select(fields).eq('user_id', userId)
          .order('started_at', { ascending: false }).order('id')
          .range(offset, offset + pageSize - 1).abortSignal(signal);
        if (error) throw error;
        sessions.push(...data.map(readSession));
        if (data.length < pageSize) return sessions;
      }
    },
    async insert(initial: WorkoutSession, signal: AbortSignal) {
      const { data, error } = await table().insert({
        id: initial.id,
        user_id: userId,
        source_workout_id: initial.sourceWorkoutId,
        status: 'active',
        started_at: new Date(initial.startedAtMs).toISOString(),
        plan: initial.plan,
        progress: initial.progress,
      }).select(fields).abortSignal(signal).single();
      if (!error) return { kind: 'row' as const, row: readSession(data) };
      if (signal.aborted) throw error;

      const existing = await find(initial.id, signal);
      if (existing) return { kind: 'row' as const, row: existing };
      if (error.code === '23505') {
        const active = await table().select(fields).eq('user_id', userId)
          .in('status', ['active', 'paused']).abortSignal(signal).maybeSingle();
        if (!active.error && active.data) return { kind: 'other-active' as const, row: readSession(active.data) };
      }
      throw error;
    },
    async update(snapshot: WorkoutSession, revision: number, signal: AbortSignal) {
      const { data, error } = await table().update({
        status: snapshot.status,
        progress: snapshot.progress,
        finished_at: snapshot.finishedAtMs === null ? null : new Date(snapshot.finishedAtMs).toISOString(),
      }).eq('user_id', userId).eq('id', snapshot.id).eq('revision', revision)
        .in('status', ['active', 'paused']).select(fields).abortSignal(signal).maybeSingle();
      if (!error && data) return readSession(data);
      if (signal.aborted) throw error;

      const existing = await find(snapshot.id, signal);
      if (existing && (existing.revision !== revision || sameSession(snapshot, existing.session))) return existing;
      throw error ?? new Error('Сессию не удалось синхронизировать.');
    },
  };
}

export type SessionRepository = ReturnType<typeof createSessionRepository>;
