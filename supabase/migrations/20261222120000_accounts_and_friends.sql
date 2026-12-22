-- Accounts, saved results and the friends feed.
-- Rules this file enforces: results only (no video, frames or body landmarks), private by default,
-- posts visible to accepted friends only, and no way for a client to write around those rules.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table private.settings (key text primary key, value text not null);
-- 'adults' or 'all'. Under-13s can never have an account. Do not change to 'all' without legal advice (PRD section 13).
insert into private.settings values ('friends_open_to', 'adults');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);
-- Kept apart from profiles so friends can never read it. The birth date itself is not stored.
create table public.account_age (
  user_id uuid primary key references public.profiles on delete cascade,
  adult boolean not null
);
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  practiced_on date not null default current_date check (practiced_on between '2020-01-01' and current_date + 1),
  source text not null check (source in ('video', 'log')),
  discipline text not null check (discipline in ('pace', 'spin', 'batting')),
  camera_view text check (camera_view in ('side', 'behind', 'front')),
  balls int check (balls between 0 and 2000),
  minutes int check (minutes between 1 and 720),
  focus text check (focus in ('line-and-length', 'speed', 'technique', 'variations', 'defence', 'attacking', 'fitness', 'match-practice')),
  fps real check (fps between 1 and 1000),
  app_version text check (length(app_version) <= 20),
  fixes text[] not null default '{}' check (cardinality(fixes) <= 10 and length(array_to_string(fixes, ',')) <= 600),
  strengths text[] not null default '{}' check (cardinality(strengths) <= 10 and length(array_to_string(strengths, ',')) <= 600),
  professional text check (length(professional) <= 60),
  speed_low int check (speed_low between 10 and 180),
  speed_high int check (speed_high between 10 and 180),
  -- Small on purpose: summary values fit, frame-by-frame body data does not.
  measurements jsonb not null default '[]' check (jsonb_typeof(measurements) = 'array' and length(measurements::text) <= 12000),
  check ((speed_low is null) = (speed_high is null) and (speed_low is null or speed_low <= speed_high))
);
create index sessions_user on public.sessions (user_id, practiced_on desc);

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references public.profiles on delete cascade,
  addressee uuid not null references public.profiles on delete cascade,
  accepted boolean not null default false,
  created_at timestamptz not null default now(),
  check (requester <> addressee)
);
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);
create index friendships_requester on public.friendships (requester);

create table public.blocks (
  blocker uuid not null default auth.uid() references public.profiles on delete cascade,
  blocked uuid not null references public.profiles on delete cascade,
  primary key (blocker, blocked), check (blocker <> blocked)
);
create index blocks_blocked on public.blocks (blocked);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  session_id uuid not null references public.sessions on delete cascade,
  created_at timestamptz not null default now(),
  audience text not null default 'friends' check (audience in ('friends', 'public')),
  hidden boolean not null default false,
  content jsonb not null,
  unique (session_id)
);
create index posts_user on public.posts (user_id, created_at desc);

create table public.reactions (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  primary key (post_id, user_id)
);
create index reactions_user on public.reactions (user_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid references public.profiles on delete set null,
  reported uuid references public.profiles on delete cascade,
  reason text not null check (reason in ('username', 'harassment', 'underage', 'other')),
  created_at timestamptz not null default now()
);
create index reports_reported on public.reports (reported);
create index reports_reporter on public.reports (reporter);

-- Helpers. They read past row-level security, so they live in a schema the API does not expose.
create function private.may_use_friends(who uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.account_age a where a.user_id = who
    and (a.adult or (select value from private.settings where key = 'friends_open_to') = 'all'));
$$;
create function private.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;
create function private.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.accepted
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a)))
    and not private.blocked_between(a, b) and private.may_use_friends(a) and private.may_use_friends(b);
$$;
create function private.connected(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f
      where (f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
    and not private.blocked_between(a, b);
$$;
-- Lets someone see the name of a person they blocked, so they can undo it, but not the reverse.
create function private.i_blocked(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where blocker = auth.uid() and blocked = target);
$$;
revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

alter table private.settings enable row level security;
alter table public.profiles enable row level security;
alter table public.account_age enable row level security;
alter table public.sessions enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.posts enable row level security;
alter table public.reactions enable row level security;
alter table public.reports enable row level security;

revoke all on public.profiles, public.account_age, public.sessions, public.friendships, public.blocks, public.posts, public.reactions, public.reports from anon, authenticated;
grant select on public.profiles, public.account_age, public.friendships, public.blocks, public.posts, public.reactions to authenticated;
grant select, insert, delete on public.sessions to authenticated;
grant insert, delete on public.reactions to authenticated;
grant delete on public.posts to authenticated;
grant update (hidden) on public.posts to authenticated;

create policy "see yourself and people you are connected to" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.connected((select auth.uid()), id) or private.i_blocked(id));
create policy "see your own age group" on public.account_age for select to authenticated using (user_id = (select auth.uid()));
create policy "read your sessions" on public.sessions for select to authenticated using (user_id = (select auth.uid()));
create policy "add your sessions" on public.sessions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "delete your sessions" on public.sessions for delete to authenticated using (user_id = (select auth.uid()));
create policy "see your friendships" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee) and not private.blocked_between(requester, addressee));
create policy "see who you blocked" on public.blocks for select to authenticated using (blocker = (select auth.uid()));
create policy "see your posts and friends' posts" on public.posts for select to authenticated
  using (user_id = (select auth.uid()) or (not hidden and private.are_friends((select auth.uid()), user_id)));
create policy "hide your posts" on public.posts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete your posts" on public.posts for delete to authenticated using (user_id = (select auth.uid()));
create policy "see reactions on posts you can see" on public.reactions for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));
create policy "react to posts you can see" on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy "take back your reaction" on public.reactions for delete to authenticated using (user_id = (select auth.uid()));
-- account_age, friendships, blocks, posts and reports have no insert policy: the functions below are the only way in.

create function public.create_profile(new_username text, birth_date date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if birth_date is null or birth_date > current_date or birth_date < current_date - interval '120 years' then raise exception 'Enter your date of birth.'; end if;
  if birth_date > current_date - interval '13 years' then
    raise exception 'You need to be 13 or older for an account. You can still analyze videos without one.';
  end if;
  begin
    insert into public.profiles (id, username) values (auth.uid(), lower(trim(new_username)));
  exception
    when unique_violation then
      if exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'You already have a profile.'; end if;
      raise exception 'That username is taken.';
    when check_violation then raise exception 'Use 3 to 20 letters, numbers or underscores.';
  end;
  insert into public.account_age values (auth.uid(), birth_date <= current_date - interval '18 years');
end $$;

create function public.friends_open() returns boolean
language sql stable security definer set search_path = '' as $$ select private.may_use_friends(auth.uid()); $$;

-- Gives no error for an unknown, blocked or underage username. A request that did land shows as waiting to the sender.
create function public.request_friend(friend_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); them uuid;
begin
  if me is null or not private.may_use_friends(me) then raise exception 'Friends is not open to your account.'; end if;
  if (select count(*) from public.friendships where requester = me and not accepted) >= 50 then
    raise exception 'You have too many requests waiting. Cancel some first.';
  end if;
  select id into them from public.profiles where username = lower(trim(friend_username));
  if them = me then raise exception 'That is your own username.'; end if;
  if them is null or private.blocked_between(me, them) or not private.may_use_friends(them) then return; end if;
  update public.friendships set accepted = true where requester = them and addressee = me;
  if found then return; end if;
  insert into public.friendships (requester, addressee) values (me, them) on conflict do nothing;
end $$;

create function public.accept_friend(friendship uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.friendships set accepted = true
    where id = friendship and addressee = auth.uid() and private.may_use_friends(auth.uid()) and not private.blocked_between(requester, addressee);
  if not found then raise exception 'That request is no longer there.'; end if;
end $$;

-- Also used to decline or cancel a request.
create function public.remove_friend(friendship uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships where id = friendship and auth.uid() in (requester, addressee);
$$;

create function public.block_person(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.connected(auth.uid(), person) then raise exception 'You are not connected to that person.'; end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), person) on conflict do nothing;
  delete from public.friendships where (requester = auth.uid() and addressee = person) or (requester = person and addressee = auth.uid());
  delete from public.reactions r using public.posts p where p.id = r.post_id
    and ((p.user_id = auth.uid() and r.user_id = person) or (p.user_id = person and r.user_id = auth.uid()));
end $$;
create function public.unblock_person(person uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker = auth.uid() and blocked = person;
$$;
create function public.report_person(person uuid, why text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not (private.connected(auth.uid(), person) or private.i_blocked(person)) then raise exception 'You are not connected to that person.'; end if;
  if (select count(*) from public.reports where reporter = auth.uid() and created_at > now() - interval '1 day') >= 20 then raise exception 'You have sent a lot of reports today. Try again tomorrow.'; end if;
  insert into public.reports (reporter, reported, reason) values (auth.uid(), person, why);
end $$;

-- The post is built here from the saved session, so it can only hold known fields the player ticked.
create function public.share_session(session uuid, include text[], who_can_see text default 'friends') returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.sessions; c jsonb; made uuid;
begin
  if auth.uid() is null or not private.may_use_friends(auth.uid()) then raise exception 'Friends is not open to your account.'; end if;
  select * into s from public.sessions where id = session and user_id = auth.uid();
  if not found then raise exception 'That session is no longer there.'; end if;
  if who_can_see = 'public' and not exists (select 1 from public.account_age where user_id = auth.uid() and adult) then raise exception 'Public posts are for adults only.'; end if;
  c := jsonb_strip_nulls(jsonb_build_object(
    'discipline', s.discipline, 'practiced_on', s.practiced_on,
    'balls', case when 'balls' = any (include) then s.balls end,
    'minutes', case when 'minutes' = any (include) then s.minutes end,
    'focus', case when 'focus' = any (include) then s.focus end,
    'fix', case when 'fix' = any (include) then s.fixes[1] end,
    'strengths', case when 'strengths' = any (include) and cardinality(s.strengths) > 0 then to_jsonb(s.strengths) end,
    'professional', case when 'professional' = any (include) then s.professional end,
    'speed', case when 'speed' = any (include) and s.speed_low is not null then jsonb_build_array(s.speed_low, s.speed_high) end));
  insert into public.posts (user_id, session_id, audience, content) values (auth.uid(), session, who_can_see, c)
    on conflict (session_id) do update set content = excluded.content, audience = excluded.audience, hidden = false
    returning id into made;
  return made;
end $$;

-- One public post by its link. There is no way to list them.
create function public.public_post(post uuid) returns table (username text, created_at timestamptz, content jsonb)
language sql stable security definer set search_path = '' as $$
  select pr.username, p.created_at, p.content from public.posts p
    join public.profiles pr on pr.id = p.user_id join public.account_age a on a.user_id = p.user_id
    where p.id = post and p.audience = 'public' and not p.hidden and a.adult
      and (auth.uid() is null or not private.blocked_between(auth.uid(), p.user_id));
$$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.create_profile(text, date), public.friends_open(), public.request_friend(text), public.accept_friend(uuid),
  public.remove_friend(uuid), public.block_person(uuid), public.unblock_person(uuid), public.report_person(uuid, text),
  public.share_session(uuid, text[], text), public.public_post(uuid), public.delete_my_account() from public, anon, authenticated;
grant execute on function public.create_profile(text, date), public.friends_open(), public.request_friend(text), public.accept_friend(uuid),
  public.remove_friend(uuid), public.block_person(uuid), public.unblock_person(uuid), public.report_person(uuid, text),
  public.share_session(uuid, text[], text), public.delete_my_account() to authenticated;
grant execute on function public.public_post(uuid) to anon, authenticated;
