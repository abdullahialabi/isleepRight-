begin;

create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '30000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
  'payment-guest@example.test', '', now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"display_name":"Payment Guest"}'::jsonb, now(), now()
);

insert into public.organizations(id, legal_name, display_name, status) values
('30000000-0000-4000-8000-000000000010', 'Payment Test Org', 'Payment Test Org', 'active');

insert into public.properties(id, organization_id, name, slug, property_type, city, status, is_published) values
('30000000-0000-4000-8000-000000000020', '30000000-0000-4000-8000-000000000010',
 'Payment Test House', 'payment-test-house', 'guesthouse', 'Cape Town', 'active', true);

insert into public.room_types(id, property_id, name, max_adults, max_children) values
('30000000-0000-4000-8000-000000000030', '30000000-0000-4000-8000-000000000020',
 'Double room', 2, 0);

insert into public.rate_plans(id, property_id, room_type_id, name, currency, is_refundable) values
('30000000-0000-4000-8000-000000000040', '30000000-0000-4000-8000-000000000020',
 '30000000-0000-4000-8000-000000000030', 'Standard', 'ZAR', true);

insert into public.inventory_days(room_type_id, stay_date, quantity_total)
select '30000000-0000-4000-8000-000000000030', current_date + d, 1
from generate_series(10, 13) d;

insert into public.nightly_rates(rate_plan_id, stay_date, amount)
select '30000000-0000-4000-8000-000000000040', current_date + d, 1000
from generate_series(10, 12) d;

select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims',
  '{"sub":"30000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;

select set_config('test.reservation_one', reservation_id::text, true)
from public.create_reservation(
  '30000000-0000-4000-8000-000000000020',
  '30000000-0000-4000-8000-000000000030',
  '30000000-0000-4000-8000-000000000040',
  current_date + 10, current_date + 13, 2::smallint, '30000000-0000-4000-8000-000000000101', 0::smallint, null
);

reset role;
set local role service_role;

insert into public.payment_records(reservation_id, guest_id, provider, provider_reference, amount, currency, status)
select current_setting('test.reservation_one')::uuid,
       '30000000-0000-4000-8000-000000000001', 'mock', 'mock-payment-one', 3000, 'ZAR', 'pending';

select throws_ok(
  $sql$select public.apply_payment_event('mock', 'event-bad-reference', 'not-the-payment-reference', 'payment.succeeded')$sql$,
  'P0001',
  'Payment provider reference mismatch',
  'payment events must match the stored provider reference'
);

select is(
  public.apply_payment_event('mock', 'event-payment-one', 'mock-payment-one', 'payment.succeeded'),
  'confirmed',
  'successful payment confirms a live reservation hold'
);

select is(
  public.apply_payment_event('mock', 'event-payment-one', 'mock-payment-one', 'payment.succeeded'),
  'duplicate',
  'replayed provider event is idempotently ignored'
);

update public.payment_records
set refund_reference = 'mock-refund-one', refund_requested_at = now()
where provider_reference = 'mock-payment-one';

select is(
  public.apply_payment_event('mock', 'event-refund-one', 'mock-refund-one', 'refund.succeeded'),
  'refunded',
  'successful refund updates the reservation and payment state'
);

select ok(
  (select status = 'refunded' from public.reservations
   where id = current_setting('test.reservation_one')::uuid),
  'refunded reservation is no longer confirmed'
);

select ok(
  (select bool_and(quantity_reserved = 0) from public.inventory_days
   where room_type_id = '30000000-0000-4000-8000-000000000030'
     and stay_date between current_date + 10 and current_date + 12),
  'successful refund releases every reserved night'
);

set local role authenticated;
select set_config('test.reservation_two', reservation_id::text, true)
from public.create_reservation(
  '30000000-0000-4000-8000-000000000020',
  '30000000-0000-4000-8000-000000000030',
  '30000000-0000-4000-8000-000000000040',
  current_date + 10, current_date + 13, 2, '30000000-0000-4000-8000-000000000102', 0::smallint, null
);

reset role;
set local role service_role;
insert into public.payment_records(reservation_id, guest_id, provider, provider_reference, amount, currency, status)
select current_setting('test.reservation_two')::uuid,
       '30000000-0000-4000-8000-000000000001', 'mock', 'mock-payment-two', 3000, 'ZAR', 'pending';

select is(
  public.apply_payment_event('mock', 'event-payment-two', 'mock-payment-two', 'payment.failed'),
  'failed',
  'failed payment cancels the hold and releases inventory'
);

select ok(
  (select status = 'cancelled' from public.reservations
   where id = current_setting('test.reservation_two')::uuid),
  'failed payment leaves the reservation cancelled'
);

set local role authenticated;
select set_config('test.reservation_three', reservation_id::text, true)
from public.create_reservation(
  '30000000-0000-4000-8000-000000000020',
  '30000000-0000-4000-8000-000000000030',
  '30000000-0000-4000-8000-000000000040',
  current_date + 10, current_date + 13, 2, '30000000-0000-4000-8000-000000000103', 0::smallint, null
);

select ok(
  public.cancel_unpaid_reservation(current_setting('test.reservation_three')::uuid),
  'guest can cancel their own unpaid hold'
);

select * from finish();
rollback;
