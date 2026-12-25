-- WedWish database, part 3: guest reservations, expiry and notifications.
--
-- How to run: Supabase dashboard > SQL Editor > paste this whole file > Run.
-- Run 0001 and 0002 first. If anything fails, nothing is changed.

begin;

do $$
begin
  if to_regprocedure('public.publish_with_coupon(uuid, text)') is null then
    raise exception 'Run 0002_photos_and_publishing.sql first. Nothing was changed.';
  end if;
  if to_regclass('public.guest_links') is not null then
    raise exception 'This file was already run. Nothing was changed.';
  end if;
end $$;

-- ---------------------------------------------------------------- tables

-- Private links sent to guests. A guest is saved only after opening one, so a
-- stranger cannot reserve gifts or fill the guest list with made-up emails.
create table public.guest_links (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  gift_id uuid references public.gifts (id) on delete cascade, -- empty: only opens "My gifts"
  name text check (length(btrim(name)) between 1 and 80),
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '1 day',
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.guest_links (wedding_id);
create index on public.guest_links (gift_id);

-- Remembers a guest in the browser where they opened their link.
create table public.guest_sessions (
  token_hash text primary key,
  guest_id uuid not null references public.guests (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '90 days',
  created_at timestamptz not null default now()
);
create index on public.guest_sessions (guest_id);

alter table public.guest_links enable row level security;
alter table public.guest_sessions enable row level security;
revoke all on public.guest_links, public.guest_sessions from anon, authenticated;
grant all on public.guest_links, public.guest_sessions to service_role;

alter table public.reservations add column reminded_at timestamptz;
alter table public.gifts add column archived_at timestamptz; -- removed, but a guest once responded to it

-- ---------------------------------------------------------------- helpers

create function private.fingerprint(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
$$;

create function private.new_token() returns text
language sql volatile set search_path = '' as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
$$;

-- A lighter lock than before, so saving a guest never blocks a notification.
create or replace function private.limit_guests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.weddings where id = new.wedding_id for no key update;
  if (select count(*) from public.guests where wedding_id = new.wedding_id)
     >= (select max_guests_per_wedding from public.settings) then
    raise exception using errcode = 'P0001', message = 'guest_limit_reached';
  end if;
  return new;
end $$;

-- Frees gifts whose time is up and tells the couple. One gift, or all of them.
create function private.expire_overdue(p_gift uuid default null) returns void
language sql set search_path = '' as $$
  with due as (
    select id from public.reservations
    where status = 'reserved' and expires_at <= now() and (p_gift is null or gift_id = p_gift)
    order by id for update
  ), expired as (
    update public.reservations r set status = 'expired' from due where r.id = due.id
    returning r.wedding_id, r.gift_id, r.guest_id
  )
  insert into public.notifications (wedding_id, kind, message, gift_id)
  select e.wedding_id, 'expired', format('%s did not confirm in time, so %s is available again.', u.name, g.title), g.id
  from expired e join public.gifts g on g.id = e.gift_id join public.guests u on u.id = e.guest_id;
$$;

-- Runs every 10 minutes.
create function private.run_reservation_clock() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.expire_overdue();

  with soon as (
    select id from public.reservations
    where status = 'reserved' and reminded_at is null
      and expires_at <= now() + least(interval '2 days', (expires_at - created_at) / 2)
    for update skip locked
  ), reminded as (
    update public.reservations r set reminded_at = now() from soon where r.id = soon.id
    returning r.wedding_id, r.gift_id, r.guest_id
  )
  insert into public.notifications (wedding_id, kind, message, gift_id)
  select e.wedding_id, 'expiring', format('%s''s reservation of %s ends soon. You can give them more time.', u.name, g.title), g.id
  from reminded e join public.gifts g on g.id = e.gift_id join public.guests u on u.id = e.guest_id;

  delete from public.guest_links where expires_at < now() - interval '7 days';
  delete from public.guest_sessions where expires_at < now();
  delete from public.rate_limits where window_start < now() - interval '2 days';
end $$;

-- The one place where a gift becomes reserved. Returns 'reserved' or 'taken'.
create function private.reserve_gift(p_wedding uuid, p_guest uuid, p_gift uuid) returns text
language plpgsql set search_path = '' as $$
declare
  gift public.gifts;
  holder uuid;
  days integer;
begin
  -- Guests who press the button at the same moment take turns here.
  select * into gift from public.gifts where id = p_gift and wedding_id = p_wedding for no key update;
  if gift.id is null or gift.archived_at is not null or gift.kind <> 'single' then
    raise exception using errcode = 'P0001', message = 'gift_not_available';
  end if;

  perform private.expire_overdue(gift.id);
  select guest_id into holder from public.reservations
  where gift_id = gift.id and status in ('reserved', 'purchased', 'received');
  if holder = p_guest then return 'reserved'; end if;
  if holder is not null then return 'taken'; end if;

  if (select count(*) from public.reservations where guest_id = p_guest and status = 'reserved') >= 5 then
    raise exception using errcode = 'P0001', message = 'too_many_reservations';
  end if;

  select reservation_days into days from public.weddings where id = p_wedding;
  insert into public.reservations (wedding_id, gift_id, guest_id, status, expires_at)
  values (p_wedding, gift.id, p_guest, 'reserved', now() + make_interval(days => days));
  insert into public.notifications (wedding_id, kind, message, gift_id)
  select p_wedding, 'reserved', format('%s reserved %s.', name, gift.title), gift.id
  from public.guests where id = p_guest;
  return 'reserved';
end $$;

-- ---------------------------------------------------------------- guest actions, called only by our server

-- Makes the private link for a guest. With no gift, it works only for a guest we already know.
create function public.create_guest_link(p_wedding uuid, p_email text, p_name text default null, p_gift uuid default null)
returns text
language plpgsql set search_path = '' as $$
declare
  token text := private.new_token();
begin
  if not exists (select 1 from public.weddings where id = p_wedding and status = 'active') then
    raise exception using errcode = 'P0001', message = 'wedding_not_open';
  end if;
  if p_gift is null then
    if not exists (select 1 from public.guests where wedding_id = p_wedding and email = lower(btrim(p_email))) then
      return null;
    end if;
  elsif not exists (select 1 from public.gifts where id = p_gift and wedding_id = p_wedding
                    and kind = 'single' and archived_at is null) then
    raise exception using errcode = 'P0001', message = 'gift_not_available';
  end if;
  insert into public.guest_links (wedding_id, gift_id, name, email, token_hash)
  values (p_wedding, p_gift, btrim(p_name), lower(btrim(p_email)), private.fingerprint(token));
  return token;
end $$;

-- Opens a link: proves the email, remembers the guest, and reserves the gift if there is one.
create function public.use_guest_link(p_wedding uuid, p_token text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  link public.guest_links;
  guest uuid;
  session text := private.new_token();
  outcome text := 'opened';
begin
  select * into link from public.guest_links
  where token_hash = private.fingerprint(p_token) and wedding_id = p_wedding for update;
  if link.id is null or link.used_at is not null or link.expires_at <= now() then
    raise exception using errcode = 'P0001', message = 'link_not_valid';
  end if;
  perform 1 from public.weddings where id = p_wedding and status = 'active' for no key update;
  if not found then
    raise exception using errcode = 'P0001', message = 'wedding_not_open';
  end if;

  select id into guest from public.guests where wedding_id = p_wedding and email = link.email;
  if guest is null then
    if link.name is null then
      raise exception using errcode = 'P0001', message = 'link_not_valid';
    end if;
    insert into public.guests (wedding_id, name, email, verified_at)
    values (p_wedding, link.name, link.email, now()) returning id into guest;
  else
    update public.guests set name = coalesce(link.name, name), verified_at = coalesce(verified_at, now()) where id = guest;
  end if;

  update public.guest_links set used_at = now() where id = link.id;
  insert into public.guest_sessions (token_hash, guest_id) values (private.fingerprint(session), guest);
  if link.gift_id is not null then
    begin
      outcome := private.reserve_gift(p_wedding, guest, link.gift_id);
    exception when raise_exception then
      outcome := sqlerrm; -- the guest is still signed in, and sees why the gift was not reserved
    end;
  end if;
  return jsonb_build_object('outcome', outcome, 'session', session);
end $$;

create function private.guest_of(p_wedding uuid, p_session text) returns uuid
language sql stable set search_path = '' as $$
  select g.id from public.guest_sessions s join public.guests g on g.id = s.guest_id
  join public.weddings w on w.id = g.wedding_id
  where s.token_hash = private.fingerprint(p_session) and s.expires_at > now()
    and g.wedding_id = p_wedding and w.status = 'active';
$$;

create function public.find_guest(p_wedding uuid, p_session text) returns uuid
language sql stable set search_path = '' as $$ select private.guest_of(p_wedding, p_session); $$;

create function public.reserve_as_guest(p_wedding uuid, p_session text, p_gift uuid) returns text
language plpgsql set search_path = '' as $$
declare
  guest uuid := private.guest_of(p_wedding, p_session);
begin
  if guest is null then
    raise exception using errcode = 'P0001', message = 'not_signed_in';
  end if;
  return private.reserve_gift(p_wedding, guest, p_gift);
end $$;

-- A guest says "I have bought it" or gives the gift back.
create function public.change_own_reservation(p_wedding uuid, p_session text, p_reservation uuid, p_action text)
returns void
language plpgsql set search_path = '' as $$
declare
  guest uuid := private.guest_of(p_wedding, p_session);
  booking public.reservations;
begin
  if guest is null then
    raise exception using errcode = 'P0001', message = 'not_signed_in';
  end if;
  select * into booking from public.reservations where id = p_reservation and guest_id = guest for update;
  if booking.id is null or booking.status <> 'reserved' or booking.expires_at <= now() then
    raise exception using errcode = 'P0001', message = 'reservation_ended';
  end if;
  if p_action = 'purchased' then
    update public.reservations set status = 'purchased', expires_at = null where id = booking.id;
  elsif p_action = 'cancelled' then
    update public.reservations set status = 'cancelled' where id = booking.id;
  else
    raise exception using errcode = 'P0001', message = 'unknown_action';
  end if;
  insert into public.notifications (wedding_id, kind, message, gift_id)
  select booking.wedding_id, p_action,
         case p_action when 'purchased' then format('%s has bought %s.', u.name, g.title)
                       else format('%s cancelled, so %s is available again.', u.name, g.title) end, g.id
  from public.guests u, public.gifts g where u.id = guest and g.id = booking.gift_id;
end $$;

-- ---------------------------------------------------------------- couple actions

-- extend: give the guest more time. release: free the gift. received / not_received: it arrived, or not yet.
create function public.manage_reservation(p_reservation uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  booking public.reservations;
begin
  select * into booking from public.reservations
  where id = p_reservation and wedding_id in (select private.my_weddings()) for update;
  if booking.id is null then
    raise exception using errcode = 'P0001', message = 'reservation_not_found';
  end if;
  if p_action = 'extend' and booking.status = 'reserved' then
    update public.reservations set reminded_at = null,
      expires_at = greatest(expires_at, now())
        + make_interval(days => (select reservation_days from public.weddings where id = booking.wedding_id))
    where id = booking.id;
  elsif p_action = 'release' and booking.status in ('reserved', 'purchased') then
    update public.reservations set status = 'cancelled' where id = booking.id;
  elsif p_action = 'received' and booking.status in ('reserved', 'purchased') then
    update public.reservations set status = 'received', expires_at = null where id = booking.id;
  elsif p_action = 'not_received' and booking.status = 'received' then
    update public.reservations set status = 'purchased' where id = booking.id;
  else
    raise exception using errcode = 'P0001', message = 'reservation_ended';
  end if;
end $$;

-- Removing a gift: deleted if no guest ever responded, hidden if the response is over, refused if it is still active.
create or replace function public.delete_gift(p_gift uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  gift public.gifts;
begin
  select * into gift from public.gifts
  where id = p_gift and archived_at is null and wedding_id in (select private.my_weddings())
  for update;
  if gift.id is null then
    raise exception using errcode = 'P0001', message = 'gift_not_found';
  end if;
  perform private.expire_overdue(gift.id);
  if exists (select 1 from public.reservations where gift_id = gift.id and status in ('reserved', 'purchased', 'received'))
     or exists (select 1 from public.pledges p join public.gift_groups g on g.id = p.group_id
                where g.gift_id = gift.id and p.status in ('pledged', 'paid'))
     or exists (select 1 from public.cash_gifts where gift_id = gift.id) then
    raise exception using errcode = 'P0001', message = 'gift_in_use';
  end if;
  begin
    delete from public.gift_groups where gift_id = gift.id;
    delete from public.gifts where id = gift.id;
    return gift.image_path;
  exception when foreign_key_violation then
    update public.gifts set archived_at = now() where id = gift.id;
    return null;
  end;
end $$;

-- ---------------------------------------------------------------- the clock

do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('wedwish-reservations', '*/10 * * * *', 'select private.run_reservation_clock()');
exception when others then
  raise notice 'The timer could not start: %. Expired gifts still become free, but notices will wait.', sqlerrm;
end $$;

create function public.reservation_clock_is_on() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  found_job boolean := false;
begin
  if to_regclass('cron.job') is not null then
    execute 'select exists (select 1 from cron.job where jobname = ''wedwish-reservations'' and active)' into found_job;
  end if;
  return found_job;
end $$;

-- ---------------------------------------------------------------- who may call what

revoke all on all functions in schema private from public;
grant execute on function private.fingerprint(text), private.new_token(), private.expire_overdue(uuid),
  private.reserve_gift(uuid, uuid, uuid), private.guest_of(uuid, text) to service_role;

revoke all on function public.create_guest_link(uuid, text, text, uuid) from public, anon, authenticated;
revoke all on function public.use_guest_link(uuid, text) from public, anon, authenticated;
revoke all on function public.find_guest(uuid, text) from public, anon, authenticated;
revoke all on function public.reserve_as_guest(uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.change_own_reservation(uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function public.reservation_clock_is_on() from public, anon, authenticated;
revoke all on function public.manage_reservation(uuid, text) from public, anon;
grant execute on function public.create_guest_link(uuid, text, text, uuid), public.use_guest_link(uuid, text),
  public.find_guest(uuid, text), public.reserve_as_guest(uuid, text, uuid),
  public.change_own_reservation(uuid, text, uuid, text), public.reservation_clock_is_on() to service_role;
grant execute on function public.manage_reservation(uuid, text) to authenticated;

commit;

notify pgrst, 'reload schema';
