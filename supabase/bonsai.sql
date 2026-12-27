-- Bonsai avatar decoration, unlocked at level 10. Run once, after streaks-chests.sql.
insert into public.collectibles (id, kind, name, rarity, rule, level, sort, description) values
  ('bonsai', 'frame', 'Bonsai', 'epic', 'level', 10, 4, 'A blossom tree around your picture. Reach level 10.');
-- members who are already there (the owner receives it automatically)
select public.unlock(id, 'bonsai') from public.profiles where greatest(level, max_level) >= 10;
