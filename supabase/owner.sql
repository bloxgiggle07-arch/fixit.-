-- Site owner: can remove any problem, solution or photo, and handle reports.
-- Members have no write access to profiles, so nobody can give themselves this role.
alter table public.profiles add column is_owner boolean not null default false;

create function public.is_owner() returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_owner)
$$;
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

create policy "owner deletes any problem" on public.problems for delete to authenticated
  using ((select public.is_owner()));
create policy "owner deletes any solution" on public.solutions for delete to authenticated
  using ((select public.is_owner()));

grant select, delete on public.reports to authenticated;
create policy "owner reads reports" on public.reports for select to authenticated
  using ((select public.is_owner()));
create policy "owner dismisses reports" on public.reports for delete to authenticated
  using ((select public.is_owner()));

create policy "owner sees any problem photo" on storage.objects for select to authenticated
  using (bucket_id = 'problem-images' and (select public.is_owner()));
create policy "owner removes any problem photo" on storage.objects for delete to authenticated
  using (bucket_id = 'problem-images' and (select public.is_owner()));
