-- Reactions: an emoji on a friend's or group mate's pick, once it has locked (a score call, after kick-off).
-- One reaction per person per pick: change it or take it back any time. Only people connected to
-- the pick's owner (friends, or in a group together) can react or see them.
-- Additive: a new table and three functions; nothing existing changes.

create table if not exists lomo.reactions (
  owner uuid not null references lomo.profiles (id) on delete cascade,
  -- what was reacted to: 'm:<match id>', someone's score call
  target text not null check (char_length(target) <= 80),
  author uuid not null references lomo.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '😂', '🤡', '🧠', '😱', '🐐')),
  created_at timestamptz not null default now(),
  primary key (owner, target, author),
  check (owner <> author)
);
create index if not exists reactions_target on lomo.reactions (target);
create index if not exists reactions_author on lomo.reactions (author);

-- Friends (accepted) or in a group together right now.
create or replace function lomo.connected(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = lomo, extensions, public as $$
  select exists (select 1 from lomo.friendships where user_a = least(a, b) and user_b = greatest(a, b) and status = 'accepted')
      or exists (select 1 from lomo.memberships m1 join lomo.memberships m2 on m2.group_id = m1.group_id
                 where m1.user_id = a and m2.user_id = b and m1.left_at is null and m2.left_at is null)
$$;

-- Is there a locked pick of the owner's behind this target?
create or replace function lomo.reaction_target_open(p_owner uuid, p_target text) returns boolean
language plpgsql stable security definer set search_path = lomo, extensions, public as $$
begin
  if p_target ~ '^m:[0-9]{1,10}$' then
    return exists (select 1 from lomo.predictions p join lomo.matches m on m.id = p.match_id
                   where p.user_id = p_owner and m.id = substring(p_target from 3)::int and m.kickoff <= now());
  end if;
  return false;
end $$;

alter table lomo.reactions enable row level security;
revoke all on lomo.reactions from anon, authenticated;
grant select on lomo.reactions to authenticated;
grant all on lomo.reactions to service_role;
drop policy if exists reactions_read on lomo.reactions;
create policy reactions_read on lomo.reactions for select to authenticated
  using (auth.uid() in (owner, author) or lomo.connected(auth.uid(), owner));

-- React to someone's pick (p_emoji null takes your reaction back).
create or replace function lomo.react(p_owner uuid, p_target text, p_emoji text) returns void
language plpgsql security definer set search_path = lomo, extensions, public as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_signed_in' using errcode = '28000'; end if;
  if p_owner is null or p_owner = v_me or not lomo.connected(v_me, p_owner) then
    raise exception 'not_connected' using errcode = '22023';
  end if;
  if p_emoji is null then
    delete from lomo.reactions where owner = p_owner and target = p_target and author = v_me;
    return;
  end if;
  if not lomo.reaction_target_open(p_owner, p_target) then
    raise exception 'not_locked_yet' using errcode = 'P0001';
  end if;
  insert into lomo.reactions (owner, target, author, emoji) values (p_owner, p_target, v_me, p_emoji)
  on conflict (owner, target, author) do update set emoji = excluded.emoji, created_at = now();
end $$;

revoke execute on function lomo.react(uuid, text, text), lomo.connected(uuid, uuid), lomo.reaction_target_open(uuid, text) from public, anon;
grant execute on function lomo.react(uuid, text, text), lomo.connected(uuid, uuid) to authenticated, service_role;
grant execute on function lomo.reaction_target_open(uuid, text) to service_role;
