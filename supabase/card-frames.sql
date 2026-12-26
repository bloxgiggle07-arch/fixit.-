-- Profile card frames, starting with the Jade Dragon. Run once, after helper-ring.sql.

alter table public.collectibles drop constraint collectibles_kind_check;
alter table public.collectibles add constraint collectibles_kind_check check (kind in ('card','frame','decoration','badge'));
alter table public.profiles add column card_frame text;
grant update (card_frame) on public.profiles to authenticated;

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
  if new.card_frame is distinct from old.card_frame and new.card_frame is not null and not exists (
      select 1 from public.user_collectibles u join public.collectibles c on c.id = u.item_id
      where u.user_id = new.id and c.id = new.card_frame and c.kind = 'card') then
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

create or replace function public.grant_collectible(target uuid, item text, value boolean) returns void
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
    update public.profiles set card_frame = null where id = target and card_frame = item;
    update public.profiles set favourites = array_remove(favourites, item) where id = target;
  end if;
  perform public.log_admin(case when value then 'Granted a special frame' else 'Removed a special frame' end, target, title);
end $$;

-- the owner receives new items automatically and can grant this one to others
insert into public.collectibles (id, kind, name, rarity, rule, sort, description) values
  ('dragon', 'card', 'Jade Dragon', 'mythic', 'grant', 0, 'A dragon around your profile card. Awarded by the FIXIT owner.');
