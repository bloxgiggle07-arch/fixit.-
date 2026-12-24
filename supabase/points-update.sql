create or replace function public.on_problem_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set reputation = reputation + 1 where id = new.author_id;
  else
    update public.profiles set reputation = reputation - 1 where id = old.author_id;
  end if;
  return null;
end $$;

create or replace function public.score_solution() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.points := 0;
  return new;
end $$;

create or replace function public.on_vote_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.solutions set votes = votes + 1 where id = new.solution_id;
  else
    update public.solutions set votes = votes - 1 where id = old.solution_id;
  end if;
  return null;
end $$;

create or replace function public.accept_solution(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s public.solutions;
begin
  select x.* into s from public.solutions x
    join public.problems p on p.id = x.problem_id
    where x.id = target and p.author_id = auth.uid() and x.author_id <> auth.uid()
    for update of p;
  if not found then raise exception 'not allowed'; end if;
  update public.solutions set accepted = false, points = 0
    where problem_id = s.problem_id and accepted and id <> target;
  update public.solutions
    set accepted = not accepted, points = case when accepted then 0 else 2 end
    where id = target;
end $$;

-- Recalculate the points already earned.
update public.solutions set points = case when accepted then 2 else 0 end where true;
update public.profiles u set reputation =
  (select count(*) from public.problems p where p.author_id = u.id)
  + 2 * (select count(*) from public.solutions s where s.author_id = u.id and s.accepted)
where true;
