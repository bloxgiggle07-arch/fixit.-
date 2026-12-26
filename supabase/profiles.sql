-- Profile upgrade: banners, themes, frames, followers, XP, collectibles and privacy.
-- Only adds things; existing members and content are kept. Run once, after community.sql.

-- ===== Profile columns ==================================================
alter table public.profiles
  add column theme text not null default 'emerald'
    check (theme in ('emerald','purple','sapphire','crimson','obsidian','rose','silver','aurora','dragonfire')),
  add column custom_accent text check (custom_accent ~ '^#[0-9a-f]{6}$'),
  add column banner_preset text check (banner_preset in ('aurora','embers','starfield','waves','runes','royal')),
  add column banner_x integer not null default 50 check (banner_x between 0 and 100),
  add column banner_y integer not null default 50 check (banner_y between 0 and 100),
  add column banner_zoom integer not null default 100 check (banner_zoom between 100 and 300),
  add column banner_effects boolean not null default true,
  add column frame text,
  add column decoration text,
  add column favourites text[] not null default '{}' check (cardinality(favourites) <= 6),
  add column xp integer not null default 0,
  add column max_level integer not null default 1;
-- The level follows from XP and nobody can write it.
alter table public.profiles add column level integer not null generated always as
  (least(100, floor((sqrt(9 + 0.8 * greatest(xp, 0)) - 1) / 2))::integer) stored;

update public.profiles set theme = case accent when 'sapphire' then 'sapphire' when 'ruby' then 'crimson'
  when 'amethyst' then 'purple' else 'emerald' end;

-- Members may change how their profile looks, never xp, level or roles.
grant update (theme, custom_accent, banner_preset, banner_x, banner_y, banner_zoom, banner_effects,
  frame, decoration, favourites) on public.profiles to authenticated;

-- Banners may also be animated GIF or WebP.
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.profiles'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%banner_path%' loop
    execute format('alter table public.profiles drop constraint %I', c);
  end loop;
end $$;
alter table public.profiles add constraint profiles_banner_path_check
  check (banner_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.(jpg|gif|webp)$'));
update storage.buckets set allowed_mime_types = array['image/jpeg','image/gif','image/webp'] where id = 'profile-images';

-- ===== Collectibles =====================================================
create table public.collectibles (
  id text primary key,
  kind text not null check (kind in ('frame','decoration','badge')),
  name text not null,
  description text not null,
  rarity text not null check (rarity in ('common','rare','epic','legendary','mythic')),
  rule text not null check (rule in ('level','badge','weekly','season','grant')),
  level integer,
  badge text,
  starts date,
  ends date,
  sort integer not null default 0
);
alter table public.collectibles enable row level security;
revoke all on public.collectibles from anon, authenticated;
grant select on public.collectibles to anon, authenticated;
create policy "read catalogue" on public.collectibles for select using (true);

insert into public.collectibles (id, kind, name, rarity, rule, level, badge, starts, ends, sort, description) values
  ('bronze', 'frame', 'Bronze Ring', 'common', 'level', 1, null, null, null, 1, 'Given to every member.'),
  ('leaf', 'frame', 'Emerald Leaf', 'common', 'badge', null, 'Helping Hand', null, null, 2, 'Share your first solution.'),
  ('tide', 'frame', 'Sapphire Tide', 'rare', 'level', 5, null, null, null, 3, 'Reach level 5.'),
  ('flame', 'frame', 'Royal Flame', 'epic', 'level', 20, null, null, null, 4, 'Reach level 20.'),
  ('crown', 'frame', 'Golden Crown', 'legendary', 'level', 50, null, null, null, 5, 'Reach level 50.'),
  ('mythic', 'frame', 'Mythic Aurora', 'mythic', 'level', 100, null, null, null, 6, 'Reach level 100.'),
  ('champion', 'frame', 'Champion''s Laurel', 'legendary', 'weekly', null, null, null, null, 7, 'Finish first in a weekly competition.'),
  ('frost', 'frame', 'Winter Frost', 'epic', 'season', null, null, '2026-12-01', '2027-02-28', 8, 'Earn XP during winter 2026-27.'),
  ('bloom', 'frame', 'Spring Bloom', 'epic', 'season', null, null, '2027-03-01', '2027-05-31', 9, 'Earn XP during spring 2027.'),
  ('guardian', 'frame', 'Guardian', 'legendary', 'grant', null, null, null, null, 10, 'Awarded by the FIXIT owner.'),
  ('founder', 'frame', 'Founder''s Seal', 'mythic', 'grant', null, null, null, null, 11, 'Awarded by the FIXIT owner.'),
  ('spark', 'decoration', 'Name Spark', 'rare', 'level', 10, null, null, null, 20, 'A spark beside your name. Reach level 10.'),
  ('goldname', 'decoration', 'Gilded Name', 'epic', 'level', 35, null, null, null, 21, 'A shimmering gold name. Reach level 35.'),
  ('starname', 'decoration', 'Starlight Name', 'legendary', 'level', 75, null, null, null, 22, 'A glowing name. Reach level 75.'),
  ('b-first', 'badge', 'First Quest', 'common', 'badge', null, 'First Quest', null, null, 30, 'Post a problem.'),
  ('b-helping', 'badge', 'Helping Hand', 'common', 'badge', null, 'Helping Hand', null, null, 31, 'Share a solution.'),
  ('b-solver', 'badge', 'Problem Solver', 'rare', 'badge', null, 'Problem Solver', null, null, 32, 'Get a solution accepted.'),
  ('b-rising', 'badge', 'Rising Star', 'rare', 'badge', null, 'Rising Star', null, null, 33, 'Reach 10 reputation.'),
  ('b-crowd', 'badge', 'Crowd Favourite', 'epic', 'badge', null, 'Crowd Favourite', null, null, 34, 'Receive 10 upvotes.'),
  ('b-guide', 'badge', 'Guide', 'epic', 'badge', null, 'Guide', null, null, 35, 'Share 10 solutions.'),
  ('b-sage', 'badge', 'Sage', 'legendary', 'badge', null, 'Sage', null, null, 36, 'Get 10 solutions accepted.'),
  ('b-legend', 'badge', 'Legend', 'mythic', 'badge', null, 'Legend', null, null, 37, 'Reach 100 reputation.');

create table public.user_collectibles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id text not null references public.collectibles (id),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- ===== Privacy ==========================================================
create table public.privacy_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  private boolean not null default false,
  dm text not null default 'everyone' check (dm in ('everyone','followers','nobody')),
  follow text not null default 'everyone' check (follow in ('everyone','nobody')),
  activity text not null default 'everyone' check (activity in ('everyone','followers','me')),
  followers text not null default 'everyone' check (followers in ('everyone','followers','me')),
  following text not null default 'everyone' check (following in ('everyone','followers','me')),
  online text not null default 'followers' check (online in ('everyone','followers','me')),
  achievements text not null default 'everyone' check (achievements in ('everyone','followers','me'))
);
insert into public.privacy_settings (user_id) select id from public.profiles;
alter table public.privacy_settings enable row level security;
revoke all on public.privacy_settings from anon, authenticated;
grant select, update (private, dm, follow, activity, followers, following, online, achievements)
  on public.privacy_settings to authenticated;
create policy "read own privacy" on public.privacy_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "change own privacy" on public.privacy_settings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ===== Followers ========================================================
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id, status, created_at desc);
alter table public.follows enable row level security;
revoke all on public.follows from anon, authenticated;
grant select on public.follows to authenticated;
-- No insert, update or delete for members: the functions below do it after checking.
create policy "see own follows" on public.follows for select to authenticated
  using ((select auth.uid()) in (follower_id, followee_id));

create function public.is_blocked(other uuid) returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.blocks
    where (blocker_id = other and blocked_id = auth.uid()) or (blocker_id = auth.uid() and blocked_id = other))
$$;

-- The one place that decides who may see which part of a profile.
create function public.can_see(who uuid, what text) returns boolean
language sql security definer set search_path = '' stable as $$
  select coalesce(who = auth.uid(), false) or (
    not public.is_blocked(who) and exists (
      select 1 from public.privacy_settings p
      cross join lateral (select exists (select 1 from public.follows f
        where f.follower_id = auth.uid() and f.followee_id = who and f.status = 'accepted') as follows) r
      where p.user_id = who and (not p.private or r.follows)
        and case (case what when 'activity' then p.activity when 'followers' then p.followers when 'following' then p.following
                    when 'online' then p.online when 'achievements' then p.achievements when 'profile' then 'everyone' else 'me' end)
              when 'everyone' then true when 'followers' then r.follows else false end))
$$;

alter table public.user_collectibles enable row level security;
revoke all on public.user_collectibles from anon, authenticated;
grant select on public.user_collectibles to anon, authenticated;
create policy "see collectibles" on public.user_collectibles for select using (public.can_see(user_id, 'achievements'));
grant select on public.achievements to anon, authenticated;
create policy "see achievements" on public.achievements for select using (public.can_see(user_id, 'achievements'));
drop policy "read activity" on public.activity;
create policy "read activity" on public.activity for select
  using (actor_id is null or public.can_see(actor_id, 'activity'));

-- Direct messages now respect the recipient's choice.
create or replace function public.can_message(other uuid) returns boolean
language sql security definer set search_path = '' stable as $$
  select auth.uid() is not null and other <> auth.uid()
    and not public.is_blocked(other)
    and not exists (select 1 from public.suspensions where user_id in (other, auth.uid()))
    and exists (select 1 from public.privacy_settings p where p.user_id = other and (
      p.dm = 'everyone' or (p.dm = 'followers' and exists (select 1 from public.follows f
        where f.follower_id = auth.uid() and f.followee_id = other and f.status = 'accepted'))))
$$;

-- ===== Notifications for follows, levels and rewards ====================
alter table public.notifications add column detail text not null default '';
alter table public.notifications alter column problem_id drop not null;
do $$ declare c text; begin
  select conname into c from pg_constraint where conrelid = 'public.notifications'::regclass and contype = 'u';
  execute format('alter table public.notifications drop constraint %I', c);
  select conname into c from pg_constraint where conrelid = 'public.notifications'::regclass and contype = 'c'
    and pg_get_constraintdef(oid) like '%mention%';
  execute format('alter table public.notifications drop constraint %I', c);
end $$;
alter table public.notifications add constraint notifications_type_check
  check (type in ('reply','vote','accepted','mention','follow','follow_request','follow_accepted','level_up','reward'));
alter table public.notifications add constraint notifications_once
  unique nulls not distinct (user_id, actor_id, type, problem_id, solution_id, detail);

create function public.follow(target uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  setting public.privacy_settings; state text;
begin
  if auth.uid() is null or target = auth.uid() or not public.is_active() or public.is_blocked(target) then
    raise exception 'not allowed';
  end if;
  select * into setting from public.privacy_settings where user_id = target;
  if not found or setting.follow = 'nobody' then raise exception 'not allowed'; end if;
  if (select count(*) from public.follows where follower_id = auth.uid() and created_at > now() - interval '1 day') >= 100 then
    raise exception 'daily limit reached';
  end if;
  state := case when setting.private then 'pending' else 'accepted' end;
  insert into public.follows (follower_id, followee_id, status) values (auth.uid(), target, state) on conflict do nothing;
  if found then
    insert into public.notifications (user_id, actor_id, type)
    values (target, auth.uid(), case when state = 'pending' then 'follow_request' else 'follow' end) on conflict do nothing;
  end if;
  return (select status from public.follows where follower_id = auth.uid() and followee_id = target);
end $$;

create function public.unfollow(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where follower_id = auth.uid() and followee_id = target;
  delete from public.notifications where user_id = target and actor_id = auth.uid() and type = 'follow_request';
end $$;

create function public.remove_follower(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where follower_id = target and followee_id = auth.uid();
  delete from public.notifications where user_id = auth.uid() and actor_id = target and type = 'follow_request';
end $$;

create function public.accept_follow(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.follows set status = 'accepted'
  where follower_id = target and followee_id = auth.uid() and status = 'pending';
  if not found then raise exception 'not found'; end if;
  delete from public.notifications where user_id = auth.uid() and actor_id = target and type = 'follow_request';
  insert into public.notifications (user_id, actor_id, type) values (target, auth.uid(), 'follow_accepted') on conflict do nothing;
end $$;

create function public.on_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows where (follower_id = new.blocker_id and followee_id = new.blocked_id)
    or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  return null;
end $$;
create trigger blocks_unfollow after insert on public.blocks for each row execute function public.on_block();

-- Going public accepts everyone who was waiting.
create function public.on_privacy() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.private and not new.private then
    update public.follows set status = 'accepted' where followee_id = new.user_id and status = 'pending';
    delete from public.notifications where user_id = new.user_id and type = 'follow_request';
  end if;
  return null;
end $$;
create trigger privacy_public after update on public.privacy_settings for each row execute function public.on_privacy();

create function public.profile_access(who uuid) returns jsonb
language sql security definer set search_path = '' stable as $$
  select jsonb_build_object(
    'followers', (select count(*) from public.follows where followee_id = who and status = 'accepted'),
    'following', (select count(*) from public.follows where follower_id = who and status = 'accepted'),
    'status', (select status from public.follows where follower_id = auth.uid() and followee_id = who),
    'follows_me', exists (select 1 from public.follows where follower_id = who and followee_id = auth.uid() and status = 'accepted'),
    'private', (select private from public.privacy_settings where user_id = who),
    'can_follow', auth.uid() is not null and auth.uid() <> who and not public.is_blocked(who)
      and (select follow = 'everyone' from public.privacy_settings where user_id = who),
    'can_message', public.can_message(who),
    'see_profile', public.can_see(who, 'profile'),
    'see_activity', public.can_see(who, 'activity'),
    'see_followers', public.can_see(who, 'followers'),
    'see_following', public.can_see(who, 'following'),
    'see_online', public.can_see(who, 'online'),
    'see_achievements', public.can_see(who, 'achievements'))
$$;

create function public.follow_list(who uuid, kind text, search text, skip integer)
returns table (id uuid, username text, avatar_path text, frame text, level integer, is_trusted boolean, my_status text)
language sql security definer set search_path = '' stable as $$
  select p.id, p.username, p.avatar_path, p.frame, p.level, p.is_trusted,
    (select m.status from public.follows m where m.follower_id = auth.uid() and m.followee_id = p.id)
  from public.follows f
  join public.profiles p on p.id = case when kind = 'followers' then f.follower_id else f.followee_id end
  where kind in ('followers','following') and public.can_see(who, kind)
    and case when kind = 'followers' then f.followee_id else f.follower_id end = who
    and f.status = 'accepted' and not public.is_blocked(p.id)
    and (coalesce(search, '') = '' or position(lower(search) in p.username) > 0)
  order by f.created_at desc limit 21 offset greatest(skip, 0)
$$;

create function public.suggested_members()
returns table (id uuid, username text, avatar_path text, frame text, level integer, is_trusted boolean, my_status text)
language sql security definer set search_path = '' stable as $$
  select p.id, p.username, p.avatar_path, p.frame, p.level, p.is_trusted, null::text
  from public.profiles p join public.privacy_settings s on s.user_id = p.id
  where auth.uid() is not null and p.id <> auth.uid() and s.follow = 'everyone' and not public.is_blocked(p.id)
    and not exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = p.id)
    and not exists (select 1 from public.suspensions z where z.user_id = p.id)
  order by p.is_trusted desc, p.xp desc, p.created_at desc limit 6
$$;

-- ===== Online status ====================================================
create table public.presence (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  last_seen timestamptz not null default now()
);
alter table public.presence enable row level security;
revoke all on public.presence from anon, authenticated;
grant select on public.presence to anon, authenticated;
create policy "see online status" on public.presence for select using (public.can_see(user_id, 'online'));
create function public.heartbeat() returns void
language sql security definer set search_path = '' as $$
  insert into public.presence (user_id) select auth.uid() where auth.uid() is not null
  on conflict (user_id) do update set last_seen = now()
$$;

-- ===== Unlocking rewards ================================================
create function public.unlock(who uuid, item text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  title text;
begin
  insert into public.user_collectibles (user_id, item_id) values (who, item) on conflict do nothing;
  if found and item <> 'bronze' then
    select name into title from public.collectibles where id = item;
    insert into public.notifications (user_id, actor_id, type, detail) values (who, who, 'reward', title) on conflict do nothing;
  end if;
end $$;

create function public.on_achievement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.unlock(new.user_id, c.id) from public.collectibles c where c.rule = 'badge' and c.badge = new.badge;
  return null;
end $$;
create trigger achievements_unlock after insert on public.achievements for each row execute function public.on_achievement();

create function public.on_new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.privacy_settings (user_id) values (new.id) on conflict do nothing;
  perform public.unlock(new.id, 'bronze');
  return null;
end $$;
create trigger profiles_setup after insert on public.profiles for each row execute function public.on_new_profile();

-- ===== XP ===============================================================
create table public.xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null,
  reason text not null,
  ref text not null,
  created_at timestamptz not null default now(),
  unique (user_id, reason, ref) -- the same contribution can never be rewarded twice
);
create index xp_events_user_idx on public.xp_events (user_id, id desc);
alter table public.xp_events enable row level security;
revoke all on public.xp_events from anon, authenticated;
grant select on public.xp_events to authenticated;
create policy "read own xp history" on public.xp_events for select to authenticated using ((select auth.uid()) = user_id);

create function public.award_xp(who uuid, points integer, why text, what text, daily integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- lock the member so two requests at once cannot slip past the daily cap
  perform 1 from public.profiles where id = who for no key update;
  if daily is not null and (select count(*) from public.xp_events
      where user_id = who and reason = why and created_at > now() - interval '1 day') >= daily then
    return;
  end if;
  insert into public.xp_events (user_id, amount, reason, ref) values (who, points, why, what) on conflict do nothing;
end $$;

create function public.on_xp() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  member public.profiles; today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if tg_op = 'DELETE' then
    update public.profiles set xp = xp - old.amount where id = old.user_id;
    return null;
  end if;
  update public.profiles set xp = xp + new.amount where id = new.user_id returning * into member;
  if member.level > member.max_level then
    update public.profiles set max_level = member.level where id = member.id;
    insert into public.notifications (user_id, actor_id, type, detail)
    values (member.id, member.id, 'level_up', member.level::text) on conflict do nothing;
    perform public.unlock(member.id, c.id) from public.collectibles c where c.rule = 'level' and c.level <= member.level;
  end if;
  perform public.unlock(member.id, c.id) from public.collectibles c
    where c.rule = 'season' and today between c.starts and c.ends;
  return null;
end $$;
create trigger xp_total after insert or delete on public.xp_events for each row execute function public.on_xp();

create function public.on_problem_xp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform public.award_xp(new.author_id, 10, 'Posted a problem', new.id::text, 3);
  else
    delete from public.xp_events where user_id = old.author_id and reason = 'Posted a problem' and ref = old.id::text;
  end if;
  return null;
end $$;
create trigger zz_xp after insert or delete on public.problems for each row execute function public.on_problem_xp();

create function public.on_solution_xp() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  asker record;
begin
  if tg_op = 'DELETE' then
    delete from public.xp_events where user_id = old.author_id and (
      (reason = 'Helpful upvote' and ref like old.id::text || ':%')
      or (reason = 'Answer accepted' and ref = old.problem_id::text and old.accepted)
      or (reason = 'Answered someone' and ref = old.problem_id::text and not exists (
            select 1 from public.solutions s where s.problem_id = old.problem_id and s.author_id = old.author_id)));
    return null;
  end if;
  select p.author_id, u.created_at into asker from public.problems p
    join public.profiles u on u.id = p.author_id where p.id = new.problem_id;
  if asker.author_id = new.author_id then return null; end if;
  if tg_op = 'INSERT' then
    perform public.award_xp(new.author_id, 5, 'Answered someone', new.problem_id::text, 10);
  elsif new.accepted and not old.accepted and asker.created_at <= now() - interval '1 day' then
    perform public.award_xp(new.author_id, 40, 'Answer accepted', new.problem_id::text, 10);
  elsif old.accepted and not new.accepted then
    delete from public.xp_events where user_id = new.author_id and reason = 'Answer accepted' and ref = new.problem_id::text;
  end if;
  return null;
end $$;
create trigger zz_xp after insert or delete or update of accepted on public.solutions
for each row execute function public.on_solution_xp();

create function public.on_vote_xp() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  solver uuid;
begin
  if tg_op = 'DELETE' then
    delete from public.xp_events where reason = 'Helpful upvote' and ref = old.solution_id::text || ':' || old.user_id::text;
    return null;
  end if;
  select author_id into solver from public.solutions where id = new.solution_id;
  if solver <> new.user_id and exists (select 1 from public.profiles
      where id = new.user_id and created_at <= now() - interval '1 day') then
    perform public.award_xp(solver, 5, 'Helpful upvote', new.solution_id::text || ':' || new.user_id::text, 10);
  end if;
  return null;
end $$;
create trigger zz_xp after insert or delete on public.votes for each row execute function public.on_vote_xp();

create function public.on_winner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.voided then
    delete from public.xp_events where user_id = new.user_id and reason = 'Weekly competition' and ref = new.week_start::text;
    if new.rank = 1 and not exists (select 1 from public.competition_winners
        where user_id = new.user_id and rank = 1 and not voided) then
      delete from public.user_collectibles where user_id = new.user_id and item_id = 'champion';
      update public.profiles set frame = null where id = new.user_id and frame = 'champion';
      update public.profiles set favourites = array_remove(favourites, 'champion') where id = new.user_id;
    end if;
  else
    perform public.award_xp(new.user_id, case new.rank when 1 then 100 when 2 then 60 else 40 end,
      'Weekly competition', new.week_start::text, null);
    if new.rank = 1 then perform public.unlock(new.user_id, 'champion'); end if;
  end if;
  return null;
end $$;
create trigger winners_reward after insert or update of voided on public.competition_winners
for each row execute function public.on_winner();

-- ===== Members can only wear what they have unlocked ====================
create function public.check_cosmetics() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.frame is distinct from old.frame and new.frame is not null and not exists (
      select 1 from public.user_collectibles u join public.collectibles c on c.id = u.item_id
      where u.user_id = new.id and c.id = new.frame and c.kind = 'frame') then
    raise exception 'locked item';
  end if;
  if new.decoration is distinct from old.decoration and new.decoration is not null and not exists (
      select 1 from public.user_collectibles u join public.collectibles c on c.id = u.item_id
      where u.user_id = new.id and c.id = new.decoration and c.kind = 'decoration') then
    raise exception 'locked item';
  end if;
  if new.favourites is distinct from old.favourites and exists (
      select 1 from unnest(new.favourites) f where not exists (
        select 1 from public.user_collectibles u where u.user_id = new.id and u.item_id = f)) then
    raise exception 'locked item';
  end if;
  if new.theme is distinct from old.theme and (
      (new.theme = 'aurora' and not exists (select 1 from public.achievements where user_id = new.id and badge = 'Problem Solver'))
      or (new.theme = 'dragonfire' and not exists (select 1 from public.achievements where user_id = new.id and badge = 'Rising Star'))) then
    raise exception 'locked item';
  end if;
  return new;
end $$;
create trigger profiles_cosmetics before update on public.profiles for each row execute function public.check_cosmetics();

create function public.grant_collectible(target uuid, item text, value boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  title text;
begin
  perform public.require_owner();
  select name into title from public.collectibles where id = item and rule = 'grant';
  if not found then raise exception 'not allowed'; end if;
  if value then
    perform public.unlock(target, item);
  else
    delete from public.user_collectibles where user_id = target and item_id = item;
    update public.profiles set frame = null where id = target and frame = item;
    update public.profiles set favourites = array_remove(favourites, item) where id = target;
  end if;
  perform public.log_admin(case when value then 'Granted a special frame' else 'Removed a special frame' end, target, title);
end $$;

-- ===== Function permissions ============================================
revoke execute on function public.unlock(uuid, text), public.award_xp(uuid, integer, text, text, integer),
  public.on_block(), public.on_privacy(), public.on_achievement(), public.on_new_profile(), public.on_xp(),
  public.on_problem_xp(), public.on_solution_xp(), public.on_vote_xp(), public.on_winner(), public.check_cosmetics()
  from public, anon, authenticated;
revoke execute on function public.follow(uuid), public.unfollow(uuid), public.remove_follower(uuid), public.accept_follow(uuid),
  public.suggested_members(), public.heartbeat(), public.grant_collectible(uuid, text, boolean) from public, anon;
grant execute on function public.follow(uuid), public.unfollow(uuid), public.remove_follower(uuid), public.accept_follow(uuid),
  public.suggested_members(), public.heartbeat(), public.grant_collectible(uuid, text, boolean) to authenticated;
grant execute on function public.is_blocked(uuid), public.can_see(uuid, text), public.can_message(uuid),
  public.profile_access(uuid), public.follow_list(uuid, text, text, integer) to anon, authenticated;

-- ===== Give existing members what they have already earned =============
select public.unlock(id, 'bronze') from public.profiles;
select public.unlock(a.user_id, c.id) from public.achievements a
  join public.collectibles c on c.rule = 'badge' and c.badge = a.badge;
select public.award_xp(author_id, 10, 'Posted a problem', id::text, null) from public.problems;
select public.award_xp(s.author_id, 5, 'Answered someone', s.problem_id::text, null)
  from public.solutions s join public.problems p on p.id = s.problem_id where p.author_id <> s.author_id;
select public.award_xp(s.author_id, 40, 'Answer accepted', s.problem_id::text, null)
  from public.solutions s join public.problems p on p.id = s.problem_id where s.accepted and p.author_id <> s.author_id;
select public.award_xp(s.author_id, 5, 'Helpful upvote', s.id::text || ':' || v.user_id::text, null)
  from public.votes v join public.solutions s on s.id = v.solution_id where s.author_id <> v.user_id;
delete from public.notifications where type in ('level_up', 'reward');
