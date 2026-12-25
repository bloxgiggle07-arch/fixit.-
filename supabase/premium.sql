-- Custom profiles, notifications and AI limits. Only adds things; no existing data is changed.

-- 1. Custom profiles --------------------------------------------------------
alter table public.profiles
  add column bio text not null default '' check (char_length(bio) <= 300),
  add column accent text not null default 'emerald' check (accent in ('emerald','gold','sapphire','ruby','amethyst')),
  add column avatar_path text check (avatar_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$')),
  add column banner_path text check (banner_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$'));

-- Members may edit these columns only. Reputation and the Owner role stay locked.
grant update (username, bio, accent, avatar_path, banner_path) on public.profiles to authenticated;
create policy "edit own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create function public.block_reserved_names() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.username <> old.username and new.username in ('admin','owner','fixit','fixit_ai','support','moderator') then
    raise exception 'reserved username';
  end if;
  return new;
end $$;
create trigger profiles_reserved_names before update on public.profiles
for each row execute function public.block_reserved_names();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-images', 'profile-images', true, 1572864, array['image/jpeg']);

create function public.can_upload_profile_image() returns boolean
language sql security definer set search_path = '' stable as $$
  select count(*) < 10 from storage.objects
  where bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and created_at > now() - interval '1 day'
$$;
revoke execute on function public.can_upload_profile_image() from public, anon;
grant execute on function public.can_upload_profile_image() to authenticated;

create policy "add own profile image" on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.can_upload_profile_image());
create policy "see own profile image" on storage.objects for select to authenticated
  using (bucket_id = 'profile-images'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_owner())));
create policy "remove own profile image" on storage.objects for delete to authenticated
  using (bucket_id = 'profile-images'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_owner())));

-- 2. Notifications ----------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('reply','vote','accepted','mention')),
  problem_id uuid not null references public.problems (id) on delete cascade,
  solution_id uuid references public.solutions (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  -- one notification per event, so repeat voting or editing cannot spam anyone
  unique nulls not distinct (user_id, actor_id, type, problem_id, solution_id)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "read own notifications" on public.notifications for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "mark own notifications" on public.notifications for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Only these database triggers can create notifications.
create function public.notify(recipient uuid, actor uuid, kind text, problem uuid, solution uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, actor_id, type, problem_id, solution_id)
  select recipient, actor, kind, problem, solution where recipient <> actor
  on conflict do nothing
$$;

create function public.notify_mentions(content text, actor uuid, problem uuid, solution uuid, skip uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  for target in
    select p.id from public.profiles p
    where p.username in (
      select distinct m[1] from regexp_matches(lower(content), '(?:^|[^a-z0-9_])@([a-z0-9_]{3,20})(?![a-z0-9_])', 'g') as m)
      and p.id is distinct from skip
    limit 5
  loop
    perform public.notify(target, actor, 'mention', problem, solution);
  end loop;
end $$;

create function public.on_solution_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  asker uuid;
begin
  select author_id into asker from public.problems where id = new.problem_id;
  if tg_op = 'INSERT' then
    perform public.notify(asker, new.author_id, 'reply', new.problem_id, new.id);
    perform public.notify_mentions(new.body, new.author_id, new.problem_id, new.id, asker);
  elsif new.body is distinct from old.body then
    perform public.notify_mentions(new.body, new.author_id, new.problem_id, new.id, asker);
  elsif new.accepted and not old.accepted then
    perform public.notify(new.author_id, asker, 'accepted', new.problem_id, new.id);
  end if;
  return null;
end $$;
create trigger solutions_notify after insert or update of body, accepted on public.solutions
for each row execute function public.on_solution_notify();

create function public.on_vote_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify(s.author_id, new.user_id, 'vote', s.problem_id, s.id)
  from public.solutions s where s.id = new.solution_id;
  return null;
end $$;
create trigger votes_notify after insert on public.votes
for each row execute function public.on_vote_notify();

create function public.on_problem_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify_mentions(new.description, new.author_id, new.id, null, null);
  return null;
end $$;
create trigger problems_notify after insert or update of description on public.problems
for each row execute function public.on_problem_notify();

revoke execute on function public.notify(uuid, uuid, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.notify_mentions(text, uuid, uuid, uuid, uuid) from public, anon, authenticated;

alter publication supabase_realtime add table public.notifications;

-- 3. FIXIT AI daily limits (30 per member, 500 for the whole site) ----------
create table public.ai_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null default current_date,
  used integer not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

create function public.use_ai() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  mine integer;
  total bigint;
begin
  if auth.uid() is null then return false; end if;
  select coalesce(sum(used), 0) into total from public.ai_usage where day = current_date;
  if total >= 500 then return false; end if;
  insert into public.ai_usage as u (user_id, used) values (auth.uid(), 1)
    on conflict (user_id, day) do update set used = u.used + 1
    returning used into mine;
  return mine <= 30;
end $$;
revoke execute on function public.use_ai() from public, anon;
grant execute on function public.use_ai() to authenticated;
