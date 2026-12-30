begin;

create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  '20000000-0000-4000-8000-000000000001',
  'authenticated',
  'authenticated',
  'booking-guest@example.test',
  '',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"display_name":"Booking Guest"}'::jsonb,
  now(),
  now()
);

insert into public.organizations (id, legal_name, display_name, status)
values (
  '20000000-0000-4000-8000-000000000010',
  'Booking Test Org',
  'Booking Test Org',
  'active'
);

insert into public.properties (
  id, organization_id, name, slug, property_type, city, status, is_published
)
values (
  '20000000-0000-4000-8000-000000000020',
  '20000000-0000-4000-8000-000000000010',
  'Booking Test House',
  'booking-test-house',
  'guesthouse',
  'Cape Town',
  'active',
  true
);

insert into public.room_types (
  id, property_id, name, max_adults, max_children
)
values (
  '20000000-0000-4000-8000-000000000030',
  '20000000-0000-4000-8000-000000000020',
  'Double room',
  2,
  0
);

insert into public.rate_plans (
  id, property_id, room_type_id, name, currency
)
values (
  '20000000-0000-4000-8000-000000000040',
  '20000000-0000-4000-8000-000000000020',
  '20000000-0000-4000-8000-000000000030',
  'Standard',
  'ZAR'
);

insert into public.inventory_days (room_type_id, stay_date, quantity_total)
values
  ('20000000-0000-4000-8000-000000000030', '2027-01-15', 1),
  ('20000000-0000-4000-8000-000000000030', '2027-01-16', 1),
  ('20000000-0000-4000-8000-000000000030', '2027-01-17', 1);

insert into public.nightly_rates (rate_plan_id, stay_date, amount)
values
  ('20000000-0000-4000-8000-000000000040', '2027-01-15', 1000),
  ('20000000-0000-4000-8000-000000000040', '2027-01-16', 1000);

select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"20000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select ok(
  (select count(*) = 1
   from public.search_available_properties('2027-01-15', '2027-01-17', 2::smallint, 0::smallint, 'Cape Town')),
  'public search returns the available published property and dates'
);

select throws_ok(
  $sql$select * from public.create_reservation(
    '20000000-0000-4000-8000-000000000020',
    '20000000-0000-4000-8000-000000000030',
    '20000000-0000-4000-8000-000000000040',
    '2027-01-15',
    '2027-01-17',
    3::smallint,
    '50000000-0000-4000-8000-000000000503',
    0::smallint,
    'capacity test'
  )$sql$,
  'P0001',
  'Guest count exceeds room capacity',
  'reservation rejects a guest count above the room capacity'
);

select set_config('test.reservation_id', reservation_id::text, true)
from public.create_reservation(
  '20000000-0000-4000-8000-000000000020',
  '20000000-0000-4000-8000-000000000030',
  '20000000-0000-4000-8000-000000000040',
  '2027-01-15',
  '2027-01-17',
  2::smallint,
  '50000000-0000-4000-8000-000000000501',
  0::smallint,
  'pgTAP booking test'
);

select ok(
  (select total_amount = 2000
   from public.reservations
   where id = current_setting('test.reservation_id')::uuid),
  'reservation total is calculated from stored nightly rates'
);

select is(
  (select reservation_id from public.create_reservation(
    '20000000-0000-4000-8000-000000000020',
    '20000000-0000-4000-8000-000000000030',
    '20000000-0000-4000-8000-000000000040',
    '2027-01-15',
    '2027-01-17',
    2::smallint,
    '50000000-0000-4000-8000-000000000501',
    0::smallint,
    'pgTAP booking test'
  )),
  current_setting('test.reservation_id')::uuid,
  'retry with the same idempotency key returns the original reservation'
);

-- Inventory is intentionally hidden from authenticated guests. Inspect
-- the internal reservation counters under the trusted database role.
reset role;
set local role service_role;

select ok(
  (select bool_and(quantity_reserved = 1)
   from public.inventory_days
   where room_type_id = '20000000-0000-4000-8000-000000000030'
     and stay_date in ('2027-01-15', '2027-01-16')),
  'idempotent retry does not reserve inventory twice'
);

set local role authenticated;

select throws_ok(
  $sql$select * from public.create_reservation(
    '20000000-0000-4000-8000-000000000020',
    '20000000-0000-4000-8000-000000000030',
    '20000000-0000-4000-8000-000000000040',
    '2027-01-16',
    '2027-01-17',
    2::smallint,
    '50000000-0000-4000-8000-000000000501',
    0::smallint,
    'pgTAP booking test'
  )$sql$,
  'P0001',
  'Idempotency key was already used for different reservation details',
  'an idempotency key cannot be reused for different reservation details'
);

select ok(
  (select count(*) = 0
   from public.search_available_properties('2027-01-15', '2027-01-17', 2::smallint, 0::smallint, 'Cape Town')),
  'public search hides inventory after the last room is held'
);

select ok(
  (select status = 'awaiting_payment'
   from public.reservations
   where guest_id = '20000000-0000-4000-8000-000000000001'),
  'new reservation remains awaiting payment'
);

select ok(
  (select hold_expires_at > now()
   from public.reservations
   where guest_id = '20000000-0000-4000-8000-000000000001'),
  'new reservation receives a payment hold expiry'
);

select throws_ok(
  $sql$select * from public.create_reservation(
    '20000000-0000-4000-8000-000000000020',
    '20000000-0000-4000-8000-000000000030',
    '20000000-0000-4000-8000-000000000040',
    '2027-01-15',
    '2027-01-17',
    2::smallint,
    '50000000-0000-4000-8000-000000000502',
    0::smallint,
    'second booking should fail'
  )$sql$,
  'P0001',
  'Selected room is not available for the full stay',
  'reservation function prevents overselling the last available room'
);

reset role;

select ok(
  (select bool_and(quantity_reserved = 1)
   from public.inventory_days
   where room_type_id = '20000000-0000-4000-8000-000000000030'
     and stay_date in ('2027-01-15', '2027-01-16')),
  'reservation atomically holds every night in the requested stay'
);

update public.reservations
set hold_expires_at = now() - interval '1 minute'
where guest_id = '20000000-0000-4000-8000-000000000001';

set local role service_role;
select is(public.expire_reservation_holds(), 1, 'trusted expiry function releases expired payment holds');
reset role;

select ok(
  (select status = 'cancelled' and hold_expires_at is null
   from public.reservations
   where guest_id = '20000000-0000-4000-8000-000000000001'),
  'expired reservation is cancelled'
);

select ok(
  (select bool_and(quantity_reserved = 0)
   from public.inventory_days
   where room_type_id = '20000000-0000-4000-8000-000000000030'
     and stay_date in ('2027-01-15', '2027-01-16')),
  'expired hold releases the reserved inventory'
);

select * from finish();
rollback;
