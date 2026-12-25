-- WedWish database, part 4: group pledges and cash gifts by UPI.
--
-- How to run: Supabase dashboard > SQL Editor > paste this whole file > Run.
-- Run 0001, 0002 and 0003 first. If anything fails, nothing is changed.
--
-- WedWish never touches the money. Guests pay the couple's own UPI ID, say so
-- here, and the couple confirms after checking their bank.

begin;

do $$
begin
  if to_regclass('public.guest_links') is null then
    raise exception 'Run 0003_reservations.sql first. Nothing was changed.';
  end if;
  if to_regprocedure('public.group_progress(uuid)') is not null then
    raise exception 'This file was already run. Nothing was changed.';
  end if;
end $$;

-- ---------------------------------------------------------------- tables

-- The rule from file 0001 asked for more repeats than Postgres allows, so no UPI ID could be saved.
alter table public.weddings drop constraint weddings_upi_id_check;
alter table public.weddings add constraint weddings_upi_id_check
  check (upi_id ~ '^[A-Za-z0-9._-]{2,100}@[A-Za-z0-9.-]{2,64}$');

-- open:      guests can join
-- closed:    the date passed before the target was reached; the couple decides
-- reached:   the target is reached, guests pay
-- accepted:  the couple took a partial amount, guests pay
-- completed: all the money has arrived
alter table public.gift_groups drop constraint gift_groups_status_check;
alter table public.gift_groups add constraint gift_groups_status_check
  check (status in ('open', 'closed', 'reached', 'accepted', 'completed', 'cancelled'));

-- pledged: promised. claimed: the guest says they paid. paid: the couple saw the money.
alter table public.pledges drop constraint pledges_status_check;
alter table public.pledges add constraint pledges_status_check
  check (status in ('pledged', 'claimed', 'paid', 'withdrawn', 'cancelled'));
alter table public.pledges alter column status set default 'pledged';
drop index public.one_active_pledge_per_guest;
create unique index one_active_pledge_per_guest
  on public.pledges (group_id, guest_id) where status in ('pledged', 'claimed', 'paid');
create index on public.pledges (group_id, status);

alter table public.guest_links add column amount integer check (amount > 0);
alter table public.guest_links add column show_name boolean not null default false;

-- ---------------------------------------------------------------- helpers

-- 125000 becomes ₹1,25,000
create function private.rupees(p_amount bigint) returns text
language sql immutable set search_path = '' as $$
  select '₹' || case when length(p_amount::text) <= 3 then p_amount::text
    else regexp_replace(left(p_amount::text, -3), '(\d)(?=(\d\d)+$)', '\1,', 'g') || ',' || right(p_amount::text, 3) end;
$$;

create function private.notify_couple(p_wedding uuid, p_kind text, p_gift uuid, p_message text) returns void
language sql set search_path = '' as $$
  insert into public.notifications (wedding_id, kind, message, gift_id)
  values (p_wedding, p_kind, left(p_message, 300), p_gift);
$$;

create function private.pledged_total(p_group uuid) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(amount), 0) from public.pledges
  where group_id = p_group and status in ('pledged', 'claimed', 'paid');
$$;

-- A new group closes a week before the wedding, unless that is already too soon.
create or replace function private.sync_gift_group() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  closing timestamptz;
begin
  if new.kind = 'group' then
    if tg_op = 'INSERT' then
      select ((wedding_date - 6)::timestamp at time zone 'Asia/Kolkata') - interval '1 second' into closing
      from public.weddings where id = new.wedding_id;
      insert into public.gift_groups (wedding_id, gift_id, target, closes_at)
      values (new.wedding_id, new.id, new.price, case when closing > now() + interval '1 day' then closing end);
    elsif new.price is distinct from old.price then
      if exists (select 1 from public.pledges p join public.gift_groups g on g.id = p.group_id
                 where g.gift_id = new.id and p.status in ('pledged', 'claimed', 'paid')) then
        raise exception using errcode = 'P0001', message = 'group_has_pledges';
      end if;
      update public.gift_groups set target = new.price where gift_id = new.id;
    end if;
  end if;
  return new;
end $$;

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
                where g.gift_id = gift.id and p.status in ('pledged', 'claimed', 'paid'))
     or exists (select 1 from public.cash_gifts where gift_id = gift.id and status in ('claimed', 'confirmed')) then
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

-- Totals for every group gift of a wedding. A couple can only ask about their own.
create function public.group_progress(p_wedding uuid)
returns table (gift_id uuid, group_id uuid, target integer, status text, closes_at timestamptz,
               pledged bigint, paid bigint, people bigint)
language sql stable set search_path = '' as $$
  select g.gift_id, g.id, g.target,
    case when g.status = 'open' and g.closes_at <= now() then 'closed' else g.status end,
    g.closes_at,
    coalesce(sum(p.amount), 0),
    coalesce(sum(p.amount) filter (where p.status = 'paid'), 0),
    count(p.id)
  from public.gift_groups g
  left join public.pledges p on p.group_id = g.id and p.status in ('pledged', 'claimed', 'paid')
  where g.wedding_id = p_wedding
  group by g.id;
$$;

-- ---------------------------------------------------------------- pledging

-- The one place where a pledge is made or changed. The total can never pass the target.
create function private.make_pledge(p_wedding uuid, p_guest uuid, p_gift uuid, p_amount integer, p_show_name boolean)
returns void
language plpgsql set search_path = '' as $$
declare
  grp public.gift_groups;
  gift public.gifts;
  mine public.pledges;
  room bigint;
begin
  select * into gift from public.gifts
  where id = p_gift and wedding_id = p_wedding and kind = 'group' and archived_at is null;
  -- Guests who pledge at the same moment take turns here.
  select * into grp from public.gift_groups where gift_id = gift.id for no key update;
  if grp.id is null then
    raise exception using errcode = 'P0001', message = 'gift_not_available';
  end if;
  select * into mine from public.pledges
  where group_id = grp.id and guest_id = p_guest and status in ('pledged', 'claimed', 'paid');
  if mine.status in ('claimed', 'paid') then
    raise exception using errcode = 'P0001', message = 'already_paid';
  end if;
  if not (grp.status = 'open' and (grp.closes_at is null or grp.closes_at > now()))
     and not (grp.status = 'reached' and mine.id is null) then
    raise exception using errcode = 'P0001', message = 'group_not_open';
  end if;

  room := grp.target - private.pledged_total(grp.id) + coalesce(mine.amount, 0);
  if room <= 0 then
    raise exception using errcode = 'P0001', message = 'group_not_open';
  end if;
  if p_amount > room then
    raise exception using errcode = 'P0001', message = 'amount_too_high';
  end if;
  if p_amount is null or p_amount < least(100, room) then
    raise exception using errcode = 'P0001', message = 'amount_too_low';
  end if;

  if mine.id is null then
    insert into public.pledges (wedding_id, group_id, guest_id, amount, show_name_to_group)
    values (p_wedding, grp.id, p_guest, p_amount, p_show_name);
  else
    update public.pledges set amount = p_amount, show_name_to_group = p_show_name where id = mine.id;
  end if;
  if mine.id is null or mine.amount <> p_amount then
    perform private.notify_couple(p_wedding, 'group_pledge', gift.id,
      format('%s pledged %s towards %s.', name, private.rupees(p_amount), gift.title)) from public.guests where id = p_guest;
  end if;
  if p_amount = room and grp.status = 'open' then
    update public.gift_groups set status = 'reached' where id = grp.id;
    perform private.notify_couple(p_wedding, 'group_reached', gift.id,
      format('The group for %s reached %s. Guests can now pay you by UPI.', gift.title, private.rupees(grp.target)));
  end if;
end $$;

-- Money goes to this ID, so both partners are told whenever it changes.
create function private.tell_upi_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify_couple(new.id, 'upi_changed', null,
    case when new.upi_id is null then 'Your UPI ID was removed. Guests cannot pay until you add one.'
      else format('Guests now pay to the UPI ID %s. If you did not change this, log in and correct it.', new.upi_id) end);
  return new;
end $$;
create trigger tell_upi_change after update of upi_id on public.weddings
  for each row when (old.upi_id is distinct from new.upi_id) execute function private.tell_upi_change();

-- When nothing is left to collect, the group is complete.
create function private.finish_group(p_group uuid) returns void
language sql set search_path = '' as $$
  update public.gift_groups g set status = 'completed'
  where g.id = p_group and g.status in ('reached', 'accepted')
    and (g.status = 'accepted' or private.pledged_total(g.id) >= g.target)
    and exists (select 1 from public.pledges where group_id = g.id and status = 'paid')
    and not exists (select 1 from public.pledges where group_id = g.id and status in ('pledged', 'claimed'));
$$;

create function public.pledge_as_guest(p_wedding uuid, p_session text, p_gift uuid, p_amount integer, p_show_name boolean)
returns void
language plpgsql set search_path = '' as $$
declare
  guest uuid := private.guest_of(p_wedding, p_session);
begin
  if guest is null then
    raise exception using errcode = 'P0001', message = 'not_signed_in';
  end if;
  perform private.make_pledge(p_wedding, guest, p_gift, p_amount, p_show_name);
end $$;

-- withdraw: leave the group before paying. claimed: the guest says they have paid.
create function public.change_own_pledge(p_wedding uuid, p_session text, p_gift uuid, p_action text) returns void
language plpgsql set search_path = '' as $$
declare
  guest uuid := private.guest_of(p_wedding, p_session);
  grp public.gift_groups;
  mine public.pledges;
  title text;
  who text;
begin
  if guest is null then
    raise exception using errcode = 'P0001', message = 'not_signed_in';
  end if;
  select * into grp from public.gift_groups where gift_id = p_gift and wedding_id = p_wedding for no key update;
  select * into mine from public.pledges
  where group_id = grp.id and guest_id = guest and status = 'pledged' for update;
  if mine.id is null then
    raise exception using errcode = 'P0001', message = 'pledge_ended';
  end if;
  select g.title into title from public.gifts g where g.id = p_gift;
  select name into who from public.guests where id = guest;

  if p_action = 'withdraw' then
    update public.pledges set status = 'withdrawn' where id = mine.id;
    perform private.notify_couple(p_wedding, 'group_pledge', p_gift,
      format('%s withdrew a pledge of %s for %s.', who, private.rupees(mine.amount), title));
    perform private.finish_group(grp.id);
  elsif p_action = 'claimed' and grp.status in ('reached', 'accepted') then
    update public.pledges set status = 'claimed' where id = mine.id;
    perform private.notify_couple(p_wedding, 'money_claimed', p_gift,
      format('%s says they paid %s for %s. Check your bank, then confirm.', who, private.rupees(mine.amount), title));
  else
    raise exception using errcode = 'P0001', message = 'pledge_ended';
  end if;
end $$;

-- ---------------------------------------------------------------- cash gifts

create function public.record_cash_gift(p_wedding uuid, p_session text, p_gift uuid, p_amount integer, p_note text)
returns void
language plpgsql set search_path = '' as $$
declare
  guest uuid := private.guest_of(p_wedding, p_session);
  title text;
begin
  if guest is null then
    raise exception using errcode = 'P0001', message = 'not_signed_in';
  end if;
  select g.title into title from public.gifts g join public.weddings w on w.id = g.wedding_id
  where g.id = p_gift and g.wedding_id = p_wedding and g.kind = 'cash' and g.archived_at is null and w.upi_id is not null;
  if title is null then
    raise exception using errcode = 'P0001', message = 'gift_not_available';
  end if;
  if p_amount is null or p_amount < 1 then
    raise exception using errcode = 'P0001', message = 'amount_too_low';
  end if;
  perform 1 from public.guests where id = guest for no key update; -- one at a time for each guest
  if (select count(*) from public.cash_gifts where guest_id = guest and status = 'claimed') >= 5 then
    raise exception using errcode = 'P0001', message = 'too_many_claims';
  end if;
  insert into public.cash_gifts (wedding_id, gift_id, guest_id, amount, note)
  values (p_wedding, p_gift, guest, p_amount, btrim(coalesce(p_note, '')));
  perform private.notify_couple(p_wedding, 'money_claimed', p_gift,
    format('%s says they gave %s for %s. Check your bank, then confirm.', name, private.rupees(p_amount), title))
  from public.guests where id = guest;
end $$;

-- ---------------------------------------------------------------- guest links now cover all three kinds of gift

drop function public.create_guest_link(uuid, text, text, uuid);
create function public.create_guest_link(p_wedding uuid, p_email text, p_name text default null, p_gift uuid default null,
                                         p_amount integer default null, p_show_name boolean default false)
returns text
language plpgsql set search_path = '' as $$
declare
  token text := private.new_token();
  gift_kind text;
begin
  if not exists (select 1 from public.weddings where id = p_wedding and status = 'active') then
    raise exception using errcode = 'P0001', message = 'wedding_not_open';
  end if;
  if p_gift is null then
    if not exists (select 1 from public.guests where wedding_id = p_wedding and email = lower(btrim(p_email))) then
      return null;
    end if;
  else
    select kind into gift_kind from public.gifts where id = p_gift and wedding_id = p_wedding and archived_at is null;
    if gift_kind is null then
      raise exception using errcode = 'P0001', message = 'gift_not_available';
    end if;
  end if;
  insert into public.guest_links (wedding_id, gift_id, name, email, token_hash, amount, show_name)
  values (p_wedding, p_gift, btrim(p_name), lower(btrim(p_email)), private.fingerprint(token),
          case when gift_kind = 'group' then p_amount end, p_show_name);
  return token;
end $$;

create or replace function public.use_guest_link(p_wedding uuid, p_token text) returns jsonb
language plpgsql set search_path = '' as $$
declare
  link public.guest_links;
  guest uuid;
  session text := private.new_token();
  gift_kind text;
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
    select kind into gift_kind from public.gifts where id = link.gift_id;
    begin
      if gift_kind = 'single' then
        outcome := private.reserve_gift(p_wedding, guest, link.gift_id);
      elsif gift_kind = 'group' then
        perform private.make_pledge(p_wedding, guest, link.gift_id, link.amount, link.show_name);
        outcome := 'pledged';
      else
        outcome := 'cash';
      end if;
    exception when raise_exception then
      outcome := sqlerrm; -- the guest is still signed in, and sees why it did not work
    end;
  end if;
  return jsonb_build_object('outcome', outcome, 'session', session, 'gift', link.gift_id, 'kind', gift_kind);
end $$;

-- ---------------------------------------------------------------- couple actions

-- accept: take what is pledged and start collecting. cancel: stop, before any money has moved.
-- open: open again. date: change the closing date. An empty date means no closing date.
create function public.manage_group(p_group uuid, p_action text, p_closes_at timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  grp public.gift_groups;
begin
  select * into grp from public.gift_groups
  where id = p_group and wedding_id in (select private.my_weddings()) for no key update;
  if grp.id is null then
    raise exception using errcode = 'P0001', message = 'group_not_found';
  end if;
  if p_action in ('open', 'date') and p_closes_at <= now() then
    raise exception using errcode = 'P0001', message = 'date_in_past';
  end if;

  if p_action = 'accept' and (grp.status in ('open', 'closed')
       or (grp.status = 'reached' and private.pledged_total(grp.id) < grp.target)) then
    if private.pledged_total(grp.id) = 0 then
      raise exception using errcode = 'P0001', message = 'nothing_pledged';
    end if;
    if not exists (select 1 from public.weddings where id = grp.wedding_id and upi_id is not null) then
      raise exception using errcode = 'P0001', message = 'upi_needed';
    end if;
    update public.gift_groups set status = 'accepted' where id = grp.id;
    perform private.finish_group(grp.id);
  elsif p_action = 'cancel' and grp.status in ('open', 'closed', 'reached', 'accepted') then
    if exists (select 1 from public.pledges where group_id = grp.id and status in ('claimed', 'paid')) then
      raise exception using errcode = 'P0001', message = 'group_has_payments';
    end if;
    update public.pledges set status = 'cancelled' where group_id = grp.id and status = 'pledged';
    update public.gift_groups set status = 'cancelled' where id = grp.id;
  elsif p_action = 'open' and grp.status in ('open', 'closed', 'cancelled') then
    update public.gift_groups set status = 'open', closes_at = p_closes_at where id = grp.id;
  elsif p_action = 'date' and grp.status = 'open' then
    update public.gift_groups set closes_at = p_closes_at where id = grp.id;
  else
    raise exception using errcode = 'P0001', message = 'group_changed';
  end if;
end $$;

-- received / not_received: whether a guest's money arrived. remove: drop someone who will not pay.
create function public.manage_pledge(p_pledge uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  grp public.gift_groups;
  pledge public.pledges;
begin
  select g.* into grp from public.gift_groups g join public.pledges p on p.group_id = g.id
  where p.id = p_pledge and g.wedding_id in (select private.my_weddings()) for no key update of g;
  select * into pledge from public.pledges where id = p_pledge and group_id = grp.id for update;
  if pledge.id is null then
    raise exception using errcode = 'P0001', message = 'group_not_found';
  end if;
  if p_action = 'received' and pledge.status in ('pledged', 'claimed') and grp.status in ('reached', 'accepted') then
    update public.pledges set status = 'paid' where id = pledge.id;
    perform private.finish_group(grp.id);
  elsif p_action = 'remove' and pledge.status = 'pledged' then
    update public.pledges set status = 'cancelled' where id = pledge.id;
    perform private.finish_group(grp.id);
  elsif p_action = 'not_received' and pledge.status in ('claimed', 'paid') then
    update public.pledges set status = 'pledged' where id = pledge.id;
    update public.gift_groups set status = 'accepted' where id = grp.id and status = 'completed';
  else
    raise exception using errcode = 'P0001', message = 'group_changed';
  end if;
end $$;

create function public.manage_cash_gift(p_cash_gift uuid, p_received boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.cash_gifts set status = case when p_received then 'confirmed' else 'not_received' end
  where id = p_cash_gift and wedding_id in (select private.my_weddings());
  if not found then
    raise exception using errcode = 'P0001', message = 'cash_gift_not_found';
  end if;
end $$;

-- ---------------------------------------------------------------- the clock also closes groups

create or replace function private.run_reservation_clock() returns void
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

  with due as (
    select id from public.gift_groups where status = 'open' and closes_at <= now() for no key update skip locked
  ), ended as (
    update public.gift_groups g set status = 'closed' from due where g.id = due.id
    returning g.id, g.wedding_id, g.gift_id, g.target
  )
  insert into public.notifications (wedding_id, kind, message, gift_id)
  select e.wedding_id, 'group_closed',
    format('The group for %s ended at %s of %s. Accept this amount, or cancel the gift.', g.title,
           private.rupees(private.pledged_total(e.id)), private.rupees(e.target)), g.id
  from ended e join public.gifts g on g.id = e.gift_id where g.archived_at is null;

  delete from public.guest_links where expires_at < now() - interval '7 days';
  delete from public.guest_sessions where expires_at < now();
  delete from public.rate_limits where window_start < now() - interval '2 days';
end $$;

-- ---------------------------------------------------------------- who may call what

revoke all on all functions in schema private from public;
grant execute on function private.rupees(bigint), private.notify_couple(uuid, text, uuid, text),
  private.pledged_total(uuid), private.make_pledge(uuid, uuid, uuid, integer, boolean),
  private.finish_group(uuid) to service_role;

revoke all on function public.create_guest_link(uuid, text, text, uuid, integer, boolean) from public, anon, authenticated;
revoke all on function public.pledge_as_guest(uuid, text, uuid, integer, boolean) from public, anon, authenticated;
revoke all on function public.change_own_pledge(uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function public.record_cash_gift(uuid, text, uuid, integer, text) from public, anon, authenticated;
revoke all on function public.group_progress(uuid) from public, anon;
revoke all on function public.manage_group(uuid, text, timestamptz) from public, anon;
revoke all on function public.manage_pledge(uuid, text) from public, anon;
revoke all on function public.manage_cash_gift(uuid, boolean) from public, anon;
grant execute on function public.create_guest_link(uuid, text, text, uuid, integer, boolean),
  public.pledge_as_guest(uuid, text, uuid, integer, boolean), public.change_own_pledge(uuid, text, uuid, text),
  public.record_cash_gift(uuid, text, uuid, integer, text) to service_role;
grant execute on function public.group_progress(uuid) to authenticated, service_role;
grant execute on function public.manage_group(uuid, text, timestamptz), public.manage_pledge(uuid, text),
  public.manage_cash_gift(uuid, boolean) to authenticated;

commit;

notify pgrst, 'reload schema';
