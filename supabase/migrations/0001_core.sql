-- WedWish database, part 1: tables, privacy rules and couple accounts.
--
-- How to run: Supabase dashboard > SQL Editor > paste this whole file > Run.
-- It runs as one unit. If anything fails, nothing is changed.
--
-- Who can reach what:
--   anon           a visitor who is not logged in. No direct access to any table.
--   authenticated  a logged-in couple. Only rows of their own wedding.
--   service_role   our server, using the secret key. Guests always go through the server.

begin;

do $$
begin
  if to_regclass('public.weddings') is not null then
    raise exception 'The WedWish tables already exist. Nothing was changed.';
  end if;
end $$;

-- ---------------------------------------------------------------- settings

-- One row. Change these numbers to grow; no code change is needed.
create table public.settings (
  only_row boolean primary key default true check (only_row),
  max_active_weddings integer not null default 1 check (max_active_weddings > 0),
  max_guests_per_wedding integer not null default 1000 check (max_guests_per_wedding > 0),
  wedding_price integer not null default 5000 check (wedding_price >= 0) -- rupees
);
insert into public.settings default values;

-- ---------------------------------------------------------------- weddings and couples

create table public.weddings (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  first_name text not null check (length(btrim(first_name)) between 1 and 40),
  second_name text not null check (length(btrim(second_name)) between 1 and 40),
  wedding_date date,
  venue text not null default '' check (length(venue) <= 120),
  welcome_message text not null default '' check (length(welcome_message) <= 1000),
  photo_path text,
  reservation_days integer not null default 7 check (reservation_days between 1 and 60),
  upi_id text check (upi_id ~ '^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9.-]{2,64}$'),
  upi_name text check (length(upi_name) <= 80),
  status text not null default 'draft' check (status in ('draft', 'active', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wedding_hosts (
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade, -- one wedding per account
  created_at timestamptz not null default now(),
  primary key (wedding_id, user_id)
);

-- Links that let one partner invite the other. Only a fingerprint of the link is kept.
create table public.host_invites (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  token_hash text not null unique,
  created_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.host_invites (wedding_id);
create index on public.host_invites (created_by);

-- ---------------------------------------------------------------- guests and gifts

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (wedding_id, email),
  unique (id, wedding_id)
);

create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  kind text not null default 'single' check (kind in ('single', 'group', 'cash')),
  title text not null check (length(btrim(title)) between 1 and 120),
  description text not null default '' check (length(description) <= 1000),
  category text not null default 'Other' check (length(btrim(category)) between 1 and 40),
  priority text not null default 'preferred' check (priority in ('essential', 'preferred', 'dream')),
  price integer check (price between 1 and 10000000), -- rupees; empty is allowed for cash gifts only
  product_url text check (product_url ~* '^https://' and length(product_url) <= 2000),
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  check (kind = 'cash' or price is not null)
);
create index on public.gifts (wedding_id, created_at);

-- Every row below names its wedding, and the paired keys make it impossible to
-- link a guest or a gift from a different wedding.
create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  gift_id uuid not null,
  guest_id uuid not null,
  status text not null default 'pending'
    check (status in ('pending', 'reserved', 'purchased', 'received', 'cancelled', 'expired')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (gift_id, wedding_id) references public.gifts (id, wedding_id),
  foreign key (guest_id, wedding_id) references public.guests (id, wedding_id)
);
-- The rule that stops two guests from getting the same gift.
create unique index one_active_reservation_per_gift
  on public.reservations (gift_id) where status in ('reserved', 'purchased', 'received');
create index on public.reservations (wedding_id, status);
create index on public.reservations (guest_id);
create index on public.reservations (expires_at) where status in ('pending', 'reserved');

create table public.gift_groups (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  gift_id uuid not null unique,
  target integer not null check (target > 0),
  status text not null default 'open' check (status in ('open', 'reached', 'closed', 'accepted', 'cancelled')),
  closes_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, wedding_id),
  foreign key (gift_id, wedding_id) references public.gifts (id, wedding_id)
);
create index on public.gift_groups (wedding_id);

create table public.pledges (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  group_id uuid not null,
  guest_id uuid not null,
  amount integer not null check (amount > 0),
  show_name_to_group boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'pledged', 'paid', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (group_id, wedding_id) references public.gift_groups (id, wedding_id),
  foreign key (guest_id, wedding_id) references public.guests (id, wedding_id)
);
create unique index one_active_pledge_per_guest
  on public.pledges (group_id, guest_id) where status in ('pledged', 'paid');
create index on public.pledges (wedding_id);
create index on public.pledges (guest_id);

-- Money goes straight to the couple by UPI. This only records what a guest says they paid.
create table public.cash_gifts (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  gift_id uuid,
  guest_id uuid not null,
  amount integer not null check (amount > 0),
  note text not null default '' check (length(note) <= 500),
  status text not null default 'claimed' check (status in ('claimed', 'confirmed', 'not_received')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (gift_id, wedding_id) references public.gifts (id, wedding_id),
  foreign key (guest_id, wedding_id) references public.guests (id, wedding_id)
);
create index on public.cash_gifts (wedding_id, status);
create index on public.cash_gifts (gift_id);
create index on public.cash_gifts (guest_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id) on delete cascade,
  kind text not null,
  message text not null check (length(message) <= 300),
  gift_id uuid references public.gifts (id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (wedding_id, created_at desc);
create index on public.notifications (gift_id);

-- ---------------------------------------------------------------- gift quiz

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  title text not null unique,
  category text not null,
  price integer not null check (price > 0),
  image text,
  tags text[] not null default '{}',
  is_active boolean not null default true
);

create table public.quiz_answers (
  wedding_id uuid primary key references public.weddings (id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and length(answers::text) <= 5000),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- payments and safety, server only

create table public.coupons (
  code text primary key check (code = upper(code)),
  percent_off integer not null check (percent_off between 1 and 100),
  max_uses integer check (max_uses > 0), -- empty means no limit
  times_used integer not null default 0 check (times_used >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (max_uses is null or times_used <= max_uses)
);
insert into public.coupons (code, percent_off) values ('ALOK24', 100);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid not null references public.weddings (id),
  amount integer not null check (amount >= 0), -- rupees
  coupon_code text references public.coupons (code),
  provider_order_id text unique,
  provider_payment_id text unique,
  status text not null default 'created' check (status in ('created', 'paid', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.payments (wedding_id);
create index on public.payments (coupon_code);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  wedding_id uuid references public.weddings (id) on delete set null,
  user_id uuid,
  action text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_logs (wedding_id, created_at desc);

create table public.rate_limits (
  key text primary key,
  hits integer not null,
  window_start timestamptz not null
);

-- ---------------------------------------------------------------- helpers

create schema private; -- not reachable through the web API
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- The weddings that belong to whoever is logged in.
create function private.my_weddings() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select wedding_id from public.wedding_hosts where user_id = (select auth.uid());
$$;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare name text;
begin
  foreach name in array array['weddings', 'gifts', 'reservations', 'gift_groups', 'pledges', 'cash_gifts',
                              'quiz_answers', 'payments'] loop
    execute format('create trigger touch_updated_at before update on public.%I
                    for each row execute function private.touch_updated_at()', name);
  end loop;
end $$;

-- Locking the wedding row makes people who arrive at the same moment take turns.
create function private.limit_hosts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.weddings where id = new.wedding_id for update;
  if (select count(*) from public.wedding_hosts where wedding_id = new.wedding_id) >= 2 then
    raise exception using errcode = 'P0001', message = 'wedding_has_two_hosts';
  end if;
  return new;
end $$;
create trigger limit_hosts before insert on public.wedding_hosts
  for each row execute function private.limit_hosts();

create function private.limit_guests() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.weddings where id = new.wedding_id for update;
  if (select count(*) from public.guests where wedding_id = new.wedding_id)
     >= (select max_guests_per_wedding from public.settings) then
    raise exception using errcode = 'P0001', message = 'guest_limit_reached';
  end if;
  return new;
end $$;
create trigger limit_guests before insert on public.guests
  for each row execute function private.limit_guests();

-- ---------------------------------------------------------------- actions for couples

create function public.create_wedding(
  p_first_name text, p_second_name text, p_wedding_date date default null, p_venue text default ''
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  base text;
  candidate text;
  new_id uuid;
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'not_logged_in';
  end if;
  if exists (select 1 from public.wedding_hosts where user_id = me) then
    raise exception using errcode = 'P0001', message = 'already_has_wedding';
  end if;

  base := btrim(left(regexp_replace(lower(p_first_name || '-' || p_second_name), '[^a-z0-9]+', '-', 'g'), 50), '-');
  if base = '' then base := 'wedding'; end if; -- names written in Hindi, for example
  candidate := base;
  for attempt in 1..20 loop
    begin
      insert into public.weddings (slug, first_name, second_name, wedding_date, venue)
      values (candidate, btrim(p_first_name), btrim(p_second_name), p_wedding_date, btrim(coalesce(p_venue, '')))
      returning id into new_id;
      exit;
    exception when unique_violation then
      candidate := base || '-' || lpad(floor(random() * 100000)::text, 5, '0');
    end;
  end loop;
  if new_id is null then
    raise exception using errcode = 'P0001', message = 'try_again';
  end if;

  begin
    insert into public.wedding_hosts (wedding_id, user_id) values (new_id, me);
  exception when unique_violation then -- the form was sent twice
    raise exception using errcode = 'P0001', message = 'already_has_wedding';
  end;
  return new_id;
end $$;

-- Returns the secret for the link once. Making a new link cancels older unused ones.
create function public.create_host_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  wedding uuid;
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  select wedding_id into wedding from public.wedding_hosts where user_id = me;
  if wedding is null then
    raise exception using errcode = 'P0001', message = 'no_wedding';
  end if;
  if (select count(*) from public.wedding_hosts where wedding_id = wedding) >= 2 then
    raise exception using errcode = 'P0001', message = 'wedding_has_two_hosts';
  end if;
  delete from public.host_invites where wedding_id = wedding and accepted_at is null;
  insert into public.host_invites (wedding_id, token_hash, created_by)
  values (wedding, encode(sha256(convert_to(token, 'UTF8')), 'hex'), me);
  return token;
end $$;

create function public.accept_host_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  invite public.host_invites;
begin
  if me is null then
    raise exception using errcode = 'P0001', message = 'not_logged_in';
  end if;
  select * into invite from public.host_invites
  where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  for update;
  if invite.id is null or invite.accepted_at is not null or invite.expires_at <= now() then
    raise exception using errcode = 'P0001', message = 'invite_not_valid';
  end if;
  if exists (select 1 from public.wedding_hosts where user_id = me) then
    raise exception using errcode = 'P0001', message = 'already_has_wedding';
  end if;
  insert into public.wedding_hosts (wedding_id, user_id) values (invite.wedding_id, me);
  update public.host_invites set accepted_at = now() where id = invite.id;
  return invite.wedding_id;
end $$;

-- True while the caller is under the limit. Used by the server only.
create function public.check_rate_limit(p_key text, p_max integer, p_seconds integer) returns boolean
language sql security definer set search_path = '' as $$
  insert into public.rate_limits as r (key, hits, window_start) values (p_key, 1, now())
  on conflict (key) do update set
    hits = case when r.window_start <= now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start <= now() - make_interval(secs => p_seconds) then now()
                        else r.window_start end
  returning hits <= p_max;
$$;

-- ---------------------------------------------------------------- privacy rules

-- Start from nothing, then open only what is needed.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

revoke all on all functions in schema private from public;
grant execute on function private.my_weddings() to authenticated;
revoke all on function public.create_wedding(text, text, date, text) from public, anon;
revoke all on function public.create_host_invite() from public, anon;
revoke all on function public.accept_host_invite(text) from public, anon;
revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.create_wedding(text, text, date, text) to authenticated;
grant execute on function public.create_host_invite() to authenticated;
grant execute on function public.accept_host_invite(text) to authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

do $$
declare name text;
begin
  for name in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', name);
  end loop;
end $$;

-- Weddings: a couple sees and edits only their own. Status, web address and dates stay ours.
grant select on public.weddings to authenticated;
grant update (first_name, second_name, wedding_date, venue, welcome_message, photo_path,
              reservation_days, upi_id, upi_name) on public.weddings to authenticated;
create policy "Couples see their wedding" on public.weddings for select to authenticated
  using (id in (select private.my_weddings()));
create policy "Couples edit their wedding" on public.weddings for update to authenticated
  using (id in (select private.my_weddings())) with check (id in (select private.my_weddings()));

grant select on public.wedding_hosts to authenticated;
create policy "Couples see their hosts" on public.wedding_hosts for select to authenticated
  using (wedding_id in (select private.my_weddings()));

-- Gifts: full control inside their own wedding.
grant select, delete on public.gifts to authenticated;
grant insert (wedding_id, kind, title, description, category, priority, price, product_url, image_path)
  on public.gifts to authenticated;
grant update (title, description, category, priority, price, product_url, image_path)
  on public.gifts to authenticated;
create policy "Couples manage their gifts" on public.gifts for all to authenticated
  using (wedding_id in (select private.my_weddings())) with check (wedding_id in (select private.my_weddings()));

-- Couples see who gave what, but not guests' email addresses.
grant select (id, wedding_id, name, created_at) on public.guests to authenticated;
create policy "Couples see their guests" on public.guests for select to authenticated
  using (wedding_id in (select private.my_weddings()));

grant select on public.reservations, public.gift_groups, public.pledges, public.cash_gifts to authenticated;
create policy "Couples see their reservations" on public.reservations for select to authenticated
  using (wedding_id in (select private.my_weddings()));
create policy "Couples see their group gifts" on public.gift_groups for select to authenticated
  using (wedding_id in (select private.my_weddings()));
create policy "Couples see their pledges" on public.pledges for select to authenticated
  using (wedding_id in (select private.my_weddings()));
create policy "Couples see their cash gifts" on public.cash_gifts for select to authenticated
  using (wedding_id in (select private.my_weddings()));

grant select, update (read_at) on public.notifications to authenticated;
create policy "Couples see their notifications" on public.notifications for select to authenticated
  using (wedding_id in (select private.my_weddings()));
create policy "Couples mark notifications as read" on public.notifications for update to authenticated
  using (wedding_id in (select private.my_weddings())) with check (wedding_id in (select private.my_weddings()));

grant select on public.catalog_items to authenticated;
create policy "Couples browse gift ideas" on public.catalog_items for select to authenticated using (is_active);

grant select, insert, update on public.quiz_answers to authenticated;
create policy "Couples save their quiz" on public.quiz_answers for all to authenticated
  using (wedding_id in (select private.my_weddings())) with check (wedding_id in (select private.my_weddings()));

-- settings, host_invites, coupons, payments, audit_logs and rate_limits have no rule on purpose:
-- only our server can reach them.

commit;

notify pgrst, 'reload schema';
