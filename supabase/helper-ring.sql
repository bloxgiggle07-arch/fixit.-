-- Glitch Ring: an avatar decoration for Trusted Helpers and the owner only. Run once, after owner-unlock.sql.

alter table public.collectibles drop constraint collectibles_rule_check;
alter table public.collectibles add constraint collectibles_rule_check
  check (rule in ('level','badge','weekly','season','grant','helper'));
-- the owner receives new items automatically
insert into public.collectibles (id, kind, name, rarity, rule, sort, description) values
  ('glitch', 'frame', 'Glitch Ring', 'epic', 'helper', 12, 'For Trusted Helpers and the owner only.');

create function public.on_helper() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_trusted then
    perform public.unlock(new.id, 'glitch');
  elsif not new.is_owner then
    delete from public.user_collectibles where user_id = new.id and item_id = 'glitch';
    update public.profiles set frame = nullif(frame, 'glitch'), favourites = array_remove(favourites, 'glitch')
      where id = new.id;
  end if;
  return null;
end $$;
create trigger helper_ring after update of is_trusted on public.profiles
  for each row when (new.is_trusted is distinct from old.is_trusted) execute function public.on_helper();
revoke execute on function public.on_helper() from public, anon, authenticated;

select public.unlock(id, 'glitch') from public.profiles where is_trusted or is_owner;
