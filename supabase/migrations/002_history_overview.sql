begin;

create index workout_sessions_history_idx on public.workout_sessions(user_id, finished_at desc, id desc)
where status in ('completed', 'cancelled');

-- Terminal sessions are immutable. Reuse the known exercise set until the count changes.
create function public.mnlo_history_overview(owner_id uuid, known_count bigint)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when total = known_count then null else jsonb_build_object(
    'total', total,
    'latestId', (
      select id from public.workout_sessions
      where user_id = owner_id and status in ('completed', 'cancelled')
      order by finished_at desc, id desc limit 1
    ),
    'familiarIds', array(
      select distinct step #>> '{item,exerciseId}'
      from public.workout_sessions s
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(s.progress->'steps') = 'array' then s.progress->'steps' else '[]'::jsonb end
      ) as step
      where s.user_id = owner_id and s.status in ('completed', 'cancelled')
        and (step->>'status' = 'completed' or
          (jsonb_typeof(step->'completedSets') = 'number' and step->'completedSets' > '0'::jsonb))
        and jsonb_typeof(step #> '{item,exerciseId}') = 'string'
        and step #>> '{item,exerciseId}' <> ''
    )
  ) end
  from (
    select count(*) as total from public.workout_sessions
    where user_id = owner_id and status in ('completed', 'cancelled')
  ) counts;
$$;

revoke all on function public.mnlo_history_overview(uuid, bigint) from public, anon;
grant execute on function public.mnlo_history_overview(uuid, bigint) to authenticated;

commit;
