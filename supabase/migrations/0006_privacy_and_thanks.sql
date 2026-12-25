-- WedWish database, part 6B: page password, closing and deleting a wedding, thank-yous.
--
-- How to run: Supabase dashboard > SQL Editor > paste this whole file > Run.
-- Run 0001 to 0005 first. If anything fails, nothing is changed.

begin;

do $$
begin
  if to_regprocedure('public.wedding_numbers(uuid)') is null then
    raise exception 'Run 0005_gift_ideas_and_numbers.sql first. Nothing was changed.';
  end if;
  if to_regclass('public.page_locks') is not null then
    raise exception 'This file was already run. Nothing was changed.';
  end if;
end $$;

-- ---------------------------------------------------------------- page password

-- Only a scrambled form of the password is kept, and only our server can read it.
create table public.page_locks (
  wedding_id uuid primary key references public.weddings (id) on delete cascade,
  password_hash text not null check (length(password_hash) between 40 and 300),
  updated_at timestamptz not null default now()
);
alter table public.page_locks enable row level security;
revoke all on public.page_locks from public, anon, authenticated;
grant select, insert, update, delete on public.page_locks to service_role;

-- ---------------------------------------------------------------- closing and deleting

-- Closing hides the page from guests and keeps everything. Opening again needs a free place.
create function public.set_page_open(p_open boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  wedding public.weddings;
begin
  select * into wedding from public.weddings where id in (select private.my_weddings()) for update;
  if wedding.id is null or wedding.status = 'draft' then
    raise exception using errcode = 'P0001', message = 'not_published';
  end if;
  if (wedding.status = 'active') = p_open then return; end if;
  if p_open then
    perform 1 from public.settings for update; -- couples who open together take turns
    if (select count(*) from public.weddings where status = 'active')
       >= (select max_active_weddings from public.settings) then
      raise exception using errcode = 'P0001', message = 'no_space';
    end if;
  end if;
  update public.weddings set status = case when p_open then 'active' else 'closed' end where id = wedding.id;
  insert into public.audit_logs (wedding_id, user_id, action)
  values (wedding.id, (select auth.uid()), case when p_open then 'wedding_opened' else 'wedding_closed' end);
end $$;

-- The record of a fee stays for the accounts, without any link to the people.
alter table public.payments alter column wedding_id drop not null;
alter table public.payments drop constraint payments_wedding_id_fkey;
alter table public.payments add constraint payments_wedding_id_fkey
  foreign key (wedding_id) references public.weddings (id) on delete set null;

-- Our server calls this after checking who is logged in, then removes the photos.
create function public.delete_wedding(p_user uuid) returns uuid
language plpgsql set search_path = '' as $$
declare
  wedding uuid;
begin
  select w.id into wedding from public.weddings w
  join public.wedding_hosts h on h.wedding_id = w.id where h.user_id = p_user for update of w;
  if wedding is null then
    raise exception using errcode = 'P0001', message = 'no_wedding';
  end if;
  delete from public.weddings where id = wedding;
  insert into public.audit_logs (action) values ('wedding_deleted');
  return wedding;
end $$;

-- ---------------------------------------------------------------- guests and thank-yous

create table public.thank_yous (
  guest_id uuid primary key,
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  note text not null default '' check (length(note) <= 500),
  thanked_at timestamptz not null default now(),
  foreign key (guest_id, wedding_id) references public.guests (id, wedding_id) on delete cascade
);
create index on public.thank_yous (wedding_id);
alter table public.thank_yous enable row level security;
revoke all on public.thank_yous from public, anon, authenticated;
grant select on public.thank_yous to service_role;
grant select, delete on public.thank_yous to authenticated;
create policy "Couples see and undo their thank-yous" on public.thank_yous for all to authenticated
  using (wedding_id in (select private.my_weddings()));

-- Everyone who responded, what they give, and whether a thank-you is due. It runs with the
-- couple's own rights, so another wedding's list is always empty.
-- A gift that arrives after a thank-you makes a new one due.
create function public.guest_list(p_wedding uuid)
returns table (id uuid, name text, gifts jsonb, to_thank boolean, note text, thanked_at timestamptz)
language sql stable set search_path = '' as $$
  with given as (
    select r.guest_id, r.gift_id, r.status as state, null::integer as amount, r.created_at,
           case when r.status = 'received' then r.updated_at end as arrived_at
    from public.reservations r
    where r.wedding_id = p_wedding and (r.status in ('purchased', 'received') or (r.status = 'reserved' and r.expires_at > now()))
    union all
    select p.guest_id, g.gift_id, p.status, p.amount, p.created_at, case when p.status = 'paid' then p.updated_at end
    from public.pledges p join public.gift_groups g on g.id = p.group_id
    where p.wedding_id = p_wedding and p.status in ('pledged', 'claimed', 'paid')
    union all
    select c.guest_id, c.gift_id, c.status, c.amount, c.created_at, case when c.status = 'confirmed' then c.updated_at end
    from public.cash_gifts c
    where c.wedding_id = p_wedding and c.status in ('claimed', 'confirmed')
  )
  select u.id, u.name,
    coalesce(jsonb_agg(jsonb_build_object('title', x.title, 'state', given.state, 'amount', given.amount)
             order by given.created_at) filter (where x.id is not null), '[]'),
    coalesce(max(given.arrived_at) > coalesce(t.thanked_at, '-infinity'), false),
    t.note, t.thanked_at
  from public.guests u
  left join given on given.guest_id = u.id
  left join public.gifts x on x.id = given.gift_id
  left join public.thank_yous t on t.guest_id = u.id
  where u.wedding_id = p_wedding
  group by u.id, u.name, t.note, t.thanked_at
  order by 4 desc, lower(u.name), u.id;
$$;

create function public.thank_guest(p_guest uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  wedding uuid;
begin
  select g.wedding_id into wedding from public.guests g
  where g.id = p_guest and g.wedding_id in (select private.my_weddings());
  if wedding is null or not (
       exists (select 1 from public.reservations where guest_id = p_guest and status = 'received')
    or exists (select 1 from public.pledges where guest_id = p_guest and status = 'paid')
    or exists (select 1 from public.cash_gifts where guest_id = p_guest and status = 'confirmed')) then
    raise exception using errcode = 'P0001', message = 'nothing_received';
  end if;
  insert into public.thank_yous (guest_id, wedding_id, note) values (p_guest, wedding, btrim(coalesce(p_note, '')))
  on conflict (guest_id) do update set note = excluded.note, thanked_at = now();
end $$;

-- ---------------------------------------------------------------- who may call what

revoke all on function public.set_page_open(boolean) from public, anon;
revoke all on function public.guest_list(uuid) from public, anon;
revoke all on function public.thank_guest(uuid, text) from public, anon;
revoke all on function public.delete_wedding(uuid) from public, anon, authenticated;
grant execute on function public.set_page_open(boolean), public.guest_list(uuid), public.thank_guest(uuid, text) to authenticated;
grant execute on function public.delete_wedding(uuid) to service_role;

commit;

notify pgrst, 'reload schema';
