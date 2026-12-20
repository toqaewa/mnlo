begin;
create table public.exercise_preferences (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 exercise_id text not null check (length(exercise_id)>0),
 preference text not null check (preference in ('favorite','excluded')),
 updated_at timestamptz not null default now(),
 primary key(user_id,exercise_id)
);
create table public.saved_workouts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (length(trim(name))>0),
 plan jsonb not null check (jsonb_typeof(plan)='object'),
 revision integer not null default 0 check (revision>=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.workout_sessions (
 id uuid primary key,
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 -- Historical source identifier only; deliberately no cross-user FK.
 source_workout_id uuid,
 status text not null default 'active' check(status in ('active','paused','completed','cancelled')),
 plan jsonb not null check(jsonb_typeof(plan)='object'),
 progress jsonb not null default '{}'::jsonb check(jsonb_typeof(progress)='object'),
 revision integer not null default 0 check(revision>=0),
 started_at timestamptz not null default now(),
 finished_at timestamptz,
 updated_at timestamptz not null default now(),
 check ((status in ('completed','cancelled')) = (finished_at is not null)),
 check (finished_at is null or finished_at>=started_at)
);
create index saved_workouts_user_idx on public.saved_workouts(user_id);
create index workout_sessions_user_date_idx on public.workout_sessions(user_id,started_at desc);
create unique index workout_sessions_one_active on public.workout_sessions(user_id) where status in ('active','paused');
create function public.mnlo_touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end; $$;
create function public.mnlo_revision() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); new.revision=old.revision+1; return new; end; $$;
create trigger preferences_touch before update on public.exercise_preferences for each row execute function public.mnlo_touch();
create trigger saved_revision before update on public.saved_workouts for each row execute function public.mnlo_revision();
create trigger sessions_revision before update on public.workout_sessions for each row execute function public.mnlo_revision();
alter table public.exercise_preferences enable row level security;
alter table public.saved_workouts enable row level security;
alter table public.workout_sessions enable row level security;
revoke all on public.exercise_preferences,public.saved_workouts,public.workout_sessions from public,anon,authenticated;
grant usage on schema public to authenticated;
grant select,insert,update,delete on public.exercise_preferences,public.saved_workouts to authenticated;
grant select,insert,update on public.workout_sessions to authenticated;
create policy preferences_own on public.exercise_preferences for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy saved_own on public.saved_workouts for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create policy sessions_read on public.workout_sessions for select to authenticated using ((select auth.uid())=user_id);
create policy sessions_insert on public.workout_sessions for insert to authenticated with check ((select auth.uid())=user_id and status='active');
create policy sessions_update on public.workout_sessions for update to authenticated using ((select auth.uid())=user_id and status in ('active','paused')) with check ((select auth.uid())=user_id);
commit;
