-- Members can report a problem. Only the site owner (Supabase dashboard) can read reports.
create table public.reports (
  problem_id uuid not null references public.problems (id) on delete cascade,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (problem_id, reporter_id)
);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant insert (problem_id) on public.reports to authenticated;
create policy "report as yourself" on public.reports for insert to authenticated
  with check ((select auth.uid()) = reporter_id);
