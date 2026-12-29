-- FIXIT community servers. Only adds things; no existing data is removed.
-- Run once, after bonsai.sql.
--
-- Permission bits: 1 view, 2 send, 4 history, 8 attach, 16 react, 32 threads, 64 manage messages,
-- 128 manage channel, 256 connect voice, 512 speak, 1024 manage server, 2048 manage roles, 4096 kick,
-- 8192 ban, 16384 timeout, 32768 reports and logs, 65536 manage invites, 131072 create invite,
-- 262144 emojis, 524288 events, 1048576 approve members.

create schema fx;  -- private helpers; not exposed through the API
grant usage on schema fx to anon, authenticated;

-- ===== Tables ===========================================================
create table public.servers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 50),
  description text not null default '' check (char_length(description) <= 300),
  category text not null default 'community' check (category in ('community','help','study','tech','gaming','creative','music','other')),
  icon_path text, banner_path text,
  is_public boolean not null default true,
  featured boolean not null default false,
  join_approval boolean not null default false,
  require_verification boolean not null default false,
  verify_rules text not null default '' check (char_length(verify_rules) <= 1000),
  verify_min_days int not null default 0 check (verify_min_days between 0 and 365),
  verify_staff boolean not null default false,
  verify_role_id uuid,
  welcome_enabled boolean not null default true,
  welcome_message text not null default 'Welcome {user} to {server}! You are member #{count}.' check (char_length(welcome_message) between 1 and 500),
  welcome_channel_id uuid,
  member_count int not null default 0,
  xp int not null default 0,
  level int generated always as (floor(sqrt(xp / 100.0))::int) stored,
  created_at timestamptz not null default now()
);
create index servers_owner_idx on public.servers (owner_id);
create index servers_public_idx on public.servers (member_count desc) where is_public;

create table public.server_members (
  server_id uuid not null references public.servers (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  verified boolean not null default true,
  timeout_until timestamptz,
  xp int not null default 0,
  xp_day date, xp_today int not null default 0, xp_at timestamptz,
  messages int not null default 0,
  primary key (server_id, user_id)
);
create index server_members_user_idx on public.server_members (user_id);

create table public.server_roles (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 32),
  color text not null default '#9db8ab' check (color ~ '^#[0-9a-fA-F]{6}$'),
  position int not null check (position between 0 and 1000),
  perms int not null default 0 check (perms >= 0 and perms <= 2097151),
  kind text not null default 'custom' check (kind in ('owner','admin','moderator','member','custom'))
);
create index server_roles_server_idx on public.server_roles (server_id, position desc);

create table public.member_roles (
  server_id uuid not null,
  user_id uuid not null,
  role_id uuid not null references public.server_roles (id) on delete cascade,
  primary key (server_id, user_id, role_id),
  foreign key (server_id, user_id) references public.server_members (server_id, user_id) on delete cascade
);

create table public.server_categories (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 32),
  position int not null default 0
);
create index server_categories_idx on public.server_categories (server_id);

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers (id) on delete cascade,
  category_id uuid references public.server_categories (id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 32),
  type text not null default 'text' check (type in ('text','voice','announcement')),
  description text not null default '' check (char_length(description) <= 200),
  is_private boolean not null default false,
  slowmode int not null default 0 check (slowmode between 0 and 21600),
  position int not null default 0,
  last_message_at timestamptz,
  created_at timestamptz not null default now()
);
create index channels_server_idx on public.channels (server_id);

create table public.channel_overrides (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels (id) on delete cascade,
  role_id uuid references public.server_roles (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  allow int not null default 0 check (allow between 0 and 1023),
  deny int not null default 0 check (deny between 0 and 1023),
  check ((role_id is null) <> (user_id is null)),
  unique nulls not distinct (channel_id, role_id, user_id)
);

create table public.server_emojis (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers (id) on delete cascade,
  name text not null check (name ~ '^[a-z0-9_]{2,24}$'),
  kind text not null default 'emoji' check (kind in ('emoji','sticker')),
  collection text not null default '' check (char_length(collection) <= 32),
  path text not null,
  uploaded_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (server_id, kind, name)
);

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  root_id uuid not null unique,
  name text not null check (char_length(trim(name)) between 1 and 60),
  closed boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  reply_count int not null default 0,
  last_reply_at timestamptz not null default now()
);
create index threads_channel_idx on public.threads (channel_id, last_reply_at desc);

create table public.channel_messages (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  thread_id uuid references public.threads (id) on delete cascade,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  kind text not null default 'user' check (kind in ('user','welcome','poll')),
  body text not null default '' check (char_length(body) <= 4000),
  reply_to uuid references public.channel_messages (id) on delete set null,
  attachments jsonb not null default '[]',
  sticker_id uuid references public.server_emojis (id) on delete set null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index channel_messages_idx on public.channel_messages (channel_id, created_at desc);
create index channel_messages_thread_idx on public.channel_messages (thread_id, created_at) where thread_id is not null;
create index channel_messages_author_idx on public.channel_messages (author_id, created_at desc);
create index channel_messages_server_idx on public.channel_messages (server_id, created_at desc);
alter table public.threads add foreign key (root_id) references public.channel_messages (id) on delete cascade;

create table public.message_history (
  id bigint generated always as identity primary key,
  message_id uuid not null,
  server_id uuid not null references public.servers (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('edit','delete')),
  body text not null default '',
  attachments jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index message_history_idx on public.message_history (server_id, created_at desc);

create table public.reactions (
  message_id uuid not null references public.channel_messages (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 40),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create index reactions_channel_idx on public.reactions (channel_id);

create table public.reads (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_id uuid not null,
  read_at timestamptz not null default now(),
  primary key (user_id, target_id)
);

create table public.invites (
  code text primary key check (code ~ '^[A-Za-z0-9_-]{4,32}$'),
  server_id uuid not null references public.servers (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  expires_at timestamptz,
  max_uses int check (max_uses between 1 and 10000),
  uses int not null default 0,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);
create index invites_server_idx on public.invites (server_id);

create table public.invite_uses (
  code text not null references public.invites (code) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  used_at timestamptz not null default now(),
  primary key (code, user_id)
);

create table public.join_requests (
  server_id uuid not null references public.servers (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  code text,
  created_at timestamptz not null default now(),
  primary key (server_id, user_id)
);

create table public.server_bans (
  server_id uuid not null references public.servers (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 200),
  banned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (server_id, user_id)
);

create table public.server_reports (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid references public.profiles (id) on delete cascade,
  message_id uuid,
  channel_id uuid references public.channels (id) on delete cascade,
  snapshot text not null default '',
  reason text not null check (char_length(trim(reason)) between 3 and 500),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index server_reports_idx on public.server_reports (server_id, created_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  server_id uuid not null references public.servers (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  target_id uuid references public.profiles (id) on delete set null,
  action text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index audit_log_idx on public.audit_log (server_id, created_at desc);

create table public.polls (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null unique references public.channel_messages (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  question text not null check (char_length(trim(question)) between 1 and 200),
  options text[] not null check (cardinality(options) between 2 and 10),
  multiple boolean not null default false,
  closes_at timestamptz
);
create table public.poll_votes (
  poll_id uuid not null references public.polls (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  choice int not null,
  primary key (poll_id, user_id, choice)
);

create table public.server_events (
  id uuid primary key default gen_random_uuid(),
  server_id uuid not null references public.servers (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 500),
  starts_at timestamptz not null,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  reminded boolean not null default false,
  created_at timestamptz not null default now()
);
create index server_events_idx on public.server_events (server_id, starts_at);
create table public.event_rsvps (
  event_id uuid not null references public.server_events (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status text not null default 'going' check (status in ('going','maybe')),
  primary key (event_id, user_id)
);

create table public.voice_sessions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  muted boolean not null default false,
  deafened boolean not null default false,
  can_speak boolean not null default true,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index voice_sessions_channel_idx on public.voice_sessions (channel_id);

-- Call set-up messages between two people in the same voice channel. Short lived.
create table public.voice_signals (
  id bigint generated always as identity primary key,
  channel_id uuid not null references public.channels (id) on delete cascade,
  from_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  payload jsonb not null check (pg_column_size(payload) < 20000),
  created_at timestamptz not null default now()
);
create index voice_signals_to_idx on public.voice_signals (to_id, id);

-- ===== Notifications ====================================================
alter table public.notifications add column server_id uuid references public.servers (id) on delete cascade;
alter table public.notifications add column link text;
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in
  ('reply','vote','accepted','mention','follow','follow_request','follow_accepted','level_up','reward',
   'server_mention','announcement','event_reminder','join_approved'));

-- The inbox shows a label for files and deleted messages.
create or replace function public.inbox()
returns table (other_id uuid, username text, avatar_path text, body text, sent_by_me boolean, created_at timestamptz, unread bigint)
language plpgsql security invoker set search_path = '' stable as $$
#variable_conflict use_column
begin
  return query
  with mine as (
    select case when m.sender_id = auth.uid() then m.recipient_id else m.sender_id end as other_id,
      case when (to_jsonb(m)->>'deleted_at') is not null then 'Message deleted' when m.body = '' then '📎 File' else m.body end as body,
      m.sender_id = auth.uid() as sent_by_me, m.created_at, (m.recipient_id = auth.uid() and m.read_at is null) as is_unread
    from public.messages m where auth.uid() in (m.sender_id, m.recipient_id)
  ), latest as (
    select distinct on (other_id) other_id, body, sent_by_me, created_at from mine order by other_id, created_at desc
  )
  select l.other_id, p.username, p.avatar_path, l.body, l.sent_by_me, l.created_at,
    (select count(*) from mine x where x.other_id = l.other_id and x.is_unread)
  from latest l join public.profiles p on p.id = l.other_id
  order by l.created_at desc limit 100;
end $$;

-- ===== Who may do what ==================================================
create function fx.role_bits(s uuid, u uuid) returns int
language sql security definer set search_path = '' stable as $$
  select coalesce(bit_or(r.perms), 0) from public.server_roles r
  where r.server_id = s and (r.kind = 'member' or exists (
    select 1 from public.member_roles m where m.server_id = s and m.user_id = u and m.role_id = r.id))
$$;

-- Server-wide permissions of the signed-in user. 0 = not a member, or not yet verified.
create function fx.perms(s uuid) returns int
language plpgsql security definer set search_path = '' stable as $$
declare m public.server_members; owner uuid; verify boolean; p int;
begin
  select * into m from public.server_members where server_id = s and user_id = auth.uid();
  if not found then return 0; end if;
  select owner_id, require_verification into owner, verify from public.servers where id = s;
  if owner = m.user_id then p := 2097151;
  else
    if verify and not m.verified then return 0; end if;
    p := fx.role_bits(s, m.user_id);
    if m.timeout_until > now() then p := p & 5; end if;  -- view and history only
  end if;
  if not public.is_active() then p := p & 5; end if;
  return p;
end $$;

create function fx.channel_perms(c uuid) returns int
language plpgsql security definer set search_path = '' stable as $$
declare ch public.channels; m public.server_members; p int; a int; d int;
begin
  select * into ch from public.channels where id = c;
  if not found then return 0; end if;
  p := fx.perms(ch.server_id);
  if p = 0 then return 0; end if;
  if p & 1024 = 0 then
    if ch.is_private then p := p & ~1; end if;
    select coalesce(bit_or(o.allow), 0), coalesce(bit_or(o.deny), 0) into a, d
      from public.channel_overrides o join public.server_roles r on r.id = o.role_id
      where o.channel_id = c and r.kind = 'member';
    p := (p & ~d) | a;
    select coalesce(bit_or(o.allow), 0), coalesce(bit_or(o.deny), 0) into a, d
      from public.channel_overrides o join public.member_roles mr on mr.role_id = o.role_id
      where o.channel_id = c and mr.user_id = auth.uid() and mr.server_id = ch.server_id;
    p := (p & ~d) | a;
    select coalesce(bit_or(o.allow), 0), coalesce(bit_or(o.deny), 0) into a, d
      from public.channel_overrides o where o.channel_id = c and o.user_id = auth.uid();
    p := (p & ~d) | a;
    select * into m from public.server_members where server_id = ch.server_id and user_id = auth.uid();
    if m.timeout_until > now() or not public.is_active() then p := p & 5; end if;
  end if;
  if p & 1 = 0 then return 0; end if;
  if ch.type = 'announcement' and p & 192 = 0 then p := p & ~(2 | 32); end if;
  return p;
end $$;

create function fx.can(c uuid, need int) returns boolean
language sql security definer set search_path = '' stable as $$ select fx.channel_perms(c) & need <> 0 $$;
create function fx.has(s uuid, need int) returns boolean
language sql security definer set search_path = '' stable as $$ select fx.perms(s) & need <> 0 $$;
create function fx.is_member(s uuid) returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.server_members where server_id = s and user_id = auth.uid())
$$;
create function fx.verified_member(s uuid) returns boolean
language sql security definer set search_path = '' stable as $$ select fx.perms(s) <> 0 $$;

-- Channels this user may see / read back. Evaluated once per query by row security.
create function fx.channels_with(need int) returns uuid[]
language sql security definer set search_path = '' stable as $$
  select coalesce(array_agg(c.id), '{}') from public.channels c
  join public.server_members m on m.server_id = c.server_id and m.user_id = auth.uid()
  where fx.channel_perms(c.id) & need = need
$$;

-- Highest role position; the owner is above everyone.
create function fx.rank(s uuid, u uuid) returns int
language sql security definer set search_path = '' stable as $$
  select case when exists (select 1 from public.servers where id = s and owner_id = u) then 1000
    else coalesce((select max(r.position) from public.member_roles m join public.server_roles r on r.id = m.role_id
      where m.server_id = s and m.user_id = u), 0) end
$$;

create function fx.log(s uuid, action text, target uuid default null, detail text default '') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (server_id, actor_id, target_id, action, detail)
  values (s, auth.uid(), target, action, left(detail, 300))
$$;
revoke execute on function fx.log from public;

-- ===== Creating, joining, leaving =======================================
create function public.create_server(p_name text, p_description text, p_category text, p_public boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s uuid; cat uuid; vcat uuid; ch uuid; me uuid := auth.uid();
begin
  if me is null or not public.is_active() then raise exception 'not allowed'; end if;
  if (select count(*) from public.servers where owner_id = me) >= 5 then raise exception 'server limit reached'; end if;
  insert into public.servers (owner_id, name, description, category, is_public)
  values (me, trim(p_name), trim(coalesce(p_description, '')), p_category, p_public) returning id into s;
  insert into public.server_roles (server_id, name, color, position, perms, kind) values
    (s, 'Owner', '#e8c36a', 1000, 2097151, 'owner'),
    (s, 'Admin', '#f87171', 900, 2097151, 'admin'),
    (s, 'Moderator', '#34d399', 500, 1233791, 'moderator'),
    (s, 'Member', '#9db8ab', 0, 131903, 'member');
  insert into public.server_categories (server_id, name, position) values (s, 'Text channels', 0) returning id into cat;
  insert into public.server_categories (server_id, name, position) values (s, 'Voice channels', 1) returning id into vcat;
  insert into public.channels (server_id, category_id, name, type, position) values (s, cat, 'announcements', 'announcement', 0);
  insert into public.channels (server_id, category_id, name, type, position) values (s, cat, 'general', 'text', 1) returning id into ch;
  insert into public.channels (server_id, category_id, name, type, position) values (s, vcat, 'lounge', 'voice', 0);
  update public.servers set welcome_channel_id = ch where id = s;
  insert into public.server_members (server_id, user_id) values (s, me);
  insert into public.member_roles select s, me, id from public.server_roles where server_id = s and kind = 'owner';
  perform fx.log(s, 'server_created');
  return s;
end $$;

create function fx.add_member(s uuid, u uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare srv public.servers;
begin
  select * into srv from public.servers where id = s;
  insert into public.server_members (server_id, user_id, verified) values (s, u, not srv.require_verification)
  on conflict do nothing;
  if not found then return; end if;
  delete from public.join_requests where server_id = s and user_id = u;
  if srv.welcome_enabled and srv.welcome_channel_id is not null
     and exists (select 1 from public.channels where id = srv.welcome_channel_id and server_id = s and type <> 'voice')
     -- leaving and rejoining does not post again
     and not exists (select 1 from public.channel_messages where server_id = s and author_id = u and kind = 'welcome') then
    insert into public.channel_messages (server_id, channel_id, author_id, kind, body)
    select s, srv.welcome_channel_id, u, 'welcome', left(replace(replace(replace(srv.welcome_message,
      '{user}', '@' || p.username), '{server}', srv.name), '{count}', (srv.member_count + 1)::text), 4000)
    from public.profiles p where p.id = u;
  end if;
end $$;
revoke execute on function fx.add_member from public;

-- Returns 'joined', 'requested' or 'member'.
create function public.join_server(s uuid, invite text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare srv public.servers; inv public.invites; me uuid := auth.uid();
begin
  if me is null or not public.is_active() then raise exception 'not allowed'; end if;
  if exists (select 1 from public.server_bans where server_id = s and user_id = me) then raise exception 'banned'; end if;
  select * into srv from public.servers where id = s;
  if not found then raise exception 'not found'; end if;
  if fx.is_member(s) then return 'member'; end if;
  if (select count(*) from public.server_members where user_id = me) >= 100 then raise exception 'too many servers'; end if;
  if invite is not null then
    select * into inv from public.invites where code = invite and server_id = s for update;
    if not found or inv.revoked or inv.expires_at < now() or inv.uses >= inv.max_uses then
      raise exception 'invite not valid';
    end if;
    insert into public.invite_uses (code, user_id) values (inv.code, me) on conflict do nothing;
    if found then update public.invites set uses = uses + 1 where code = inv.code; end if;
  elsif not srv.is_public then
    raise exception 'invite required';
  end if;
  if srv.join_approval then
    insert into public.join_requests (server_id, user_id, code) values (s, me, invite) on conflict do nothing;
    return 'requested';
  end if;
  perform fx.add_member(s, me);
  return 'joined';
end $$;

create function public.invite_info(invite text) returns jsonb
language sql security definer set search_path = '' stable as $$
  select jsonb_build_object('server_id', s.id, 'name', s.name, 'description', s.description, 'icon_path', s.icon_path,
    'member_count', s.member_count, 'approval', s.join_approval,
    'valid', not i.revoked and coalesce(i.expires_at > now(), true) and coalesce(i.uses < i.max_uses, true))
  from public.invites i join public.servers s on s.id = i.server_id where i.code = invite
$$;

create function public.create_invite(s uuid, custom text default null, hours int default null, uses_limit int default null) returns text
language plpgsql security definer set search_path = '' as $$
declare c text := nullif(trim(coalesce(custom, '')), '');
begin
  if not fx.has(s, 131072) then raise exception 'not allowed'; end if;
  if c is not null and not fx.has(s, 65536) then raise exception 'not allowed'; end if;
  if hours is not null and hours not between 1 and 720 then raise exception 'bad expiry'; end if;
  if (select count(*) from public.invites where server_id = s and created_by = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'daily limit reached';
  end if;
  c := coalesce(c, substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.invites (code, server_id, created_by, expires_at, max_uses)
  values (c, s, auth.uid(), now() + hours * interval '1 hour', uses_limit);
  perform fx.log(s, 'invite_created', null, c);
  return c;
end $$;

create function public.revoke_invite(invite text) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.invites;
begin
  select * into i from public.invites where code = invite;
  if not found or not (fx.has(i.server_id, 65536) or (i.created_by = auth.uid() and fx.has(i.server_id, 1))) then
    raise exception 'not allowed';
  end if;
  update public.invites set revoked = true where code = invite;
  perform fx.log(i.server_id, 'invite_revoked', null, invite);
end $$;

create function public.decide_request(s uuid, u uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not fx.has(s, 1048576) then raise exception 'not allowed'; end if;
  delete from public.join_requests where server_id = s and user_id = u;
  if not found then raise exception 'no request'; end if;
  if accept then
    perform fx.add_member(s, u);
    insert into public.notifications (user_id, actor_id, type, detail, server_id)
    select u, auth.uid(), 'join_approved', name, s from public.servers where id = s
    on conflict do nothing;
  end if;
  perform fx.log(s, case when accept then 'request_accepted' else 'request_declined' end, u);
end $$;

create function public.leave_server(s uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.servers where id = s and owner_id = auth.uid()) then
    raise exception 'owner cannot leave';
  end if;
  delete from public.server_members where server_id = s and user_id = auth.uid();
  delete from public.join_requests where server_id = s and user_id = auth.uid();
  delete from public.voice_sessions v using public.channels c where v.user_id = auth.uid() and v.channel_id = c.id and c.server_id = s;
end $$;

-- The owner (or the FIXIT site owner, for abuse) can delete a server.
create function public.delete_server(s uuid, confirm_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.servers where id = s and (owner_id = auth.uid() or public.is_owner()) and name = confirm_name;
  if not found then raise exception 'not allowed'; end if;
end $$;

create function public.feature_server(s uuid, on_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'not allowed'; end if;
  update public.servers set featured = on_ where id = s;
end $$;

-- ===== Verification =====================================================
create function public.verify_me(s uuid, accept boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare srv public.servers;
begin
  select * into srv from public.servers where id = s;
  if not exists (select 1 from public.server_members where server_id = s and user_id = auth.uid() and not verified) then
    raise exception 'not allowed';
  end if;
  if srv.verify_rules <> '' and not accept then return 'accept the rules first'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and created_at > now() - srv.verify_min_days * interval '1 day') then
    return 'account too new';
  end if;
  if srv.verify_staff then return 'waiting for staff'; end if;
  perform fx.verify(s, auth.uid());
  return 'verified';
end $$;

create function fx.verify(s uuid, u uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.server_members set verified = true where server_id = s and user_id = u;
  insert into public.member_roles (server_id, user_id, role_id)
  select s, u, r.id from public.servers v join public.server_roles r on r.id = v.verify_role_id and r.server_id = s
  where v.id = s and r.kind = 'custom' on conflict do nothing;
end $$;
revoke execute on function fx.verify from public;

create function public.approve_member(s uuid, u uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not fx.has(s, 1048576) then raise exception 'not allowed'; end if;
  perform fx.verify(s, u);
  perform fx.log(s, 'member_verified', u);
end $$;

-- ===== Roles ============================================================
create function public.save_role(s uuid, r uuid, p_name text, p_color text, p_perms int, p_position int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare mine int; rank int; old public.server_roles; new_id uuid;
begin
  if not fx.has(s, 2048) then raise exception 'not allowed'; end if;
  mine := fx.perms(s); rank := fx.rank(s, auth.uid());
  if r is not null then
    select * into old from public.server_roles where id = r and server_id = s;
    if not found or old.kind = 'owner' or (old.position >= rank) then raise exception 'role is above yours'; end if;
  end if;
  -- You can only hand out permissions you have, and only below your own role.
  if (p_perms & ~(mine | coalesce(old.perms, 0))) <> 0 then raise exception 'you do not have that permission'; end if;
  if old.kind = 'member' then
    if p_perms & ~132927 <> 0 then raise exception 'too powerful for everyone'; end if;
    p_position := 0;
  elsif p_position < 1 or p_position >= least(rank, 999) then
    raise exception 'role position must be below yours';
  end if;
  if r is null then
    if (select count(*) from public.server_roles where server_id = s) >= 30 then raise exception 'role limit reached'; end if;
    insert into public.server_roles (server_id, name, color, perms, position)
    values (s, trim(p_name), p_color, p_perms, p_position) returning id into new_id;
  else
    update public.server_roles set name = case when old.kind = 'member' then name else trim(p_name) end,
      color = p_color, perms = p_perms, position = p_position where id = r;
    new_id := r;
  end if;
  perform fx.log(s, case when r is null then 'role_created' else 'role_updated' end, null, p_name);
  return new_id;
end $$;

create function public.delete_role(r uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.server_roles;
begin
  select * into x from public.server_roles where id = r;
  if not found or x.kind in ('owner','member') or not fx.has(x.server_id, 2048) or x.position >= fx.rank(x.server_id, auth.uid()) then
    raise exception 'not allowed';
  end if;
  delete from public.server_roles where id = r;
  perform fx.log(x.server_id, 'role_deleted', null, x.name);
end $$;

create function public.set_role(s uuid, u uuid, r uuid, on_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.server_roles; rank int;
begin
  select * into x from public.server_roles where id = r and server_id = s;
  rank := fx.rank(s, auth.uid());
  if x.id is null or x.kind in ('owner','member') or not fx.has(s, 2048) or x.position >= rank
     or (u <> auth.uid() and fx.rank(s, u) >= rank)
     or (on_ and x.perms & ~fx.perms(s) <> 0) then
    raise exception 'not allowed';
  end if;
  if on_ then
    insert into public.member_roles (server_id, user_id, role_id) values (s, u, r) on conflict do nothing;
  else
    delete from public.member_roles where server_id = s and user_id = u and role_id = r;
  end if;
  perform fx.log(s, case when on_ then 'role_given' else 'role_removed' end, u, x.name);
end $$;

-- ===== Moderation =======================================================
create function public.moderate(s uuid, u uuid, action text, reason text default '', minutes int default 0) returns void
language plpgsql security definer set search_path = '' as $$
declare need int;
begin
  need := case action when 'kick' then 4096 when 'ban' then 8192 when 'unban' then 8192 when 'timeout' then 16384 when 'untimeout' then 16384 end;
  if need is null or not fx.has(s, need) or u = auth.uid() then raise exception 'not allowed'; end if;
  if action <> 'unban' and fx.rank(s, u) >= fx.rank(s, auth.uid()) then raise exception 'member is above you'; end if;
  if action in ('kick','ban') then
    delete from public.server_members where server_id = s and user_id = u;
    delete from public.join_requests where server_id = s and user_id = u;
    delete from public.voice_sessions v using public.channels c where v.user_id = u and v.channel_id = c.id and c.server_id = s;
  end if;
  if action = 'ban' then
    insert into public.server_bans (server_id, user_id, reason, banned_by) values (s, u, left(reason, 200), auth.uid())
    on conflict (server_id, user_id) do update set reason = excluded.reason;
  elsif action = 'unban' then
    delete from public.server_bans where server_id = s and user_id = u;
  elsif action = 'timeout' then
    if minutes not between 1 and 40320 then raise exception 'bad duration'; end if;
    update public.server_members set timeout_until = now() + minutes * interval '1 minute' where server_id = s and user_id = u;
    delete from public.voice_sessions v using public.channels c where v.user_id = u and v.channel_id = c.id and c.server_id = s;
  elsif action = 'untimeout' then
    update public.server_members set timeout_until = null where server_id = s and user_id = u;
  end if;
  perform fx.log(s, action, u, case when action = 'timeout' then minutes || ' min ' else '' end || coalesce(reason, ''));
end $$;

create function public.report_in_server(s uuid, why text, target uuid default null, msg uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.channel_messages;
begin
  if not fx.verified_member(s) or not public.is_active() then raise exception 'not allowed'; end if;
  if (select count(*) from public.server_reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 15 then
    raise exception 'daily limit reached';
  end if;
  if msg is not null then
    select * into m from public.channel_messages where id = msg and server_id = s and deleted_at is null;
    if not found or not fx.can(m.channel_id, 1) then raise exception 'not allowed'; end if;
    target := m.author_id;
  elsif not exists (select 1 from public.server_members where server_id = s and user_id = target) then
    raise exception 'not allowed';
  end if;
  insert into public.server_reports (server_id, reporter_id, target_id, message_id, channel_id, snapshot, reason)
  values (s, auth.uid(), target, msg, m.channel_id, coalesce(left(m.body, 500), ''), trim(why));
end $$;

create function public.resolve_server_report(r uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  select server_id into s from public.server_reports where id = r;
  if s is null or not fx.has(s, 32768) then raise exception 'not allowed'; end if;
  update public.server_reports set resolved_at = now(), resolved_by = auth.uid() where id = r;
  perform fx.log(s, 'report_resolved');
end $$;

-- ===== Messages =========================================================
-- Checks every new message: permissions, attachments, slow mode, spam.
create function fx.before_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare ch public.channels; p int; t public.threads; a jsonb; wait int; last_at timestamptz;
begin
  if pg_trigger_depth() > 1 or new.kind <> 'user' or auth.uid() is null then
    update public.channels set last_message_at = now() where id = new.channel_id;
    return new;
  end if;
  select * into ch from public.channels where id = new.channel_id;
  if ch.type = 'voice' then raise exception 'not a text channel'; end if;
  p := fx.channel_perms(new.channel_id);
  new.server_id := ch.server_id;
  new.author_id := auth.uid();
  new.created_at := now();
  if new.thread_id is null then
    if p & 2 = 0 then raise exception 'you cannot send messages here'; end if;
  else
    select * into t from public.threads where id = new.thread_id and channel_id = new.channel_id;
    if not found or t.closed then raise exception 'thread is closed'; end if;
    -- announcement channels allow replies in threads for people who may create threads elsewhere
    if p & 2 = 0 and not (ch.type = 'announcement' and p & 1 <> 0 and fx.perms(ch.server_id) & 2 <> 0) then
      raise exception 'you cannot send messages here';
    end if;
  end if;
  if new.reply_to is not null and not exists (select 1 from public.channel_messages
      where id = new.reply_to and channel_id = new.channel_id) then raise exception 'bad reply'; end if;
  if jsonb_typeof(new.attachments) <> 'array' or jsonb_array_length(new.attachments) > 4 then raise exception 'too many files'; end if;
  if jsonb_array_length(new.attachments) > 0 then
    if p & 8 = 0 then raise exception 'you cannot attach files here'; end if;
    for a in select jsonb_array_elements(new.attachments) loop
      if coalesce(a->>'path', '') not like ch.server_id || '/' || ch.id || '/' || auth.uid() || '/%'
         or coalesce(a->>'path', '') like '%..%' or char_length(coalesce(a->>'name', '')) not between 1 and 120 then
        raise exception 'bad attachment';
      end if;
    end loop;
  end if;
  if new.sticker_id is not null and not exists (select 1 from public.server_emojis
      where id = new.sticker_id and server_id = ch.server_id and kind = 'sticker') then raise exception 'bad sticker'; end if;
  if trim(new.body) = '' and jsonb_array_length(new.attachments) = 0 and new.sticker_id is null then
    raise exception 'empty message';
  end if;
  -- one message at a time per member, so limits cannot be raced
  perform 1 from public.server_members where server_id = ch.server_id and user_id = auth.uid() for update;
  if (select count(*) from public.channel_messages where author_id = auth.uid() and kind <> 'welcome' and created_at > now() - interval '10 seconds') >= 8
     or (select count(*) from public.channel_messages where author_id = auth.uid() and kind <> 'welcome' and created_at > now() - interval '1 minute') >= 40 then
    raise exception 'slow down';
  end if;
  if ch.slowmode > 0 and p & 192 = 0 then
    select max(created_at) into last_at from public.channel_messages
      where channel_id = ch.id and author_id = auth.uid() and kind = 'user';
    wait := ceil(ch.slowmode - extract(epoch from clock_timestamp() - last_at));
    if wait > 0 then raise exception 'slowmode:%', wait; end if;
  end if;
  new.edited_at := null; new.deleted_at := null;
  return new;
end $$;
create trigger channel_messages_check before insert on public.channel_messages
for each row execute function fx.before_message();

-- Unread time, thread counters, XP, mentions and announcements.
create function fx.after_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m public.server_members; ch public.channels; earned boolean := false;
begin
  if new.thread_id is null then
    update public.channels set last_message_at = new.created_at where id = new.channel_id;
  else
    update public.threads set reply_count = reply_count + 1, last_reply_at = new.created_at where id = new.thread_id;
  end if;
  if new.kind <> 'user' then return null; end if;
  select * into ch from public.channels where id = new.channel_id;
  select * into m from public.server_members where server_id = new.server_id and user_id = new.author_id;
  -- XP: a real message, a minute apart, not a repeat, at most 50 a day.
  if found and char_length(trim(new.body)) >= 10
     and coalesce(m.xp_at < new.created_at - interval '60 seconds', true)
     and (m.xp_day is distinct from current_date or m.xp_today < 50)
     and not exists (select 1 from (select body from public.channel_messages
       where author_id = new.author_id and server_id = new.server_id and id <> new.id
       order by created_at desc limit 10) x where lower(trim(x.body)) = lower(trim(new.body))) then
    earned := true;
  end if;
  update public.server_members set messages = messages + 1,
    xp = xp + case when earned then 5 else 0 end,
    xp_at = case when earned then new.created_at else xp_at end,
    xp_today = case when not earned then xp_today when xp_day = current_date then xp_today + 1 else 1 end,
    xp_day = case when earned then current_date else xp_day end
  where server_id = new.server_id and user_id = new.author_id;
  if earned then update public.servers set xp = xp + 5 where id = new.server_id; end if;

  -- @mentions and announcements, only for members who can see the channel
  insert into public.notifications (user_id, actor_id, type, detail, server_id, link)
  select sm.user_id, new.author_id, case when ch.type = 'announcement' and new.thread_id is null then 'announcement' else 'server_mention' end,
    '#' || ch.name || ': ' || left(new.body, 80), new.server_id, '/s/' || new.server_id || '?c=' || ch.id || '&m=' || new.id
  from public.server_members sm join public.profiles p on p.id = sm.user_id
  where sm.server_id = new.server_id and sm.user_id <> new.author_id and sm.verified
    and ((ch.type = 'announcement' and new.thread_id is null)
      or lower(p.username) in (select lower(x[1]) from regexp_matches(new.body, '@([A-Za-z0-9_]{3,20})', 'g') x limit 10))
    and fx.sees(ch.id, sm.user_id)
    and not exists (select 1 from public.blocks b where b.blocker_id = sm.user_id and b.blocked_id = new.author_id)
  limit 500
  on conflict do nothing;
  return null;
end $$;

-- Can this other member view the channel? (same rules as fx.channel_perms, view bit only)
create function fx.sees(c uuid, u uuid) returns boolean
language plpgsql security definer set search_path = '' stable as $$
declare ch public.channels; p int; a int; d int;
begin
  select * into ch from public.channels where id = c;
  p := fx.role_bits(ch.server_id, u);
  if p & 1024 <> 0 or exists (select 1 from public.servers where id = ch.server_id and owner_id = u) then return true; end if;
  if ch.is_private then p := p & ~1; end if;
  select coalesce(bit_or(o.allow), 0), coalesce(bit_or(o.deny), 0) into a, d
    from public.channel_overrides o join public.server_roles r on r.id = o.role_id where o.channel_id = c and r.kind = 'member';
  p := (p & ~d) | a;
  select coalesce(bit_or(o.allow), 0), coalesce(bit_or(o.deny), 0) into a, d
    from public.channel_overrides o join public.member_roles mr on mr.role_id = o.role_id
    where o.channel_id = c and mr.user_id = u and mr.server_id = ch.server_id;
  p := (p & ~d) | a;
  select coalesce(bit_or(o.allow), 0), coalesce(bit_or(o.deny), 0) into a, d
    from public.channel_overrides o where o.channel_id = c and o.user_id = u;
  p := (p & ~d) | a;
  return p & 1 <> 0;
end $$;
revoke execute on function fx.sees from public;
create trigger channel_messages_after after insert on public.channel_messages
for each row execute function fx.after_message();

create function public.edit_message(m uuid, new_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.channel_messages;
begin
  select * into x from public.channel_messages where id = m for update;
  if not found or x.author_id is distinct from auth.uid() or x.kind <> 'user' or x.deleted_at is not null
     or fx.channel_perms(x.channel_id) & 1 = 0 or not fx.has(x.server_id, 2) then raise exception 'not allowed'; end if;
  if char_length(new_body) > 4000 or (trim(new_body) = '' and x.attachments = '[]' and x.sticker_id is null) then
    raise exception 'empty message';
  end if;
  if (select count(*) from public.message_history where actor_id = auth.uid() and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'slow down';
  end if;
  insert into public.message_history (message_id, server_id, channel_id, author_id, actor_id, action, body, attachments)
  values (x.id, x.server_id, x.channel_id, x.author_id, auth.uid(), 'edit', x.body, x.attachments);
  update public.channel_messages set body = new_body, edited_at = now() where id = m;
end $$;

create function public.delete_message(m uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.channel_messages; own boolean;
begin
  select * into x from public.channel_messages where id = m for update;
  if not found or x.deleted_at is not null or fx.channel_perms(x.channel_id) & 1 = 0 then raise exception 'not allowed'; end if;
  own := x.author_id = auth.uid();
  if not coalesce(own, false) and not fx.can(x.channel_id, 64) then raise exception 'not allowed'; end if;
  insert into public.message_history (message_id, server_id, channel_id, author_id, actor_id, action, body, attachments)
  values (x.id, x.server_id, x.channel_id, x.author_id, auth.uid(), 'delete', x.body, x.attachments);
  update public.channel_messages set body = '', attachments = '[]', sticker_id = null, deleted_at = now() where id = m;
  delete from public.reactions where message_id = m;
  delete from public.polls where message_id = m;
  if not coalesce(own, false) then perform fx.log(x.server_id, 'message_deleted', x.author_id); end if;
end $$;

create function public.start_thread(m uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare x public.channel_messages; t uuid;
begin
  select * into x from public.channel_messages where id = m and thread_id is null and deleted_at is null;
  if not found or not fx.can(x.channel_id, 1) then raise exception 'not allowed'; end if;
  select id into t from public.threads where root_id = m;
  if t is not null then return t; end if;
  if fx.channel_perms(x.channel_id) & 32 = 0 then raise exception 'not allowed'; end if;
  insert into public.threads (server_id, channel_id, root_id, name, created_by)
  values (x.server_id, x.channel_id, m, left(coalesce(nullif(trim(p_name), ''), 'Thread'), 60), auth.uid()) returning id into t;
  return t;
end $$;

create function public.close_thread(t uuid, close_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.threads;
begin
  select * into x from public.threads where id = t;
  if not found or not fx.can(x.channel_id, 1) or not (x.created_by = auth.uid() or fx.channel_perms(x.channel_id) & 192 <> 0) then
    raise exception 'not allowed';
  end if;
  update public.threads set closed = close_ where id = t;
end $$;

create function public.react(m uuid, p_emoji text, on_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.channel_messages;
begin
  select * into x from public.channel_messages where id = m and deleted_at is null;
  if not found or not fx.can(x.channel_id, 1) then raise exception 'not allowed'; end if;
  if not on_ then
    delete from public.reactions where message_id = m and user_id = auth.uid() and emoji = p_emoji;
    return;
  end if;
  if not fx.can(x.channel_id, 16) then raise exception 'not allowed'; end if;
  if p_emoji like 'c:%' then
    if not exists (select 1 from public.server_emojis where server_id = x.server_id and kind = 'emoji' and 'c:' || id = p_emoji) then
      raise exception 'unknown emoji';
    end if;
  elsif char_length(p_emoji) > 8 or p_emoji ~ '[A-Za-z<>]' then
    raise exception 'unknown emoji';
  end if;
  if (select count(distinct emoji) from public.reactions where message_id = m) >= 20
     and not exists (select 1 from public.reactions where message_id = m and emoji = p_emoji) then
    raise exception 'too many reactions';
  end if;
  insert into public.reactions (message_id, user_id, channel_id, emoji) values (m, auth.uid(), x.channel_id, p_emoji) on conflict do nothing;
end $$;

create function public.mark_read(target uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.reads (user_id, target_id) select auth.uid(), target where auth.uid() is not null
  on conflict (user_id, target_id) do update set read_at = now()
$$;

-- Channel ids and thread ids with something new for this user.
create function public.unread_in(s uuid) returns setof uuid
language sql security definer set search_path = '' stable as $$
  select c.id from public.channels c
  join public.server_members m on m.server_id = c.server_id and m.user_id = auth.uid()
  where c.server_id = s and fx.can(c.id, 1) and c.last_message_at > coalesce(
    (select read_at from public.reads r where r.user_id = auth.uid() and r.target_id = c.id), m.joined_at)
  union all
  select t.id from public.threads t
  join public.server_members m on m.server_id = t.server_id and m.user_id = auth.uid()
  where t.server_id = s and fx.can(t.channel_id, 1) and t.reply_count > 0 and t.last_reply_at > coalesce(
    (select read_at from public.reads r where r.user_id = auth.uid() and r.target_id = t.id), m.joined_at)
$$;

-- ===== Polls and events =================================================
create function public.create_poll(c uuid, question text, options text[], multiple boolean, hours int default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare msg uuid; opts text[];
begin
  if not fx.can(c, 2) then raise exception 'not allowed'; end if;
  if (select count(*) from public.polls p join public.channel_messages m on m.id = p.message_id
      where m.author_id = auth.uid() and m.created_at > now() - interval '1 hour') >= 10 then raise exception 'slow down'; end if;
  select array_agg(left(trim(o), 80) order by i) into opts from unnest(options) with ordinality u(o, i) where trim(o) <> '';
  insert into public.channel_messages (server_id, channel_id, author_id, kind, body)
  select server_id, c, auth.uid(), 'poll', trim(question) from public.channels where id = c and type <> 'voice' returning id into msg;
  if msg is null then raise exception 'not allowed'; end if;
  insert into public.polls (message_id, channel_id, question, options, multiple, closes_at)
  values (msg, c, trim(question), opts, multiple, now() + hours * interval '1 hour');
  return msg;
end $$;

create function public.vote_poll(p uuid, choice int) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.polls;
begin
  select * into x from public.polls where id = p;
  if not found or fx.channel_perms(x.channel_id) & 1 = 0 or not fx.has((select server_id from public.channels where id = x.channel_id), 2)
     or x.closes_at < now() or choice < 0 or choice >= cardinality(x.options) then raise exception 'not allowed'; end if;
  delete from public.poll_votes v where v.poll_id = p and v.user_id = auth.uid() and v.choice = vote_poll.choice;
  if found then return; end if;  -- tapping your choice again removes it
  if not x.multiple then delete from public.poll_votes v where v.poll_id = p and v.user_id = auth.uid(); end if;
  insert into public.poll_votes (poll_id, user_id, channel_id, choice) values (p, auth.uid(), x.channel_id, choice);
end $$;

create function public.send_event_reminders() returns void
language sql security definer set search_path = '' as $$
  with due as (
    update public.server_events set reminded = true
    where not reminded and starts_at between now() and now() + interval '1 hour' returning id, server_id, title, created_by
  )
  insert into public.notifications (user_id, actor_id, type, detail, server_id, link)
  select r.user_id, coalesce(d.created_by, r.user_id), 'event_reminder', d.title, d.server_id, '/s/' || d.server_id || '?view=events'
  from due d join public.event_rsvps r on r.event_id = d.id
  join public.server_members m on m.server_id = d.server_id and m.user_id = r.user_id
  on conflict do nothing
$$;
revoke execute on function public.send_event_reminders from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('fixit-event-reminders', '*/5 * * * *', 'select public.send_event_reminders()');
  end if;
end $$;

-- ===== Voice ============================================================
create function public.voice_join(c uuid, p_muted boolean default false, p_deafened boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare p int;
begin
  p := fx.channel_perms(c);
  if p & 256 = 0 or not exists (select 1 from public.channels where id = c and type = 'voice') then raise exception 'not allowed'; end if;
  delete from public.voice_sessions where last_seen < now() - interval '45 seconds';
  delete from public.voice_signals where created_at < now() - interval '2 minutes';
  if (select count(*) from public.voice_sessions where channel_id = c and user_id <> auth.uid()) >= 10 then
    raise exception 'channel is full';
  end if;
  insert into public.voice_sessions (user_id, channel_id, muted, deafened, can_speak)
  values (auth.uid(), c, p_muted, p_deafened, p & 512 <> 0)
  on conflict (user_id) do update set channel_id = excluded.channel_id, muted = excluded.muted,
    deafened = excluded.deafened, can_speak = excluded.can_speak, last_seen = now(),
    joined_at = case when voice_sessions.channel_id = excluded.channel_id then voice_sessions.joined_at else now() end;
end $$;

create function public.voice_leave() returns void
language sql security definer set search_path = '' as $$
  delete from public.voice_sessions where user_id = auth.uid();
  delete from public.voice_signals where from_id = auth.uid() or to_id = auth.uid();
$$;

create function fx.in_voice(c uuid, u uuid) returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.voice_sessions where channel_id = c and user_id = u and last_seen > now() - interval '45 seconds')
$$;

-- ===== Discovery, members, statistics ===================================
create function public.discover(q text default '', cat text default '', sort text default 'trending')
returns table (id uuid, name text, description text, category text, icon_path text, banner_path text,
  member_count int, level int, featured boolean, joined boolean, created_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select s.id, s.name, s.description, s.category, s.icon_path, s.banner_path, s.member_count, s.level, s.featured,
    exists (select 1 from public.server_members m where m.server_id = s.id and m.user_id = auth.uid()), s.created_at
  from public.servers s
  where s.is_public
    and (coalesce(q, '') = '' or position(lower(q) in lower(s.name || ' ' || s.description)) > 0)
    and (coalesce(cat, '') = '' or s.category = cat)
    and (sort <> 'featured' or s.featured)
  order by
    case when sort = 'new' then extract(epoch from s.created_at)
         when sort = 'popular' then s.member_count
         else (select count(*) from public.server_members m where m.server_id = s.id and m.joined_at > now() - interval '7 days') * 5
            + (select count(distinct m.author_id) * 3 + count(*) / 10 from public.channel_messages m
               where m.server_id = s.id and m.created_at > now() - interval '7 days')
    end desc, s.member_count desc, s.created_at desc
  limit 60
$$;

create function public.member_list(s uuid)
returns table (user_id uuid, username text, avatar_path text, frame text, joined_at timestamptz, verified boolean,
  timeout_until timestamptz, xp int, messages int, role_ids uuid[], status text, voice uuid)
language sql security definer set search_path = '' stable as $$
  select m.user_id, p.username, p.avatar_path, p.frame, m.joined_at, m.verified,
    case when fx.has(s, 16384) or m.user_id = auth.uid() then m.timeout_until end, m.xp, m.messages,
    coalesce((select array_agg(r.role_id) from public.member_roles r where r.server_id = s and r.user_id = m.user_id), '{}'),
    case when not public.can_see(m.user_id, 'online') then 'offline'
         when pr.last_seen > now() - interval '3 minutes' then 'online'
         when pr.last_seen > now() - interval '15 minutes' then 'idle' else 'offline' end,
    (select v.channel_id from public.voice_sessions v where v.user_id = m.user_id and fx.can(v.channel_id, 1)
       and v.last_seen > now() - interval '45 seconds')
  from public.server_members m
  join public.profiles p on p.id = m.user_id
  left join public.presence pr on pr.user_id = m.user_id
  where m.server_id = s and fx.verified_member(s)
  order by p.username limit 1000
$$;

create function public.server_stats(s uuid) returns jsonb
language plpgsql security definer set search_path = '' stable as $$
begin
  if not (fx.has(s, 1024) or fx.has(s, 32768)) then raise exception 'not allowed'; end if;
  return jsonb_build_object(
    'members', (select count(*) from public.server_members where server_id = s),
    'online', (select count(*) from public.server_members m join public.presence p on p.user_id = m.user_id
       where m.server_id = s and p.last_seen > now() - interval '3 minutes' and public.can_see(m.user_id, 'online')),
    'new_week', (select count(*) from public.server_members where server_id = s and joined_at > now() - interval '7 days'),
    'messages_week', (select count(*) from public.channel_messages where server_id = s and created_at > now() - interval '7 days'),
    'open_reports', (select count(*) from public.server_reports where server_id = s and resolved_at is null),
    'days', (select jsonb_agg(jsonb_build_object('day', to_char(d, 'DD Mon'),
        'messages', (select count(*) from public.channel_messages where server_id = s and created_at >= d and created_at < d + interval '1 day'),
        'joins', (select count(*) from public.server_members where server_id = s and joined_at >= d and joined_at < d + interval '1 day')) order by d)
      from generate_series(current_date - 13, current_date, interval '1 day') d));
end $$;

-- What the signed-in user may do, for showing the right buttons. The database still checks every action.
create function public.my_access(s uuid) returns jsonb
language sql security definer set search_path = '' stable as $$
  select jsonb_build_object('perms', fx.perms(s), 'rank', fx.rank(s, auth.uid()),
    'channels', coalesce((select jsonb_object_agg(c.id, fx.channel_perms(c.id)) from public.channels c
      where c.server_id = s and fx.can(c.id, 1)), '{}'))
$$;

-- ===== Keeping counts and logs honest ===================================
create function fx.count_members() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then update public.servers set member_count = member_count + 1 where id = new.server_id;
  else update public.servers set member_count = member_count - 1 where id = old.server_id; end if;
  return null;
end $$;
create trigger server_members_count after insert or delete on public.server_members
for each row execute function fx.count_members();

create function fx.log_channel() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record; s uuid;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  s := r.server_id;
  -- skip rows removed because the whole server is being deleted
  if auth.uid() is not null and pg_trigger_depth() = 1 and exists (select 1 from public.servers where id = s) then
    perform fx.log(s, 'channel_' || lower(tg_op), null, r.name);
  end if;
  return null;
end $$;
create trigger channels_log after insert or delete on public.channels for each row execute function fx.log_channel();

create function fx.check_channel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.server_id := old.server_id; new.type := old.type;
  elsif (select count(*) from public.channels where server_id = new.server_id) >= 100 then
    raise exception 'channel limit reached';
  end if;
  if new.category_id is not null and not exists (select 1 from public.server_categories
      where id = new.category_id and server_id = new.server_id) then raise exception 'bad category'; end if;
  return new;
end $$;
create trigger channels_check before insert or update on public.channels for each row execute function fx.check_channel();

-- Someone who creates a private channel keeps access to it.
create function fx.private_creator() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_private and auth.uid() is not null and not fx.has(new.server_id, 1024)
     and (tg_op = 'INSERT' or not old.is_private) then
    insert into public.channel_overrides (channel_id, user_id, allow) values (new.id, auth.uid(), 135) on conflict do nothing;
  end if;
  return null;
end $$;
create trigger channels_private after insert or update of is_private on public.channels
for each row execute function fx.private_creator();

create function fx.check_server() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.welcome_channel_id is not null and not exists (select 1 from public.channels
      where id = new.welcome_channel_id and server_id = new.id) then raise exception 'bad channel'; end if;
  -- The verified role is handed out automatically, so it may not carry staff powers.
  if new.verify_role_id is distinct from old.verify_role_id and new.verify_role_id is not null
     and not exists (select 1 from public.server_roles where id = new.verify_role_id and server_id = new.id
       and kind = 'custom' and perms & ~132927 = 0 and position < fx.rank(new.id, auth.uid())) then
    raise exception 'bad role';
  end if;
  if (new.icon_path is not null and new.icon_path not like new.id || '/%')
     or (new.banner_path is not null and new.banner_path not like new.id || '/%') then raise exception 'bad image'; end if;
  return new;
end $$;
create trigger servers_check before update on public.servers for each row execute function fx.check_server();

create function fx.check_emoji() returns trigger
language plpgsql security definer set search_path = '' as $$
declare lvl int;
begin
  if new.path not like new.server_id || '/%' then raise exception 'bad image'; end if;
  select level into lvl from public.servers where id = new.server_id;
  -- Levelling up the server unlocks more slots.
  if (select count(*) from public.server_emojis where server_id = new.server_id and kind = new.kind) >= 20 + 10 * lvl then
    raise exception 'slot limit reached';
  end if;
  return new;
end $$;
create trigger server_emojis_check before insert on public.server_emojis for each row execute function fx.check_emoji();

-- ===== Row security =====================================================
do $$ declare t text; begin
  foreach t in array array['servers','server_members','server_roles','member_roles','server_categories','channels',
    'channel_overrides','server_emojis','threads','channel_messages','message_history','reactions','reads','invites',
    'invite_uses','join_requests','server_bans','server_reports','audit_log','polls','poll_votes','server_events',
    'event_rsvps','voice_sessions','voice_signals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create policy "see public or joined" on public.servers for select to authenticated
  using (is_public or owner_id = (select auth.uid()) or fx.is_member(id));
grant update (name, description, category, icon_path, banner_path, is_public, join_approval, require_verification,
  verify_rules, verify_min_days, verify_staff, verify_role_id, welcome_enabled, welcome_message, welcome_channel_id)
  on public.servers to authenticated;
create policy "manage settings" on public.servers for update to authenticated
  using (fx.has(id, 1024)) with check (fx.has(id, 1024));

create policy "members see members" on public.server_members for select to authenticated
  using (user_id = (select auth.uid()) or fx.verified_member(server_id));
create policy "members see roles" on public.server_roles for select to authenticated using (fx.is_member(server_id));
create policy "members see member roles" on public.member_roles for select to authenticated using (fx.verified_member(server_id));
create policy "members see categories" on public.server_categories for select to authenticated using (fx.verified_member(server_id));
grant insert (server_id, name, position), update (name, position), delete on public.server_categories to authenticated;
create policy "add category" on public.server_categories for insert to authenticated with check (fx.has(server_id, 128));
create policy "edit category" on public.server_categories for update to authenticated using (fx.has(server_id, 128)) with check (fx.has(server_id, 128));
create policy "remove category" on public.server_categories for delete to authenticated using (fx.has(server_id, 128));

create policy "see allowed channels" on public.channels for select to authenticated
  using (id = any ((select fx.channels_with(1))::uuid[]) or fx.has(server_id, 1024));
grant insert (server_id, category_id, name, type, description, is_private, slowmode, position),
  update (category_id, name, description, is_private, slowmode, position), delete on public.channels to authenticated;
create policy "add channel" on public.channels for insert to authenticated with check (fx.has(server_id, 128));
create policy "edit channel" on public.channels for update to authenticated using (fx.can(id, 128)) with check (fx.has(server_id, 1));
create policy "remove channel" on public.channels for delete to authenticated using (fx.can(id, 128));

create policy "channel staff see overrides" on public.channel_overrides for select to authenticated using (fx.can(channel_id, 128));
grant insert (channel_id, role_id, user_id, allow, deny), delete on public.channel_overrides to authenticated;
-- Staff can only grant or take away permissions they hold themselves.
create policy "add override" on public.channel_overrides for insert to authenticated
  with check (fx.can(channel_id, 128) and ((allow | deny) & ~fx.channel_perms(channel_id)) = 0
    and exists (select 1 from public.channels c where c.id = channel_id
      and (role_id is null or exists (select 1 from public.server_roles r where r.id = role_id and r.server_id = c.server_id))
      and (user_id is null or exists (select 1 from public.server_members m where m.user_id = channel_overrides.user_id and m.server_id = c.server_id))));
create policy "remove override" on public.channel_overrides for delete to authenticated using (fx.can(channel_id, 128));

create policy "members see emojis" on public.server_emojis for select to authenticated using (fx.verified_member(server_id));
grant insert (server_id, name, kind, collection, path), delete on public.server_emojis to authenticated;
create policy "add emoji" on public.server_emojis for insert to authenticated with check (fx.has(server_id, 262144));
create policy "remove emoji" on public.server_emojis for delete to authenticated using (fx.has(server_id, 262144));

create policy "see threads" on public.threads for select to authenticated
  using (channel_id = any ((select fx.channels_with(1))::uuid[]));
-- Without "read history" a member only sees what arrives now (the last ten minutes).
create policy "read channel messages" on public.channel_messages for select to authenticated
  using (channel_id = any ((select fx.channels_with(5))::uuid[])
    or (created_at > now() - interval '10 minutes' and channel_id = any ((select fx.channels_with(1))::uuid[])));
grant insert (server_id, channel_id, thread_id, body, reply_to, attachments, sticker_id) on public.channel_messages to authenticated;
create policy "send allowed" on public.channel_messages for insert to authenticated
  with check (author_id = (select auth.uid()) and kind = 'user' and fx.can(channel_id, 1));
create policy "staff see history" on public.message_history for select to authenticated
  using (fx.has(server_id, 32768) and channel_id = any ((select fx.channels_with(1))::uuid[]));
create policy "see reactions" on public.reactions for select to authenticated
  using (channel_id = any ((select fx.channels_with(1))::uuid[]));
create policy "own reads" on public.reads for select to authenticated using (user_id = (select auth.uid()));
create policy "see invites" on public.invites for select to authenticated
  using (fx.has(server_id, 65536) or (created_by = (select auth.uid()) and fx.is_member(server_id)));
create policy "see invite uses" on public.invite_uses for select to authenticated
  using (exists (select 1 from public.invites i where i.code = invite_uses.code and fx.has(i.server_id, 65536)));
create policy "see requests" on public.join_requests for select to authenticated
  using (user_id = (select auth.uid()) or fx.has(server_id, 1048576));
create policy "see bans" on public.server_bans for select to authenticated using (fx.has(server_id, 8192));
create policy "staff see reports" on public.server_reports for select to authenticated
  using (fx.has(server_id, 32768) and (channel_id is null or channel_id = any ((select fx.channels_with(1))::uuid[])));
create policy "staff see audit log" on public.audit_log for select to authenticated using (fx.has(server_id, 32768));
create policy "see polls" on public.polls for select to authenticated using (channel_id = any ((select fx.channels_with(1))::uuid[]));
create policy "see votes" on public.poll_votes for select to authenticated using (channel_id = any ((select fx.channels_with(1))::uuid[]));

create policy "members see events" on public.server_events for select to authenticated using (fx.verified_member(server_id));
grant insert (server_id, title, description, starts_at), delete on public.server_events to authenticated;
create policy "add event" on public.server_events for insert to authenticated
  with check (fx.has(server_id, 524288) and starts_at > now());
create policy "remove event" on public.server_events for delete to authenticated using (fx.has(server_id, 524288));
create policy "see rsvps" on public.event_rsvps for select to authenticated
  using (exists (select 1 from public.server_events e where e.id = event_id and fx.verified_member(e.server_id)));
grant insert (event_id, status), update (status), delete on public.event_rsvps to authenticated;
create policy "rsvp" on public.event_rsvps for insert to authenticated with check (user_id = (select auth.uid())
  and exists (select 1 from public.server_events e where e.id = event_id and fx.verified_member(e.server_id)));
create policy "change rsvp" on public.event_rsvps for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "cancel rsvp" on public.event_rsvps for delete to authenticated using (user_id = (select auth.uid()));

create policy "see who is in voice" on public.voice_sessions for select to authenticated
  using (channel_id = any ((select fx.channels_with(1))::uuid[]));
grant insert (channel_id, to_id, payload), delete on public.voice_signals to authenticated;
drop policy if exists "see signals" on public.voice_signals;
create policy "receive own signals" on public.voice_signals for select to authenticated using (to_id = (select auth.uid()));
create policy "send signals inside the call" on public.voice_signals for insert to authenticated
  with check (from_id = (select auth.uid()) and fx.can(channel_id, 256)
    and fx.in_voice(channel_id, (select auth.uid())) and fx.in_voice(channel_id, to_id));
create policy "clear own signals" on public.voice_signals for delete to authenticated using (to_id = (select auth.uid()));

-- ===== Files ============================================================
-- Server icons, banners, emojis and stickers are public images.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('server-assets', 'server-assets', true, 1048576, array['image/png','image/jpeg','image/webp','image/gif']);
-- Files sent in channels and private messages are private; links are signed per viewer.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('server-files', 'server-files', false, 8388608, array['image/png','image/jpeg','image/webp','image/gif','application/pdf','text/plain','application/zip','audio/mpeg','video/mp4']),
       ('dm-files', 'dm-files', false, 8388608, array['image/png','image/jpeg','image/webp','image/gif','application/pdf','text/plain','application/zip','audio/mpeg','video/mp4']);

create function fx.id(t text) returns uuid language sql immutable as $$
  select case when t ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then t::uuid end
$$;

create policy "server staff upload assets" on storage.objects for insert to authenticated with check (
  bucket_id = 'server-assets' and (fx.has(fx.id((storage.foldername(name))[1]), 1024) or fx.has(fx.id((storage.foldername(name))[1]), 262144)));
create policy "server staff see assets" on storage.objects for select to authenticated using (
  bucket_id = 'server-assets' and (fx.has(fx.id((storage.foldername(name))[1]), 1024) or fx.has(fx.id((storage.foldername(name))[1]), 262144)));
create policy "server staff delete assets" on storage.objects for delete to authenticated using (
  bucket_id = 'server-assets' and (fx.has(fx.id((storage.foldername(name))[1]), 1024) or fx.has(fx.id((storage.foldername(name))[1]), 262144)));

create policy "attach to channel" on storage.objects for insert to authenticated with check (
  bucket_id = 'server-files' and (storage.foldername(name))[3] = (select auth.uid())::text
  and fx.can(fx.id((storage.foldername(name))[2]), 8)
  and exists (select 1 from public.channels c where c.id = fx.id((storage.foldername(objects.name))[2]) and c.server_id = fx.id((storage.foldername(objects.name))[1])));
-- A file can be opened only while its message still exists and the channel is visible to you.
create function fx.file_shown(p text) returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.channel_messages m
    where m.channel_id = fx.id(split_part(p, '/', 2)) and m.deleted_at is null
      and m.attachments @> jsonb_build_array(jsonb_build_object('path', p))
      and (fx.can(m.channel_id, 5) or (m.created_at > now() - interval '10 minutes' and fx.can(m.channel_id, 1))))
$$;
create policy "open channel files" on storage.objects for select to authenticated using (
  bucket_id = 'server-files' and ((storage.foldername(name))[3] = (select auth.uid())::text or fx.file_shown(name)));
create policy "remove own channel files" on storage.objects for delete to authenticated using (
  bucket_id = 'server-files' and (storage.foldername(name))[3] = (select auth.uid())::text and not fx.file_shown(name));

-- ===== Direct messages: replies, reactions and files ====================
alter table public.messages add column reply_to uuid references public.messages (id) on delete set null;
alter table public.messages add column attachments jsonb not null default '[]';
alter table public.messages add column edited_at timestamptz;
alter table public.messages add column deleted_at timestamptz;
alter table public.messages drop constraint messages_body_check;
alter table public.messages add constraint messages_body_check check (char_length(body) <= 2000);
grant insert (reply_to, attachments) on public.messages to authenticated;

create function fx.check_dm() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a jsonb;
begin
  if jsonb_typeof(new.attachments) <> 'array' or jsonb_array_length(new.attachments) > 4 then raise exception 'too many files'; end if;
  if trim(new.body) = '' and jsonb_array_length(new.attachments) = 0 then raise exception 'empty message'; end if;
  for a in select jsonb_array_elements(new.attachments) loop
    if coalesce(a->>'path', '') not like new.sender_id || '/' || new.recipient_id || '/%' or coalesce(a->>'path', '') like '%..%'
       or char_length(coalesce(a->>'name', '')) not between 1 and 120 then raise exception 'bad attachment'; end if;
  end loop;
  if new.reply_to is not null and not exists (select 1 from public.messages where id = new.reply_to
      and ((sender_id = new.sender_id and recipient_id = new.recipient_id) or (sender_id = new.recipient_id and recipient_id = new.sender_id))) then
    raise exception 'bad reply';
  end if;
  new.edited_at := null; new.deleted_at := null;
  return new;
end $$;
create trigger messages_check before insert on public.messages for each row execute function fx.check_dm();

create table public.dm_history (
  id bigint generated always as identity primary key,
  message_id uuid not null references public.messages (id) on delete cascade,
  body text not null, attachments jsonb not null default '[]',
  created_at timestamptz not null default now()
);
alter table public.dm_history enable row level security;
revoke all on public.dm_history from anon, authenticated;  -- kept for abuse reports; nobody reads it through the app

create function public.edit_dm(m uuid, new_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.messages;
begin
  select * into x from public.messages where id = m and sender_id = auth.uid() and deleted_at is null for update;
  if not found or not public.can_message(x.recipient_id) then raise exception 'not allowed'; end if;
  if char_length(new_body) > 2000 or (trim(new_body) = '' and x.attachments = '[]') then raise exception 'empty message'; end if;
  if (select count(*) from public.dm_history h where h.message_id = m) >= 20 then raise exception 'too many edits'; end if;
  insert into public.dm_history (message_id, body, attachments) values (m, x.body, x.attachments);
  update public.messages set body = new_body, edited_at = now() where id = m;
end $$;

create function public.delete_dm(m uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare x public.messages;
begin
  select * into x from public.messages where id = m and sender_id = auth.uid() and deleted_at is null for update;
  if not found then raise exception 'not allowed'; end if;
  insert into public.dm_history (message_id, body, attachments) values (m, x.body, x.attachments);
  update public.messages set body = '', attachments = '[]', deleted_at = now() where id = m;
  delete from public.dm_reactions where message_id = m;
end $$;

create table public.dm_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 8 and emoji !~ '[A-Za-z<>]'),
  primary key (message_id, user_id, emoji)
);
alter table public.dm_reactions enable row level security;
revoke all on public.dm_reactions from anon, authenticated;
grant select, insert (message_id, emoji), delete on public.dm_reactions to authenticated;
create policy "see reactions in own chats" on public.dm_reactions for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and (select auth.uid()) in (m.sender_id, m.recipient_id)));
create policy "react in own chats" on public.dm_reactions for insert to authenticated with check (user_id = (select auth.uid())
  and exists (select 1 from public.messages m where m.id = message_id and m.deleted_at is null
    and (select auth.uid()) in (m.sender_id, m.recipient_id)
    and public.can_message(case when m.sender_id = (select auth.uid()) then m.recipient_id else m.sender_id end)));
create policy "remove own reaction" on public.dm_reactions for delete to authenticated using (user_id = (select auth.uid()));

create policy "send dm file" on storage.objects for insert to authenticated with check (
  bucket_id = 'dm-files' and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.can_message(fx.id((storage.foldername(name))[2])));
create policy "open dm file" on storage.objects for select to authenticated using (
  bucket_id = 'dm-files' and (select auth.uid())::text in ((storage.foldername(name))[1], (storage.foldername(name))[2]));
create policy "remove own dm file" on storage.objects for delete to authenticated using (
  bucket_id = 'dm-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- A report still carries the original text of a message its sender has since edited or deleted.
create or replace function public.report_user(target uuid, why text, share boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or target = auth.uid() or not public.is_active() then raise exception 'not allowed'; end if;
  if (select count(*) from public.user_reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'daily limit reached';
  end if;
  insert into public.user_reports (reporter_id, reported_id, reason, evidence)
  values (auth.uid(), target, trim(why), case when share then coalesce((
    select jsonb_agg(jsonb_build_object('body', coalesce((select h.body from public.dm_history h where h.message_id = m.id order by h.id limit 1), m.body), 'at', m.created_at) order by m.created_at)
    from (select id, body, created_at from public.messages
          where sender_id = target and recipient_id = auth.uid() order by created_at desc limit 10) m), '[]') else '[]' end);
end $$;

-- Anyone signed out gets nothing from the community functions.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('create_server','join_server','invite_info','create_invite','revoke_invite','decide_request','leave_server','delete_server',
     'feature_server','verify_me','approve_member','save_role','delete_role','set_role','moderate','report_in_server',
     'resolve_server_report','edit_message','delete_message','start_thread','close_thread','react','mark_read','unread_in',
     'create_poll','vote_poll','voice_join','voice_leave','discover','member_list','server_stats','my_access','edit_dm','delete_dm') loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
grant execute on function public.invite_info(text), public.discover(text, text, text) to anon;

alter publication supabase_realtime add table public.channel_messages, public.reactions, public.voice_sessions, public.voice_signals, public.poll_votes;
