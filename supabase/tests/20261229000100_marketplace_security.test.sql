begin;

create extension if not exists pgtap with schema extensions;

select plan(21);

select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'user_roles', 'user roles table exists');
select has_table('public', 'partner_applications', 'partner applications table exists');
select has_table('public', 'organizations', 'organizations table exists');
select has_table('public', 'organization_memberships', 'organization memberships table exists');
select has_table('public', 'properties', 'properties table exists');
select has_table('public', 'room_types', 'room types table exists');
select has_table('public', 'inventory_days', 'daily inventory table exists');
select has_table('public', 'rate_plans', 'rate plans table exists');
select has_table('public', 'nightly_rates', 'nightly rates table exists');
select has_table('public', 'reservations', 'reservations table exists');
select has_table('public', 'payment_records', 'payment records table exists');
select has_table('public', 'audit_events', 'audit events table exists');

select ok(
  (select count(*) = 13
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'r'
     and c.relname = any (array[
       'profiles', 'user_roles', 'partner_applications', 'organizations',
       'organization_memberships', 'properties', 'room_types', 'inventory_days',
       'rate_plans', 'nightly_rates', 'reservations', 'payment_records', 'audit_events'
     ])
     and c.relrowsecurity),
  'RLS is enabled on all 13 application tables'
);

select ok(
  not has_table_privilege('authenticated', 'public.user_roles', 'SELECT')
  and not has_table_privilege('authenticated', 'public.user_roles', 'INSERT')
  and not has_table_privilege('authenticated', 'public.user_roles', 'UPDATE'),
  'authenticated users cannot read or mutate role assignments'
);

select ok(
  not has_column_privilege('authenticated', 'public.partner_applications', 'status', 'INSERT')
  and not has_column_privilege('authenticated', 'public.partner_applications', 'reviewed_by', 'INSERT'),
  'partner applicants cannot set approval fields'
);

select ok(
  not has_column_privilege('authenticated', 'public.properties', 'status', 'UPDATE')
  and not has_column_privilege('authenticated', 'public.properties', 'is_published', 'UPDATE'),
  'partners cannot approve or publish their own properties'
);

select ok(
  not has_column_privilege('authenticated', 'public.inventory_days', 'quantity_reserved', 'UPDATE'),
  'partners cannot change the reserved inventory count'
);

select ok(
  not has_table_privilege('authenticated', 'public.reservations', 'INSERT')
  and not has_table_privilege('authenticated', 'public.reservations', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.payment_records', 'INSERT')
  and not has_table_privilege('authenticated', 'public.payment_records', 'UPDATE'),
  'clients cannot create or mutate reservation and payment state directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.audit_events', 'INSERT')
  and not has_table_privilege('authenticated', 'public.audit_events', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.audit_events', 'DELETE'),
  'clients cannot write or delete audit events'
);

select ok(
  has_table_privilege('anon', 'public.properties', 'SELECT')
  and has_table_privilege('anon', 'public.room_types', 'SELECT')
  and has_table_privilege('anon', 'public.rate_plans', 'SELECT')
  and has_table_privilege('anon', 'public.nightly_rates', 'SELECT'),
  'anonymous visitors can query only the public listing surface (RLS still filters rows)'
);

select * from finish();
rollback;
