-- Messages, weekly competitions, Trusted Helpers, activity feed and owner tools.
-- Only adds things; no existing data is removed. Run once, after premium.sql.

-- ===== Roles and suspension =============================================
-- Members cannot write is_trusted (it is not in their column grant).
alter table public.profiles add column is_trusted boolean not null default false;

create table public.suspensions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now()
);
alter table public.suspensions enable row level security;
revoke all on public.suspensions from anon, authenticated;
grant select on public.suspensions to authenticated;
create policy "see own suspension or owner" on public.suspensions for select to authenticated
  using ((select auth.uid()) = user_id or (select public.is_owner()));

create function public.is_active() returns boolean
language sql security definer set search_path = '' stable as $$
  select not exists (select 1 from public.suspensions where user_id = auth.uid())
$$;

-- A suspended member can still read, but cannot post, vote, edit or message.
create function public.block_suspended() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() = 1 and not public.is_active() then
    raise exception 'account suspended';
  end if;
  return new;
end $$;
create trigger problems_suspended before insert or update on public.problems
for each row execute function public.block_suspended();
create trigger solutions_suspended before insert or update on public.solutions
for each row execute function public.block_suspended();
create trigger votes_suspended before insert on public.votes
for each row execute function public.block_suspended();
create trigger reports_suspended before insert on public.reports
for each row execute function public.block_suspended();
create trigger profiles_suspended before update on public.profiles
for each row execute function public.block_suspended();
create policy "suspended cannot upload" on storage.objects as restrictive for insert to authenticated
  with check ((select public.is_active()));

-- ===== Direct messages ==================================================
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant select, insert (blocked_id), delete on public.blocks to authenticated;
create policy "see own blocks" on public.blocks for select to authenticated using ((select auth.uid()) = blocker_id);
create policy "block as yourself" on public.blocks for insert to authenticated with check ((select auth.uid()) = blocker_id);
create policy "unblock" on public.blocks for delete to authenticated using ((select auth.uid()) = blocker_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender_id <> recipient_id)
);
create index messages_recipient_idx on public.messages (recipient_id, sender_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id, recipient_id, created_at desc);

create function public.can_message(other uuid) returns boolean
language sql security definer set search_path = '' stable as $$
  select auth.uid() is not null and other <> auth.uid()
    and exists (select 1 from public.profiles where id = other)
    and not exists (select 1 from public.suspensions where user_id in (other, auth.uid()))
    and not exists (select 1 from public.blocks
      where (blocker_id = other and blocked_id = auth.uid()) or (blocker_id = auth.uid() and blocked_id = other))
$$;

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select, insert (recipient_id, body), update (read_at) on public.messages to authenticated;
-- Only the two people in a conversation can read it. Not even the site owner.
create policy "read own conversations" on public.messages for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));
create policy "send as yourself" on public.messages for insert to authenticated
  with check ((select auth.uid()) = sender_id and public.can_message(recipient_id));
create policy "mark received as read" on public.messages for update to authenticated
  using ((select auth.uid()) = recipient_id) with check ((select auth.uid()) = recipient_id);

create function public.limit_messages() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.messages where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 20
     or (select count(*) from public.messages where sender_id = new.sender_id and created_at > now() - interval '1 day') >= 300 then
    raise exception 'slow down';
  end if;
  return new;
end $$;
create trigger messages_limit before insert on public.messages
for each row execute function public.limit_messages();

-- One row per conversation. Runs with the caller's rights, so row security applies.
create function public.inbox()
returns table (other_id uuid, username text, avatar_path text, body text, sent_by_me boolean, created_at timestamptz, unread bigint)
language sql security invoker set search_path = '' stable as $$
  with mine as (
    select case when m.sender_id = auth.uid() then m.recipient_id else m.sender_id end as other_id,
      m.body, m.sender_id = auth.uid() as sent_by_me, m.created_at,
      (m.recipient_id = auth.uid() and m.read_at is null) as is_unread
    from public.messages m
    where auth.uid() in (m.sender_id, m.recipient_id)
  ), latest as (
    select distinct on (other_id) other_id, body, sent_by_me, created_at from mine order by other_id, created_at desc
  )
  select l.other_id, p.username, p.avatar_path, l.body, l.sent_by_me, l.created_at,
    (select count(*) from mine x where x.other_id = l.other_id and x.is_unread)
  from latest l join public.profiles p on p.id = l.other_id
  order by l.created_at desc limit 100
$$;

-- Reports about members. Message copies are attached only if the reporter chooses to,
-- and are taken by the database itself so they cannot be forged.
create table public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (char_length(trim(reason)) between 3 and 500),
  evidence jsonb not null default '[]',
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index one_open_report on public.user_reports (reporter_id, reported_id) where resolved_at is null;
alter table public.user_reports enable row level security;
revoke all on public.user_reports from anon, authenticated;
grant select on public.user_reports to authenticated;
create policy "owner reads member reports" on public.user_reports for select to authenticated
  using ((select public.is_owner()));

create function public.report_user(target uuid, why text, share boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or target = auth.uid() or not public.is_active() then raise exception 'not allowed'; end if;
  if (select count(*) from public.user_reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'daily limit reached';
  end if;
  insert into public.user_reports (reporter_id, reported_id, reason, evidence)
  values (auth.uid(), target, trim(why), case when share then coalesce((
    select jsonb_agg(jsonb_build_object('body', m.body, 'at', m.created_at) order by m.created_at)
    from (select body, created_at from public.messages
          where sender_id = target and recipient_id = auth.uid() order by created_at desc limit 10) m), '[]') else '[]' end);
end $$;

-- ===== Activity feed ====================================================
create table public.activity (
  id bigint generated always as identity primary key,
  type text not null check (type in ('solved', 'achievement', 'winner', 'milestone')),
  actor_id uuid references public.profiles (id) on delete cascade,
  problem_id uuid references public.problems (id) on delete cascade,
  solution_id uuid references public.solutions (id) on delete cascade,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create unique index activity_solved_once on public.activity (solution_id) where type = 'solved';
create unique index activity_milestone_once on public.activity (detail) where type = 'milestone';
create index activity_type_idx on public.activity (type, id desc);
alter table public.activity enable row level security;
revoke all on public.activity from anon, authenticated;
grant select on public.activity to anon, authenticated;
create policy "read activity" on public.activity for select using (true);

create table public.achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge text not null,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge)
);
alter table public.achievements enable row level security;
revoke all on public.achievements from anon, authenticated;

create function public.check_badges(who uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  posted bigint; shared bigint; won bigint; ups bigint; rep integer; name text;
begin
  select count(*) into posted from public.problems where author_id = who;
  select count(*), count(*) filter (where accepted), coalesce(sum(votes), 0) into shared, won, ups
    from public.solutions where author_id = who;
  select reputation into rep from public.profiles where id = who;
  for name in
    insert into public.achievements (user_id, badge)
    select who, b.badge from (values
      ('First Quest', posted >= 1), ('Helping Hand', shared >= 1), ('Problem Solver', won >= 1),
      ('Crowd Favourite', ups >= 10), ('Guide', shared >= 10), ('Rising Star', rep >= 10),
      ('Sage', won >= 10), ('Legend', rep >= 100)) as b (badge, earned)
    where b.earned
    on conflict do nothing returning badge
  loop
    insert into public.activity (type, actor_id, detail) values ('achievement', who, name);
  end loop;
end $$;

create function public.on_activity_source() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  total bigint; what text;
begin
  if tg_table_name = 'votes' then
    perform public.check_badges(s.author_id) from public.solutions s where s.id = new.solution_id;
    return null;
  end if;
  if tg_table_name = 'solutions' and tg_op = 'UPDATE' then
    if new.accepted and not old.accepted then
      insert into public.activity (type, actor_id, problem_id, solution_id)
      values ('solved', new.author_id, new.problem_id, new.id) on conflict do nothing;
    elsif old.accepted and not new.accepted then
      delete from public.activity where type = 'solved' and solution_id = new.id;
    end if;
    perform public.check_badges(new.author_id);
    return null;
  end if;
  if tg_table_name = 'profiles' then
    select count(*) into total from public.profiles; what := 'members';
  elsif tg_table_name = 'problems' then
    perform public.check_badges(new.author_id);
    select count(*) into total from public.problems; what := 'problems posted';
  else
    perform public.check_badges(new.author_id);
    select count(*) into total from public.solutions; what := 'solutions shared';
  end if;
  if total in (10, 25, 50, 100, 250, 500, 1000, 5000, 10000) then
    insert into public.activity (type, detail) values ('milestone', total || ' ' || what) on conflict do nothing;
  end if;
  return null;
end $$;
-- "zz_" so these run after the existing reputation triggers.
create trigger zz_activity after insert on public.profiles for each row execute function public.on_activity_source();
create trigger zz_activity after insert on public.problems for each row execute function public.on_activity_source();
create trigger zz_activity after insert or update of accepted on public.solutions for each row execute function public.on_activity_source();
create trigger zz_activity after insert on public.votes for each row execute function public.on_activity_source();

-- ===== Weekly competitions =============================================
-- A week runs Monday 00:00 to Monday 00:00, India time.
alter table public.votes add column created_at timestamptz not null default now();
alter table public.solutions add column accepted_at timestamptz;
update public.solutions set accepted_at = created_at where accepted;

create function public.stamp_accepted() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.accepted is distinct from old.accepted then
    new.accepted_at := case when new.accepted then now() end;
  end if;
  return new;
end $$;
create trigger solutions_stamp before update of accepted on public.solutions
for each row execute function public.stamp_accepted();

create function public.current_week() returns date
language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'Asia/Kolkata')::date
$$;

create table public.competition_weeks (
  week_start date primary key,
  title text not null default 'Weekly Helper Challenge' check (char_length(title) between 3 and 80),
  prize text not null default 'Weekly Champion badge' check (char_length(prize) <= 200),
  finalized_at timestamptz
);
create table public.competition_winners (
  week_start date not null references public.competition_weeks (week_start),
  user_id uuid not null references public.profiles (id) on delete cascade,
  rank integer not null,
  points integer not null,
  voided boolean not null default false,
  primary key (week_start, user_id)
);
create table public.competition_exclusions (
  week_start date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (week_start, user_id)
);
alter table public.competition_weeks enable row level security;
alter table public.competition_winners enable row level security;
alter table public.competition_exclusions enable row level security;
revoke all on public.competition_weeks, public.competition_winners, public.competition_exclusions from anon, authenticated;
grant select on public.competition_weeks, public.competition_winners to anon, authenticated;
grant select on public.competition_exclusions to authenticated;
create policy "read weeks" on public.competition_weeks for select using (true);
create policy "read winners" on public.competition_winners for select using (true);
create policy "owner reads exclusions" on public.competition_exclusions for select to authenticated
  using ((select public.is_owner()));
insert into public.competition_weeks (week_start) values (public.current_week());

-- Points: 5 for each different person who accepted your answer this week,
-- 1 for each different person who upvoted you this week.
-- Accounts younger than a day and suspended accounts do not count.
create function public.weekly_standings(week date)
returns table (user_id uuid, username text, avatar_path text, is_trusted boolean, points bigint, accepted bigint, upvoters bigint)
language sql security definer set search_path = '' stable as $$
  with span as (
    select (week::timestamp at time zone 'Asia/Kolkata') as a, ((week + 7)::timestamp at time zone 'Asia/Kolkata') as b
  ), wins as (
    select s.author_id as solver, count(distinct p.author_id) as n
    from span, public.solutions s
    join public.problems p on p.id = s.problem_id
    join public.profiles asker on asker.id = p.author_id
    where s.accepted and s.accepted_at >= span.a and s.accepted_at < span.b
      and p.author_id <> s.author_id and asker.created_at <= s.accepted_at - interval '1 day'
      and not exists (select 1 from public.suspensions z where z.user_id = asker.id)
    group by s.author_id
  ), ups as (
    select s.author_id as solver, count(distinct v.user_id) as n
    from span, public.votes v
    join public.solutions s on s.id = v.solution_id
    join public.profiles voter on voter.id = v.user_id
    where v.created_at >= span.a and v.created_at < span.b
      and v.user_id <> s.author_id and voter.created_at <= v.created_at - interval '1 day'
      and not exists (select 1 from public.suspensions z where z.user_id = voter.id)
    group by s.author_id
  )
  select p.id, p.username, p.avatar_path, p.is_trusted,
    5 * coalesce(w.n, 0) + coalesce(u.n, 0), coalesce(w.n, 0), coalesce(u.n, 0)
  from public.profiles p
  left join wins w on w.solver = p.id
  left join ups u on u.solver = p.id
  where (w.n is not null or u.n is not null)
    and not exists (select 1 from public.suspensions z where z.user_id = p.id)
    and not exists (select 1 from public.competition_exclusions e where e.week_start = week and e.user_id = p.id)
  order by 5 desc, 6 desc, p.created_at
  limit 50
$$;

-- Closes finished weeks and records the top three. Safe to call any number of times.
create function public.finalize_weeks() returns void
language plpgsql security definer set search_path = '' as $$
declare
  w date; place record;
begin
  perform pg_advisory_xact_lock(727274);
  for w in
    select d::date from generate_series(
      (select min(week_start) from public.competition_weeks)::timestamp,
      (public.current_week() - 7)::timestamp, interval '7 days') d
  loop
    insert into public.competition_weeks (week_start) values (w) on conflict do nothing;
    continue when (select finalized_at is not null from public.competition_weeks where week_start = w);
    for place in
      select s.user_id, s.points, row_number() over () as rank from public.weekly_standings(w) s limit 3
    loop
      insert into public.competition_winners (week_start, user_id, rank, points)
      values (w, place.user_id, place.rank, place.points);
      insert into public.activity (type, actor_id, detail)
      values ('winner', place.user_id, '#' || place.rank || ' for the week of ' || to_char(w, 'DD Mon YYYY'));
    end loop;
    update public.competition_weeks set finalized_at = now() where week_start = w;
  end loop;
  insert into public.competition_weeks (week_start) values (public.current_week()) on conflict do nothing;
end $$;

-- ===== Owner tools ======================================================
create table public.admin_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_id uuid references public.profiles (id) on delete set null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
alter table public.admin_logs enable row level security;
revoke all on public.admin_logs from anon, authenticated;
grant select on public.admin_logs to authenticated;
create policy "owner reads logs" on public.admin_logs for select to authenticated using ((select public.is_owner()));

create function public.require_owner() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'not allowed'; end if;
end $$;

create function public.log_admin(action text, target uuid, detail text) returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_logs (actor_id, action, target_id, detail) values (auth.uid(), action, target, left(detail, 200))
$$;

create function public.set_trusted(target uuid, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  update public.profiles set is_trusted = value where id = target;
  if not found then raise exception 'not found'; end if;
  perform public.log_admin(case when value then 'Granted Trusted Helper' else 'Removed Trusted Helper' end, target, '');
end $$;

create function public.set_suspended(target uuid, value boolean, why text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  if exists (select 1 from public.profiles where id = target and is_owner) then raise exception 'not allowed'; end if;
  if value then
    insert into public.suspensions (user_id, reason) values (target, left(why, 200))
    on conflict (user_id) do update set reason = excluded.reason;
  else
    delete from public.suspensions where user_id = target;
  end if;
  perform public.log_admin(case when value then 'Suspended account' else 'Restored account' end, target, why);
end $$;

create function public.resolve_report(report uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  perform public.require_owner();
  update public.user_reports set resolved_at = now() where id = report and resolved_at is null returning reported_id into target;
  if not found then raise exception 'not found'; end if;
  perform public.log_admin('Resolved member report', target, '');
end $$;

create function public.set_week(new_title text, new_prize text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  insert into public.competition_weeks (week_start, title, prize) values (public.current_week(), trim(new_title), trim(new_prize))
  on conflict (week_start) do update set title = excluded.title, prize = excluded.prize;
  perform public.log_admin('Updated this week''s competition', null, new_title);
end $$;

create function public.set_excluded(target uuid, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  if value then
    insert into public.competition_exclusions (week_start, user_id) values (public.current_week(), target) on conflict do nothing;
  else
    delete from public.competition_exclusions where week_start = public.current_week() and user_id = target;
  end if;
  perform public.log_admin(case when value then 'Removed from this week''s competition' else 'Returned to this week''s competition' end, target, '');
end $$;

create function public.void_winner(week date, target uuid, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_owner();
  update public.competition_winners set voided = value where week_start = week and user_id = target;
  if not found then raise exception 'not found'; end if;
  if value then delete from public.activity where type = 'winner' and actor_id = target and detail like '% ' || to_char(week, 'DD Mon YYYY'); end if;
  perform public.log_admin(case when value then 'Cancelled a weekly reward' else 'Restored a weekly reward' end, target, week::text);
end $$;

-- Record when the owner removes or clears other people's content.
create function public.log_moderation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() = 1 and public.is_owner() then
    if tg_table_name = 'problems' and old.author_id <> auth.uid() then
      perform public.log_admin('Deleted a problem', old.author_id, old.title);
    elsif tg_table_name = 'solutions' and old.author_id <> auth.uid() then
      perform public.log_admin('Deleted a solution', old.author_id, old.body);
    elsif tg_table_name = 'reports' then
      perform public.log_admin('Dismissed a problem report', null, old.problem_id::text);
    end if;
  end if;
  return old;
end $$;
create trigger problems_log after delete on public.problems for each row execute function public.log_moderation();
create trigger solutions_log after delete on public.solutions for each row execute function public.log_moderation();
create trigger reports_log after delete on public.reports for each row execute function public.log_moderation();

-- ===== Function permissions ============================================
revoke execute on function public.check_badges(uuid), public.log_admin(text, uuid, text), public.require_owner(),
  public.on_activity_source(), public.block_suspended(), public.limit_messages(), public.log_moderation(),
  public.stamp_accepted() from public, anon, authenticated;
revoke execute on function public.is_active(), public.can_message(uuid), public.inbox(), public.report_user(uuid, text, boolean),
  public.set_trusted(uuid, boolean), public.set_suspended(uuid, boolean, text), public.resolve_report(uuid),
  public.set_week(text, text), public.set_excluded(uuid, boolean), public.void_winner(date, uuid, boolean) from public, anon;
grant execute on function public.is_active(), public.can_message(uuid), public.inbox(), public.report_user(uuid, text, boolean),
  public.set_trusted(uuid, boolean), public.set_suspended(uuid, boolean, text), public.resolve_report(uuid),
  public.set_week(text, text), public.set_excluded(uuid, boolean), public.void_winner(date, uuid, boolean) to authenticated;
grant execute on function public.weekly_standings(date), public.finalize_weeks(), public.current_week() to anon, authenticated;

-- Badges members have already earned, without flooding the feed.
select public.check_badges(id) from public.profiles;
delete from public.activity where type = 'achievement';

alter publication supabase_realtime add table public.messages, public.activity;

-- Close each week on time (Monday 00:05 India time) where the scheduler is available.
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('fixit-weekly-results', '35 18 * * 0', 'select public.finalize_weeks()');
  end if;
end $$;
