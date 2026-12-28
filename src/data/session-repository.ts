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
const uuid = v.pipe(v.string(), v.uuid());
const nonnegative = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
const timestamp = v.pipe(v.string(), v.isoTimestamp(), v.check((value) => Number.isFinite(Date.parse(value))));
const summarySchema = v.object({
  id: uuid,
  status: v.picklist(['completed', 'cancelled']),
  started_at: timestamp,
  finished_at: timestamp,
  title: v.pipe(v.string(), v.nonEmpty()),
  elapsed: nonnegative,
  early: v.boolean(),
});
const overviewSchema = v.object({
  total: nonnegative,
  latestId: v.nullable(uuid),
  familiarIds: v.array(v.pipe(v.string(), v.nonEmpty())),
});
export type HistoryOverview = v.InferOutput<typeof overviewSchema>;
export type HistoryCursor = { finishedAt: string; id: string };
export type HistoryItem = Pick<WorkoutSession, 'id' | 'status' | 'startedAtMs' | 'finishedAtMs'> & {
  plan: Pick<WorkoutSession['plan'], 'title'>;
  progress: Pick<WorkoutSession['progress'], 'earlyFinish' | 'elapsedMs'>;
};
export type HistoryPage = { items: HistoryItem[]; next: HistoryCursor | null };
export const historyPageSize = 20;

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
    async syncRows(watched: string[], signal: AbortSignal) {
      const query = table().select(fields).eq('user_id', userId);
      if (watched.length) {
        const ids = v.parse(v.array(uuid), watched);
        query.or(`status.in.(active,paused),id.in.(${ids.join(',')})`);
      } else {
        query.in('status', ['active', 'paused']);
      }
      const { data, error } = await query.abortSignal(signal);
      if (error) throw error;
      return data.map(readSession);
    },
    async overview(knownCount: number, signal: AbortSignal) {
      const { data, error } = await client.rpc('mnlo_history_overview', {
        owner_id: userId, known_count: knownCount,
      }).abortSignal(signal);
      if (error) throw error;
      return v.parse(v.nullable(overviewSchema), data);
    },
    async history(cursor: HistoryCursor | null, signal: AbortSignal): Promise<HistoryPage> {
      const query = table()
        .select('id,status,started_at,finished_at,title:plan->>title,elapsed:progress->elapsedMs,early:progress->earlyFinish')
        .eq('user_id', userId).in('status', ['completed', 'cancelled'])
        .order('finished_at', { ascending: false }).order('id', { ascending: false });
      if (cursor) {
        const time = v.parse(timestamp, cursor.finishedAt);
        const id = v.parse(uuid, cursor.id);
        query.or(`finished_at.lt.${time},and(finished_at.eq.${time},id.lt.${id})`);
      }
      const { data, error } = await query.limit(historyPageSize + 1).abortSignal(signal);
      if (error) throw error;
      const rows = v.parse(v.array(summarySchema), data);
      const last = rows[historyPageSize - 1];
      return {
        items: rows.slice(0, historyPageSize).map((row) => ({
          id: row.id, status: row.status, plan: { title: row.title },
          progress: { elapsedMs: row.elapsed, earlyFinish: row.early },
          startedAtMs: Date.parse(row.started_at), finishedAtMs: Date.parse(row.finished_at),
        })),
        next: last && rows.length > historyPageSize ? { finishedAt: last.finished_at, id: last.id } : null,
      };
    },
    async detail(id: string, signal: AbortSignal) {
      if (!v.is(uuid, id)) return null;
      const row = await find(id, signal);
      return row?.session.finishedAtMs != null ? row.session : null;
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
