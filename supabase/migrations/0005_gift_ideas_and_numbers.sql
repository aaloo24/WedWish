-- WedWish database, part 5: gift ideas for the quiz, and the dashboard numbers.
--
-- How to run: Supabase dashboard > SQL Editor > paste this whole file > Run.
-- Run 0001 to 0004 first. If anything fails, nothing is changed.

begin;

do $$
begin
  if to_regprocedure('public.group_progress(uuid)') is null then
    raise exception 'Run 0004_group_and_cash_gifts.sql first. Nothing was changed.';
  end if;
  if to_regprocedure('public.add_gift_idea(uuid)') is not null then
    raise exception 'This file was already run. Nothing was changed.';
  end if;
end $$;

-- ---------------------------------------------------------------- gift ideas

alter table public.catalog_items alter column price drop not null; -- cash ideas have no price
alter table public.catalog_items
  add column kind text not null default 'single' check (kind in ('single', 'group', 'cash')),
  add column note text not null default '' check (length(note) <= 1000),
  add check (kind = 'cash' or price is not null);

-- art: a drawing that ships with the app, shown until the couple adds a photo.
alter table public.gifts
  add column art text check (art ~ '^[a-z]{2,20}$'),
  add column catalog_item_id uuid references public.catalog_items (id) on delete set null;
-- The same idea can be on a wishlist only once, even if both partners press Add together.
create unique index one_gift_per_idea on public.gifts (wedding_id, catalog_item_id) where archived_at is null;
create index on public.gifts (catalog_item_id);

-- Prices are round estimates to help guests choose, not shop prices. Change or add ideas here
-- at any time in the Table Editor (catalog_items). Tags connect an idea to quiz answers:
--   p: priority now   n: plans ahead   s: style of gift   d: dream experience   o: hidden if they own it
insert into public.catalog_items (title, category, price, kind, image, tags, note) values
  ('Mixer grinder', 'Kitchen', 5000, 'single', 'mixer', '{p:home,n:house,s:practical,o:mixer}', 'For chutneys, batters and everyday cooking.'),
  ('Air fryer', 'Kitchen', 8000, 'single', 'airfryer', '{p:comfort,p:home,s:practical,o:airfryer}', 'Crisp snacks with very little oil.'),
  ('Coffee machine', 'Kitchen', 20000, 'group', 'coffee', '{p:comfort,s:luxury}', 'Café coffee for slow mornings together.'),
  ('Dinner set for six', 'Kitchen', 5500, 'single', 'dinner', '{p:home,n:house,s:practical,o:dinnerset}', 'For your first dinner with guests.'),
  ('Cookware set', 'Kitchen', 4500, 'single', 'pan', '{p:home,n:house,s:practical,o:cookware}', 'Pans and pots that cover most recipes.'),
  ('Pressure cooker', 'Kitchen', 2500, 'single', 'pan', '{p:home,p:saving,s:practical,o:cookware}', 'Dal and rice in a few whistles.'),
  ('Cast iron cooking pot', 'Kitchen', 6500, 'single', 'pan', '{p:comfort,s:luxury,d:dining}', 'Goes from the stove straight to the table.'),
  ('Microwave oven', 'Kitchen', 12000, 'single', null, '{p:home,p:comfort,s:practical,o:microwave}', 'Reheat, defrost and bake.'),
  ('Electric kettle', 'Kitchen', 1500, 'single', null, '{p:home,p:saving,s:practical,n:career}', 'Tea in two minutes.'),
  ('Glass storage jars', 'Kitchen', 1200, 'single', null, '{p:home,p:saving,n:house,s:practical}', 'A tidy shelf from day one.'),
  ('Water purifier', 'Home appliances', 14000, 'single', null, '{p:home,p:comfort,n:house,n:family,s:practical,o:purifier}', 'Safe drinking water at home.'),
  ('Double-door refrigerator', 'Home appliances', 35000, 'group', 'fridge', '{p:home,n:house,s:practical,o:fridge}', 'Room for a family of two and many guests.'),
  ('Washing machine', 'Home appliances', 28000, 'group', 'washer', '{p:home,p:comfort,n:house,n:family,s:practical,o:washer}', 'Gives you your Sundays back.'),
  ('Air conditioner', 'Home appliances', 38000, 'group', 'ac', '{p:comfort,p:home,n:house,s:practical,o:ac}', 'Cool nights through the summer.'),
  ('Vacuum cleaner', 'Home appliances', 9000, 'single', null, '{p:comfort,p:home,n:renovation,s:practical,o:vacuum}', 'Quick cleaning for floors and sofas.'),
  ('Robot vacuum cleaner', 'Home appliances', 25000, 'group', null, '{p:comfort,p:electronics,n:career,s:luxury,o:vacuum}', 'It cleans while you are both at work.'),
  ('Steam iron', 'Home appliances', 1800, 'single', null, '{p:home,n:career,s:practical}', 'Ready for office mornings.'),
  ('Smart TV', 'Electronics', 45000, 'group', 'tv', '{p:electronics,p:comfort,p:home,s:luxury,o:tv}', 'For film nights on the sofa.'),
  ('Bluetooth speaker', 'Electronics', 4500, 'single', 'speaker', '{p:electronics,d:weekend,s:practical}', 'Music at home and on trips.'),
  ('Sound system', 'Electronics', 18000, 'group', 'speaker', '{p:electronics,p:comfort,s:luxury}', 'Makes your TV sound like a cinema.'),
  ('Laptop', 'Electronics', 55000, 'group', 'laptop', '{p:electronics,n:career,n:business,s:practical,o:laptop}', 'For work, plans and photos.'),
  ('Instant photo camera', 'Electronics', 7000, 'single', null, '{p:electronics,p:travel,n:honeymoon,s:personal,d:weekend}', 'Prints your memories on the spot.'),
  ('Smart lights set', 'Electronics', 3000, 'single', null, '{p:electronics,p:comfort,n:renovation,n:house,s:practical}', 'Change the mood from your phone.'),
  ('Three-seater sofa', 'Furniture', 35000, 'group', 'sofa', '{p:home,p:comfort,n:house,n:renovation,s:luxury,o:sofa}', 'The heart of your living room.'),
  ('Double bed', 'Furniture', 30000, 'group', 'bed', '{p:home,p:comfort,n:house,s:practical,o:bed}', 'A good start to every day.'),
  ('Dining table for four', 'Furniture', 22000, 'group', 'table', '{p:home,n:house,n:family,s:practical,o:dining}', 'Where everyone gathers.'),
  ('Wardrobe', 'Furniture', 25000, 'group', null, '{p:home,n:house,n:renovation,s:practical,o:wardrobe}', 'Space for both of you.'),
  ('Study desk', 'Furniture', 8500, 'single', null, '{n:career,n:business,n:house,s:practical}', 'A quiet corner to work from home.'),
  ('Arc floor lamp', 'Home decor', 4500, 'single', 'lamp', '{p:comfort,p:home,n:renovation,n:house,s:luxury}', 'Warm light over your reading corner.'),
  ('Vase with flowers', 'Home decor', 1800, 'single', 'vase', '{p:home,n:house,s:personal}', 'Colour for the dining table.'),
  ('Cotton towel set', 'Home decor', 1800, 'single', 'linen', '{p:home,p:saving,n:house,s:practical}', 'Soft, and always needed.'),
  ('Bedsheets and quilt set', 'Home decor', 4000, 'single', 'linen', '{p:home,p:comfort,n:house,s:practical}', 'Fresh linen for a new bedroom.'),
  ('Scented candle set', 'Home decor', 1500, 'single', 'candles', '{p:comfort,s:personal,d:wellness}', 'For calm evenings.'),
  ('Brass wall mirror', 'Home decor', 4000, 'single', null, '{n:renovation,n:house,s:luxury}', 'Makes a small room feel larger.'),
  ('Framed wedding photo', 'Home decor', 2000, 'single', null, '{p:home,s:personal,n:house}', 'Your favourite moment on the wall.'),
  ('Luggage set', 'Travel', 9000, 'single', 'trip', '{p:travel,n:honeymoon,s:practical,d:abroad,d:weekend}', 'Two suitcases for many journeys.'),
  ('Weekend getaway for two', 'Travel', 15000, 'group', 'trip', '{p:travel,s:experiences,d:weekend}', 'Two nights away in the hills or by the sea.'),
  ('Honeymoon trip abroad', 'Travel', 90000, 'group', 'trip', '{p:travel,n:honeymoon,s:experiences,s:luxury,d:abroad}', 'Your friends and family can give it together.'),
  ('Travel backpacks', 'Travel', 5000, 'single', null, '{p:travel,s:practical,d:adventure,d:weekend}', 'For trains, treks and buses.'),
  ('Couple watches', 'Personal', 8000, 'single', 'watch', '{s:personal,s:luxury,n:career}', 'A matching pair for every day.'),
  ('Perfume set for two', 'Personal', 4000, 'single', null, '{s:personal,s:luxury}', 'One for each of you.'),
  ('Matching robes', 'Personal', 3000, 'single', 'linen', '{p:comfort,s:personal,d:wellness}', 'With your names stitched on them.'),
  ('Fitness bands', 'Personal', 5000, 'single', 'watch', '{p:electronics,s:practical,d:wellness,d:adventure}', 'Walk, sleep and train together.'),
  ('Hot-air balloon ride', 'Experiences', 25000, 'group', 'balloon', '{p:travel,n:honeymoon,s:experiences,d:adventure}', 'A morning you will never forget.'),
  ('Dinner at a special restaurant', 'Experiences', 5000, 'single', 'candles', '{s:experiences,s:luxury,d:dining}', 'A date night on your guests.'),
  ('Couple spa day', 'Experiences', 7000, 'single', 'candles', '{p:comfort,s:experiences,s:luxury,d:wellness}', 'Rest after a busy wedding.'),
  ('Cooking class for two', 'Experiences', 4000, 'single', 'pan', '{s:experiences,s:personal,d:dining}', 'Learn one dish you will always make.'),
  ('Trekking weekend', 'Experiences', 10000, 'single', 'trip', '{p:travel,s:experiences,d:adventure,d:weekend}', 'Guides, tents and a sunrise.'),
  ('Yoga retreat', 'Experiences', 18000, 'group', 'balloon', '{p:comfort,s:experiences,d:wellness,d:weekend}', 'A few quiet days for both of you.'),
  ('Board games set', 'Family and kids', 2000, 'single', 'blocks', '{n:family,s:personal}', 'For evenings with the whole family.'),
  ('Baby essentials fund', 'Family and kids', null, 'cash', 'blocks', '{n:family,p:saving,s:money}', 'For whenever you are ready.'),
  ('Family photo session', 'Family and kids', 8000, 'single', null, '{n:family,s:personal,s:experiences}', 'Everyone together, properly photographed.'),
  ('Honeymoon fund', 'Travel', null, 'cash', 'coins', '{p:travel,n:honeymoon,s:money,d:abroad}', 'Guests give any amount towards your trip.'),
  ('New home fund', 'Savings', null, 'cash', 'coins', '{p:home,p:saving,n:house,s:money}', 'For a deposit, rent or the first big bill.'),
  ('Renovation fund', 'Savings', null, 'cash', 'coins', '{n:renovation,p:saving,s:money}', 'Paint, repairs and new corners.'),
  ('Business start fund', 'Savings', null, 'cash', 'coins', '{n:business,p:saving,s:money}', 'A first push for your own idea.'),
  ('Learning fund', 'Savings', null, 'cash', 'coins', '{n:career,p:saving,s:money}', 'For a course or an exam.')
on conflict (title) do nothing;

create function public.add_gift_idea(p_item uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  idea public.catalog_items;
  wedding uuid;
  gift uuid;
begin
  select w into wedding from private.my_weddings() w limit 1;
  select * into idea from public.catalog_items where id = p_item and is_active;
  if wedding is null or idea.id is null then
    raise exception using errcode = 'P0001', message = 'idea_not_found';
  end if;
  if exists (select 1 from public.gifts where wedding_id = wedding and archived_at is null
             and lower(btrim(title)) = lower(idea.title)) then
    raise exception using errcode = 'P0001', message = 'already_added';
  end if;
  insert into public.gifts (wedding_id, kind, title, description, category, price, art, catalog_item_id)
  values (wedding, idea.kind, idea.title, idea.note, idea.category, idea.price, idea.image, idea.id)
  returning id into gift;
  return gift;
exception when unique_violation then
  raise exception using errcode = 'P0001', message = 'already_added';
end $$;

-- ---------------------------------------------------------------- dashboard numbers

-- Runs with the couple's own rights, so another wedding always counts as zero.
create function public.wedding_numbers(p_wedding uuid) returns jsonb
language sql stable set search_path = '' as $$
  with progress as (
    select * from public.group_progress(p_wedding)
  ), state as (
    select g.kind, case
      when g.kind = 'group' then case
        when p.status = 'completed' then 'received'
        when p.status = 'accepted' or (p.status = 'reached' and p.pledged >= p.target) then 'reserved'
        when p.status = 'cancelled' then 'hidden'
        else 'available' end
      when r.status = 'reserved' and r.expires_at <= now() then 'available'
      else coalesce(r.status, 'available') end as state,
      p.status as group_status
    from public.gifts g
    left join progress p on p.gift_id = g.id
    left join public.reservations r on r.gift_id = g.id and r.status in ('reserved', 'purchased', 'received')
    where g.wedding_id = p_wedding and g.archived_at is null
  )
  select jsonb_build_object(
    'gifts', count(*),
    'available', count(*) filter (where kind <> 'cash' and state = 'available'),
    'reserved', count(*) filter (where state = 'reserved'),
    'purchased', count(*) filter (where state = 'purchased'),
    'received', count(*) filter (where state = 'received'),
    'active_groups', count(*) filter (where group_status in ('open', 'closed', 'reached', 'accepted')),
    'money', (select coalesce(sum(amount), 0) from public.cash_gifts where wedding_id = p_wedding and status = 'confirmed')
           + (select coalesce(sum(amount), 0) from public.pledges where wedding_id = p_wedding and status = 'paid'),
    'to_confirm', (select count(*) from public.cash_gifts where wedding_id = p_wedding and status = 'claimed')
                + (select count(*) from public.pledges where wedding_id = p_wedding and status = 'claimed'),
    'guests', (select count(*) from public.guests where wedding_id = p_wedding))
  from state;
$$;

revoke all on function public.add_gift_idea(uuid) from public, anon;
revoke all on function public.wedding_numbers(uuid) from public, anon;
grant execute on function public.add_gift_idea(uuid) to authenticated;
grant execute on function public.wedding_numbers(uuid) to authenticated;

commit;

notify pgrst, 'reload schema';
