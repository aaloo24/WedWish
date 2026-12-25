-- WedWish database, part 7: emails to guests, and faster guest pages.
--
-- How to run: Supabase dashboard > SQL Editor > paste this whole file > Run.
-- Run 0001 to 0006 first. If anything fails, nothing is changed.

begin;

do $$
begin
  if to_regclass('public.page_locks') is null then
    raise exception 'Run 0006_privacy_and_thanks.sql first. Nothing was changed.';
  end if;
  if to_regclass('public.email_queue') is not null then
    raise exception 'This file was already run. Nothing was changed.';
  end if;
end $$;

-- ---------------------------------------------------------------- emails waiting to be sent

-- Gmail allows about 500 a day. Raise this after moving to a bigger email service.
alter table public.settings add column emails_per_day integer not null default 450 check (emails_per_day > 0);

-- The database writes an email here in the same step as the change it is about, so none is lost.
-- Our server sends them later, and tries again if the mail service is down.
create table public.email_queue (
  id bigint generated always as identity primary key,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  guest_id uuid references public.guests (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expiring', 'released', 'group_ready', 'pledge_cancelled', 'thanks', 'upi_changed')),
  about uuid, -- the reservation, pledge or guest it is about
  gift_title text not null default '',
  amount integer,
  attempts integer not null default 0,
  next_try_at timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(guest_id, user_id) = 1)
);
create index on public.email_queue (next_try_at) where sent_at is null;
create index on public.email_queue (wedding_id);
create index on public.email_queue (guest_id);
create index on public.email_queue (user_id);
alter table public.email_queue enable row level security;
revoke all on public.email_queue from public, anon, authenticated;
grant select on public.email_queue to service_role;

create function private.queue_reservation_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'reserved' and old.reminded_at is null and new.reminded_at is not null then
    insert into public.email_queue (wedding_id, guest_id, kind, about, gift_title)
    select new.wedding_id, new.guest_id, 'expiring', new.id, title from public.gifts where id = new.gift_id;
  -- Someone is logged in, so this is the couple. Guests know when they cancel for themselves.
  elsif old.status in ('reserved', 'purchased') and new.status = 'cancelled' and (select auth.uid()) is not null then
    insert into public.email_queue (wedding_id, guest_id, kind, about, gift_title)
    select new.wedding_id, new.guest_id, 'released', new.id, title from public.gifts where id = new.gift_id;
  end if;
  return new;
end $$;
create trigger queue_email after update on public.reservations
  for each row execute function private.queue_reservation_email();

create function private.queue_group_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.email_queue (wedding_id, guest_id, kind, about, gift_title, amount)
  select p.wedding_id, p.guest_id, 'group_ready', p.id, g.title, p.amount
  from public.pledges p join public.gifts g on g.id = new.gift_id
  where p.group_id = new.id and p.status = 'pledged';
  return new;
end $$;
create trigger queue_email after update of status on public.gift_groups
  for each row when (old.status in ('open', 'closed') and new.status in ('reached', 'accepted'))
  execute function private.queue_group_email();

create function private.queue_pledge_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.email_queue (wedding_id, guest_id, kind, about, gift_title, amount)
  select new.wedding_id, new.guest_id, 'pledge_cancelled', new.id, g.title, new.amount
  from public.gift_groups x join public.gifts g on g.id = x.gift_id where x.id = new.group_id;
  return new;
end $$;
create trigger queue_email after update of status on public.pledges
  for each row when (old.status = 'pledged' and new.status = 'cancelled') execute function private.queue_pledge_email();

create function private.queue_thanks_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- A corrected message replaces one that has not left yet.
  delete from public.email_queue where guest_id = new.guest_id and kind = 'thanks' and sent_at is null;
  insert into public.email_queue (wedding_id, guest_id, kind, about, next_try_at)
  values (new.wedding_id, new.guest_id, 'thanks', new.guest_id, now() + interval '5 minutes'); -- time to press Undo
  return new;
end $$;
create trigger queue_email after insert or update on public.thank_yous
  for each row execute function private.queue_thanks_email();

create function private.queue_upi_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.email_queue (wedding_id, user_id, kind)
  select new.id, user_id, 'upi_changed' from public.wedding_hosts where wedding_id = new.id;
  return new;
end $$;
create trigger queue_upi_email after update of upi_id on public.weddings
  for each row when (old.upi_id is distinct from new.upi_id) execute function private.queue_upi_email();

-- Hands our server the next emails, with everything needed to write them. Each is lent for ten
-- minutes, then longer each time. If it was not marked as sent by then, it is tried again, up to five times.
create function public.take_emails(p_most integer default 10)
returns table (id bigint, kind text, gift_title text, amount integer, note text, upi_id text,
               to_email text, to_name text, slug text, first_name text, second_name text, expires_at timestamptz)
language plpgsql set search_path = '' as $$
begin
  -- Clean up, and drop what is no longer true or too late to help.
  delete from public.email_queue q
  where q.sent_at < now() - interval '30 days'
     or (q.sent_at is null and (q.attempts >= 5 or q.created_at < now() - interval '1 day'
       or not exists (select 1 from public.weddings w where w.id = q.wedding_id and w.status = 'active')
       or (q.kind = 'expiring' and not exists (select 1 from public.reservations r where r.id = q.about and r.status = 'reserved'))
       or (q.kind = 'group_ready' and not exists (select 1 from public.pledges p where p.id = q.about and p.status = 'pledged'))
       or (q.kind = 'thanks' and not exists (select 1 from public.thank_yous t where t.guest_id = q.about))));
  return query
  with next as (
    select q.id from public.email_queue q
    where q.sent_at is null and q.next_try_at <= now()
    order by q.next_try_at limit least(p_most, 50) for update skip locked
  ), lent as (
    update public.email_queue q
    set attempts = q.attempts + 1, next_try_at = now() + interval '10 minutes' * (q.attempts + 1)
    from next where q.id = next.id returning q.*
  )
  select l.id, l.kind, l.gift_title, l.amount, t.note, w.upi_id,
         coalesce(g.email, u.email::text), coalesce(g.name, w.first_name || ' and ' || w.second_name),
         w.slug, w.first_name, w.second_name, r.expires_at
  from lent l
  join public.weddings w on w.id = l.wedding_id
  left join public.guests g on g.id = l.guest_id
  left join auth.users u on u.id = l.user_id
  left join public.thank_yous t on l.kind = 'thanks' and t.guest_id = l.about
  left join public.reservations r on l.kind = 'expiring' and r.id = l.about;
end $$;
-- Reading auth.users needs the owner's rights. Only our server may call this.
alter function public.take_emails(integer) security definer;

create function public.email_was_sent(p_id bigint) returns void
language sql security definer set search_path = '' as $$
  update public.email_queue set sent_at = now() where id = p_id;
$$;

-- ---------------------------------------------------------------- one request instead of five for a guest page

create function public.open_page(p_slug text, p_session text default null) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'wedding', jsonb_build_object(
      'id', w.id, 'slug', w.slug, 'first_name', w.first_name, 'second_name', w.second_name,
      'wedding_date', w.wedding_date, 'venue', w.venue, 'welcome_message', w.welcome_message,
      'photo_path', w.photo_path, 'reservation_days', w.reservation_days, 'status', w.status),
    'lock', l.password_hash,
    'guest', case when g.id is not null then jsonb_build_object('id', g.id, 'name', g.name, 'email', g.email) end)
  from public.weddings w
  left join public.page_locks l on l.wedding_id = w.id
  left join public.guests g on g.id = private.guest_of(w.id, p_session)
  where w.slug = p_slug;
$$;

-- ---------------------------------------------------------------- who may call what

revoke all on function private.queue_reservation_email(), private.queue_group_email(), private.queue_pledge_email(),
  private.queue_thanks_email(), private.queue_upi_email() from public;
revoke all on function public.take_emails(integer) from public, anon, authenticated;
revoke all on function public.email_was_sent(bigint) from public, anon, authenticated;
revoke all on function public.open_page(text, text) from public, anon, authenticated;
grant execute on function public.take_emails(integer), public.email_was_sent(bigint), public.open_page(text, text) to service_role;

commit;

notify pgrst, 'reload schema';
