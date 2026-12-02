-- Streaks and leaderboard periods in each person's own time zone (V2).
--
-- Before this, study days were UTC dates (`completed_at::date`), so a talk
-- studied on a US evening counted as the next day: streaks could break or
-- jump, and "this week" started Sunday evening. Now:
--
--   * the app saves each signed-in user's IANA time zone (e.g.
--     'America/Denver') with set_my_timezone() on every launch;
--   * a study day is the calendar date in that person's time zone, and
--     "today" for a current streak is that person's today;
--   * on the friends leaderboard, each friend's streak uses THEIR zone,
--     and the This week / This month windows use the VIEWER's zone.
--
-- Anyone who hasn't opened an updated app yet falls back to UTC, which is
-- exactly the old behavior.
--
-- Replaces get_study_streaks() from schema.sql and get_friends_leaderboard()
-- from social.sql (same names, arguments and columns, so the app and the
-- existing grants keep working). Safe to re-run.
--
-- Paste in three parts, at the "PART" lines, so a paste problem is easy
-- to find. Named $body$ quotes on purpose (bare $$ got mangled before).

-- ═══ PART 1 of 3: time zone table + helpers ═════════════════════════════════

create table if not exists public.user_timezones (
  user_id uuid primary key references auth.users (id) on delete cascade,
  timezone text not null,
  updated_at timestamptz not null default now()
);

alter table public.user_timezones enable row level security;

drop policy if exists "user_timezones: owner select" on public.user_timezones;
create policy "user_timezones: owner select" on public.user_timezones
  for select to authenticated using (auth.uid() = user_id);
-- No insert/update policy: written only through set_my_timezone().

-- The caller's time zone, or another user's (the leaderboard needs friends'
-- zones). Only reveals a zone name, never anything else. UTC if unknown.
create or replace function public.user_tz(p_user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $body$
  select coalesce(
    (select timezone from public.user_timezones where user_id = p_user_id),
    'UTC'
  );
$body$;

-- Called by the app on launch. Ignores anything that isn't a real
-- Postgres time zone name rather than failing the app.
create or replace function public.set_my_timezone(p_timezone text)
returns void
language plpgsql
security definer
set search_path = public
as $body$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if p_timezone is null or not exists (select 1 from pg_timezone_names where name = p_timezone) then
    return;
  end if;
  insert into public.user_timezones (user_id, timezone, updated_at)
  values (auth.uid(), p_timezone, now())
  on conflict (user_id) do update
    set timezone = excluded.timezone, updated_at = now()
    where public.user_timezones.timezone is distinct from excluded.timezone;
end;
$body$;

revoke all on function public.user_tz(uuid) from public, anon;
grant execute on function public.user_tz(uuid) to authenticated;
revoke all on function public.set_my_timezone(text) from public, anon;
grant execute on function public.set_my_timezone(text) to authenticated;

-- ═══ PART 2 of 3: your own streaks ══════════════════════════════════════════

create or replace function public.get_study_streaks()
returns table (current_streak integer, longest_streak integer)
language sql
stable
security invoker
set search_path = public
as $body$
  with tz as (
    select public.user_tz(auth.uid()) as name
  ),
  study_days as (
    select distinct (se.completed_at at time zone tz.name)::date as study_date
    from public.study_events se, tz
    where se.user_id = auth.uid()
  ),
  numbered as (
    select
      study_date,
      study_date - (row_number() over (order by study_date))::integer as grp
    from study_days
  ),
  streaks as (
    select grp, count(*) as streak_length, max(study_date) as streak_end
    from numbered
    group by grp
  )
  select
    coalesce(
      (select streak_length from streaks, tz
       where streak_end >= (now() at time zone tz.name)::date - 1
       order by streak_end desc limit 1),
      0
    )::integer as current_streak,
    coalesce((select max(streak_length) from streaks), 0)::integer as longest_streak;
$body$;

-- ═══ PART 3 of 3: friends leaderboard ═══════════════════════════════════════

create or replace function public.get_friends_leaderboard()
returns table (
  user_id uuid,
  username text,
  avatar_url text,
  is_me boolean,
  talks_all_time integer,
  talks_this_week integer,
  talks_this_month integer,
  current_streak integer,
  longest_streak integer
)
language sql
stable
security definer
set search_path = public
as $body$
  with viewer as (
    -- Week (Monday start) and month boundaries in the viewer's zone.
    select
      date_trunc('week', now() at time zone public.user_tz(auth.uid())) at time zone public.user_tz(auth.uid()) as week_start,
      date_trunc('month', now() at time zone public.user_tz(auth.uid())) at time zone public.user_tz(auth.uid()) as month_start
  ),
  members as (
    select p.user_id from public.social_profiles p where p.user_id = auth.uid()
    union
    select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
    from public.friendships f
    where f.status = 'accepted' and auth.uid() in (f.requester_id, f.addressee_id)
  ),
  member_tz as (
    select m.user_id, public.user_tz(m.user_id) as tz from members m
  ),
  studied as (
    select ts.user_id, ts.talk_id
    from public.talk_status ts
    join members m on m.user_id = ts.user_id
    where ts.is_studied
  ),
  first_study as (
    select se.user_id, se.talk_id, min(se.completed_at) as first_at
    from public.study_events se
    join studied s on s.user_id = se.user_id and s.talk_id = se.talk_id
    group by se.user_id, se.talk_id
  ),
  talk_counts as (
    select
      s.user_id,
      count(*)::integer as all_time,
      count(*) filter (where fs.first_at >= v.week_start)::integer as this_week,
      count(*) filter (where fs.first_at >= v.month_start)::integer as this_month
    from studied s
    cross join viewer v
    left join first_study fs on fs.user_id = s.user_id and fs.talk_id = s.talk_id
    group by s.user_id
  ),
  study_days as (
    select distinct se.user_id, (se.completed_at at time zone mt.tz)::date as study_date
    from public.study_events se
    join member_tz mt on mt.user_id = se.user_id
  ),
  streaks as (
    select user_id, count(*) as streak_length, max(study_date) as streak_end
    from (
      select user_id, study_date,
             study_date - (row_number() over (partition by user_id order by study_date))::integer as grp
      from study_days
    ) numbered
    group by user_id, grp
  ),
  streak_stats as (
    select
      st.user_id,
      coalesce(max(st.streak_length) filter (where st.streak_end >= (now() at time zone mt.tz)::date - 1), 0)::integer as current_streak,
      max(st.streak_length)::integer as longest_streak
    from streaks st
    join member_tz mt on mt.user_id = st.user_id
    group by st.user_id
  )
  select
    p.user_id,
    p.username,
    p.avatar_url,
    p.user_id = auth.uid(),
    coalesce(tc.all_time, 0),
    coalesce(tc.this_week, 0),
    coalesce(tc.this_month, 0),
    coalesce(ss.current_streak, 0),
    coalesce(ss.longest_streak, 0)
  from members m
  join public.social_profiles p on p.user_id = m.user_id
  left join talk_counts tc on tc.user_id = m.user_id
  left join streak_stats ss on ss.user_id = m.user_id;
$body$;
