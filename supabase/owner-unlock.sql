-- The owner account has every collectible, theme and level. Run once, after profiles.sql.

create function public.unlock_everything(who uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_collectibles (user_id, item_id) select who, id from public.collectibles on conflict do nothing;
  -- enough XP for level 100
  insert into public.xp_events (user_id, amount, reason, ref)
    select id, 50490 - xp, 'Owner access', 'owner' from public.profiles where id = who and xp < 50490
    on conflict do nothing;
  update public.profiles set is_trusted = true where id = who;
  -- no flood of "you unlocked" notices for this
  delete from public.notifications where user_id = who and type in ('level_up', 'reward') and created_at = now();
end $$;

create function public.on_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.unlock_everything(new.id);
  return null;
end $$;
create trigger owner_unlock after update of is_owner on public.profiles
  for each row when (new.is_owner and not old.is_owner) execute function public.on_owner();

-- collectibles added later go to the owner too
create function public.on_new_collectible() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.user_collectibles (user_id, item_id)
    select id, new.id from public.profiles where is_owner on conflict do nothing;
  return null;
end $$;
create trigger collectibles_owner after insert on public.collectibles
  for each row execute function public.on_new_collectible();

-- same checks as before, except that no theme is locked for the owner
create or replace function public.check_cosmetics() returns trigger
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
  if new.theme is distinct from old.theme and not new.is_owner and (
      (new.theme = 'aurora' and not exists (select 1 from public.achievements where user_id = new.id and badge = 'Problem Solver'))
      or (new.theme = 'dragonfire' and not exists (select 1 from public.achievements where user_id = new.id and badge = 'Rising Star'))) then
    raise exception 'locked item';
  end if;
  return new;
end $$;

revoke execute on function public.unlock_everything(uuid), public.on_owner(), public.on_new_collectible()
  from public, anon, authenticated;

select public.unlock_everything(id) from public.profiles where is_owner;
