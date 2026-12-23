-- FIXIT database. Run once in Supabase: SQL Editor > New query > Run.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  reputation integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.problems (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 10 and 120),
  description text not null check (char_length(trim(description)) between 20 and 5000),
  category text not null check (category in ('Home','Tech','Study','Money','Health','Travel','Work','Other')),
  solution_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.solutions (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references public.problems (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 10 and 5000),
  points integer not null default 0,
  votes integer not null default 0,
  accepted boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.votes (
  solution_id uuid not null references public.solutions (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  primary key (solution_id, user_id)
);

create unique index one_accepted_per_problem on public.solutions (problem_id) where accepted;
create index problems_author_idx on public.problems (author_id, created_at desc);
create index solutions_author_idx on public.solutions (author_id, created_at desc);
create index problems_created_idx on public.problems (created_at desc);
create index problems_category_idx on public.problems (category, created_at desc);
create index solutions_problem_idx on public.solutions (problem_id, created_at);
create index profiles_reputation_idx on public.profiles (reputation desc);

-- Create a profile automatically when someone signs up.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  if wanted !~ '^[a-z0-9_]{3,20}$' then
    wanted := 'user_' || substr(replace(new.id::text, '-', ''), 1, 12);
  elsif exists (select 1 from public.profiles where username = wanted) then
    wanted := substr(wanted, 1, 13) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  insert into public.profiles (id, username) values (new.id, wanted);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Reputation is changed only by the database, never by the browser.
-- Posting a problem: +2 points.
create function public.on_problem_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set reputation = reputation + 2 where id = new.author_id;
  else
    update public.profiles set reputation = reputation - 2 where id = old.author_id;
  end if;
  return null;
end $$;

create trigger problems_reputation after insert or delete on public.problems
for each row execute function public.on_problem_change();

-- First solution on someone else's problem: +10 points. Self-answers and repeats earn nothing.
-- The points awarded are stored on the solution, so deleting it takes back exactly that amount.
create function public.score_solution() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.points := 0;
  if exists (select 1 from public.problems p where p.id = new.problem_id and p.author_id <> new.author_id)
     and not exists (select 1 from public.solutions x
                     where x.problem_id = new.problem_id and x.author_id = new.author_id)
  then
    new.points := 10;
  end if;
  return new;
end $$;

create trigger solutions_score before insert on public.solutions
for each row execute function public.score_solution();

create function public.on_solution_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.problems set solution_count = solution_count + 1 where id = new.problem_id;
    update public.profiles set reputation = reputation + new.points where id = new.author_id;
  elsif tg_op = 'UPDATE' then
    update public.profiles set reputation = reputation + new.points - old.points where id = new.author_id;
  else
    update public.problems set solution_count = solution_count - 1 where id = old.problem_id;
    update public.profiles set reputation = reputation - old.points where id = old.author_id;
  end if;
  return null;
end $$;

create trigger solutions_reputation after insert or delete or update of points on public.solutions
for each row execute function public.on_solution_change();

-- Each upvote is worth +2 to the solver.
create function public.on_vote_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.solutions set votes = votes + 1, points = points + 2 where id = new.solution_id;
  else
    update public.solutions set votes = votes - 1, points = points - 2 where id = old.solution_id;
  end if;
  return null;
end $$;

create trigger votes_score after insert or delete on public.votes
for each row execute function public.on_vote_change();

-- The problem's author accepts (or un-accepts) one solution by someone else: +15.
create function public.accept_solution(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.solutions;
begin
  select x.* into s from public.solutions x
    join public.problems p on p.id = x.problem_id
    where x.id = target and p.author_id = auth.uid() and x.author_id <> auth.uid()
    for update of p;
  if not found then raise exception 'not allowed'; end if;
  update public.solutions set accepted = false, points = points - 15
    where problem_id = s.problem_id and accepted and id <> target;
  update public.solutions
    set accepted = not accepted, points = points + case when accepted then -15 else 15 end
    where id = target;
end $$;

revoke execute on function public.accept_solution(uuid) from public, anon;
grant execute on function public.accept_solution(uuid) to authenticated;

-- Anti-spam: daily limits per member.
create function public.enforce_daily_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  execute format('select count(*) from public.%I where author_id = $1 and created_at > now() - interval ''1 day''', tg_table_name)
    into used using new.author_id;
  if used >= tg_argv[0]::integer then raise exception 'daily limit reached'; end if;
  return new;
end $$;

create trigger problems_limit before insert on public.problems
for each row execute function public.enforce_daily_limit('10');
create trigger solutions_limit before insert on public.solutions
for each row execute function public.enforce_daily_limit('30');

-- Security: everyone can read; members can only change their own content.
-- Points, vote counts and accepted flags can only be changed by the functions above.
alter table public.profiles enable row level security;
alter table public.problems enable row level security;
alter table public.solutions enable row level security;
alter table public.votes enable row level security;

revoke all on public.profiles, public.problems, public.solutions, public.votes from anon, authenticated;
grant select on public.profiles, public.problems, public.solutions to anon, authenticated;
grant insert (title, description, category), update (title, description, category), delete
  on public.problems to authenticated;
grant insert (problem_id, body), update (body), delete on public.solutions to authenticated;
grant select, insert (solution_id), delete on public.votes to authenticated;

create policy "read profiles" on public.profiles for select using (true);
create policy "read problems" on public.problems for select using (true);
create policy "read solutions" on public.solutions for select using (true);

create policy "add own problem" on public.problems for insert to authenticated
  with check ((select auth.uid()) = author_id);
create policy "edit own problem" on public.problems for update to authenticated
  using ((select auth.uid()) = author_id) with check ((select auth.uid()) = author_id);
-- A problem cannot be deleted once other people have answered it.
create policy "delete own problem" on public.problems for delete to authenticated
  using ((select auth.uid()) = author_id and not exists (
    select 1 from public.solutions s where s.problem_id = problems.id and s.author_id <> problems.author_id));

create policy "add own solution" on public.solutions for insert to authenticated
  with check ((select auth.uid()) = author_id);
create policy "edit own solution" on public.solutions for update to authenticated
  using ((select auth.uid()) = author_id) with check ((select auth.uid()) = author_id);
create policy "delete own solution" on public.solutions for delete to authenticated
  using ((select auth.uid()) = author_id);

create policy "read own votes" on public.votes for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "vote for others" on public.votes for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.solutions s where s.id = solution_id and s.author_id <> (select auth.uid())));
create policy "remove own vote" on public.votes for delete to authenticated
  using ((select auth.uid()) = user_id);
