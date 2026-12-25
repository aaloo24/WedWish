-- WedWish database, part 2: photos, group gift setup and publishing.
--
-- How to run: Supabase dashboard > SQL Editor > paste this whole file > Run.
-- Run 0001_core.sql first. If anything fails, nothing is changed.

begin;

do $$
begin
  if to_regclass('public.weddings') is null then
    raise exception 'Run 0001_core.sql first. Nothing was changed.';
  end if;
  if to_regprocedure('public.publish_with_coupon(uuid, text)') is not null then
    raise exception 'This file was already run. Nothing was changed.';
  end if;
end $$;

-- ---------------------------------------------------------------- photos

-- Anyone with a photo's address can view it, like any picture on a website. The
-- addresses are long and random. Only our server can add or remove photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 1572864, array['image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- A wedding can only point at photos in its own folder.
alter table public.weddings add constraint photo_in_own_folder
  check (photo_path ~ ('^' || id::text || '/[0-9a-f-]{36}\.jpg$'));
alter table public.gifts add constraint image_in_own_folder
  check (image_path ~ ('^' || wedding_id::text || '/[0-9a-f-]{36}\.jpg$'));

-- ---------------------------------------------------------------- gifts

create function private.limit_gifts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.weddings where id = new.wedding_id for update;
  if (select count(*) from public.gifts where wedding_id = new.wedding_id) >= 200 then
    raise exception using errcode = 'P0001', message = 'gift_limit_reached';
  end if;
  return new;
end $$;
create trigger limit_gifts before insert on public.gifts
  for each row execute function private.limit_gifts();

-- A gift that guests share gets its group straight away, and the target follows the price.
create function private.sync_gift_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'group' then
    if tg_op = 'INSERT' then
      insert into public.gift_groups (wedding_id, gift_id, target) values (new.wedding_id, new.id, new.price);
    elsif new.price is distinct from old.price then
      if exists (select 1 from public.pledges p join public.gift_groups g on g.id = p.group_id
                 where g.gift_id = new.id and p.status in ('pledged', 'paid')) then
        raise exception using errcode = 'P0001', message = 'group_has_pledges';
      end if;
      update public.gift_groups set target = new.price where gift_id = new.id;
    end if;
  end if;
  return new;
end $$;
create trigger sync_gift_group after insert or update of price on public.gifts
  for each row execute function private.sync_gift_group();

-- Removes a gift that no guest has touched. One with any history stays.
create function public.delete_gift(p_gift uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  gift public.gifts;
begin
  select * into gift from public.gifts
  where id = p_gift and wedding_id in (select private.my_weddings())
  for update;
  if gift.id is null then
    raise exception using errcode = 'P0001', message = 'gift_not_found';
  end if;
  begin
    delete from public.gift_groups where gift_id = gift.id;
    delete from public.gifts where id = gift.id;
  exception when foreign_key_violation then
    raise exception using errcode = 'P0001', message = 'gift_in_use';
  end;
  return gift.image_path;
end $$;
revoke delete on public.gifts from authenticated; -- delete_gift is the only way

-- ---------------------------------------------------------------- publishing

-- Opens a wedding page to guests with a coupon that covers the whole fee.
-- Our server calls this after checking who is logged in.
create function public.publish_with_coupon(p_user uuid, p_code text) returns void
language plpgsql set search_path = '' as $$
declare
  wedding public.weddings;
  coupon public.coupons;
begin
  select w.* into wedding from public.weddings w
  join public.wedding_hosts h on h.wedding_id = w.id
  where h.user_id = p_user for update of w;
  if wedding.id is null then
    raise exception using errcode = 'P0001', message = 'no_wedding';
  end if;
  if wedding.status = 'active' then return; end if;
  if wedding.status <> 'draft' then
    raise exception using errcode = 'P0001', message = 'wedding_closed';
  end if;

  perform 1 from public.settings for update; -- couples who publish together take turns
  if (select count(*) from public.weddings where status = 'active')
     >= (select max_active_weddings from public.settings) then
    raise exception using errcode = 'P0001', message = 'no_space';
  end if;

  select * into coupon from public.coupons where code = upper(btrim(p_code)) for update;
  if coupon.code is null or not coupon.is_active or coupon.expires_at <= now()
     or coupon.times_used >= coupon.max_uses then
    raise exception using errcode = 'P0001', message = 'coupon_not_valid';
  end if;
  if coupon.percent_off < 100 then
    raise exception using errcode = 'P0001', message = 'payment_needed';
  end if;

  update public.coupons set times_used = times_used + 1 where code = coupon.code;
  insert into public.payments (wedding_id, amount, coupon_code, status) values (wedding.id, 0, coupon.code, 'paid');
  update public.weddings set status = 'active' where id = wedding.id;
  insert into public.audit_logs (wedding_id, user_id, action, detail)
  values (wedding.id, p_user, 'wedding_published', jsonb_build_object('coupon', coupon.code));
end $$;

revoke all on function private.limit_gifts() from public;
revoke all on function private.sync_gift_group() from public;
revoke all on function public.delete_gift(uuid) from public, anon;
revoke all on function public.publish_with_coupon(uuid, text) from public, anon, authenticated;
grant execute on function public.delete_gift(uuid) to authenticated;
grant execute on function public.publish_with_coupon(uuid, text) to service_role;

commit;

notify pgrst, 'reload schema';
