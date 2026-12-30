begin;

create extension if not exists pgtap with schema extensions;
select plan(2);

select has_column(
  'public', 'payment_records', 'checkout_url',
  'payment records persist the provider checkout URL for safe retry'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.payment_records'::regclass),
  'payment records remain protected by row-level security'
);

select * from finish();
rollback;
