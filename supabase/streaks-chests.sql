-- Fix Streak flame and Mystery chests. Run once, after card-frames.sql.

alter table public.profiles
  add column streak integer not null default 0,
  add column streak_day date,
  add column best_streak integer not null default 0,
  add column chests_opened integer not null default 0;
-- no update grant: members cannot write any of these

-- A day counts when you answer someone else's problem (India time).
create function public.on_streak() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if exists (select 1 from public.problems where id = new.problem_id and author_id <> new.author_id) then
    update public.profiles set
      streak = case when streak_day = today - 1 then streak + 1 else 1 end,
      best_streak = greatest(best_streak, case when streak_day = today - 1 then streak + 1 else 1 end),
      streak_day = today
    where id = new.author_id and streak_day is distinct from today;
  end if;
  return null;
end $$;
create trigger zz_streak after insert on public.solutions for each row execute function public.on_streak();

alter table public.collectibles drop constraint collectibles_rule_check;
alter table public.collectibles add constraint collectibles_rule_check
  check (rule in ('level','badge','weekly','season','grant','helper','chest'));
-- the owner receives new items automatically
insert into public.collectibles (id, kind, name, rarity, rule, sort, description) values
  ('mint', 'frame', 'Mint Swirl', 'common', 'chest', 13, 'Found in Mystery chests.'),
  ('neon', 'frame', 'Neon Pulse', 'rare', 'chest', 14, 'Found in Mystery chests.'),
  ('sakura', 'frame', 'Cherry Blossom', 'epic', 'chest', 15, 'Found in Mystery chests.'),
  ('galaxy', 'frame', 'Galaxy', 'legendary', 'chest', 16, 'Found in Mystery chests.'),
  ('phoenix', 'frame', 'Phoenix', 'mythic', 'chest', 17, 'Found in Mystery chests.'),
  ('neonname', 'decoration', 'Neon Name', 'rare', 'chest', 23, 'A neon glow on your name. Found in Mystery chests.'),
  ('rainbow', 'decoration', 'Rainbow Name', 'epic', 'chest', 24, 'A moving rainbow name. Found in Mystery chests.');

-- One chest for every 100 XP, and one for every 7 days of your best streak. Free, never sold.
create function public.open_chest() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles; prize public.collectibles;
begin
  if auth.uid() is null or not public.is_active() then raise exception 'not allowed'; end if;
  -- the lock stops two taps from spending one chest twice
  select * into me from public.profiles where id = auth.uid() for update;
  if me.xp / 100 + me.best_streak / 7 - me.chests_opened < 1 then raise exception 'no chests'; end if;
  -- weighted draw among the chest items this member does not have yet
  select * into prize from public.collectibles c
    where c.rule = 'chest' and not exists (
      select 1 from public.user_collectibles u where u.user_id = me.id and u.item_id = c.id)
    order by -ln(1 - random()) / case c.rarity when 'common' then 50 when 'rare' then 28 when 'epic' then 15
      when 'legendary' then 6 else 1 end
    limit 1;
  if not found then raise exception 'nothing left'; end if;
  insert into public.user_collectibles (user_id, item_id) values (me.id, prize.id);
  update public.profiles set chests_opened = chests_opened + 1 where id = me.id;
  return jsonb_build_object('id', prize.id, 'kind', prize.kind, 'name', prize.name, 'rarity', prize.rarity);
end $$;
revoke execute on function public.on_streak() from public, anon, authenticated;
revoke execute on function public.open_chest() from public, anon;
grant execute on function public.open_chest() to authenticated;

-- streaks people have already built
with days as (
  select distinct s.author_id, (s.created_at at time zone 'Asia/Kolkata')::date as d
  from public.solutions s join public.problems p on p.id = s.problem_id where p.author_id <> s.author_id
), runs as (
  select author_id, count(*)::int as length, max(d) as last from (
    select author_id, d, d - (row_number() over (partition by author_id order by d))::int as run from days) x
  group by author_id, run
), latest as (
  select distinct on (author_id) author_id, length, last from runs order by author_id, last desc
)
update public.profiles p set streak = l.length, streak_day = l.last,
  best_streak = (select max(length) from runs r where r.author_id = p.id)
from latest l where p.id = l.author_id;
