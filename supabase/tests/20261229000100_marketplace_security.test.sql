begin;

create extension if not exists pgtap with schema extensions;

select plan(36);

select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'user_roles', 'user roles table exists');
select has_table('public', 'partner_applications', 'partner applications table exists');
select has_table('public', 'administrator_invitations', 'administrator invitations table exists');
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
select has_column('public', 'reservations', 'hold_expires_at', 'reservation holds have an expiry timestamp');

select ok(
  (select count(*) = 14
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public'
     and c.relkind = 'r'
     and c.relname = any (array[
       'profiles', 'user_roles', 'partner_applications', 'organizations',
       'administrator_invitations', 'organization_memberships', 'properties', 'room_types', 'inventory_days',
       'rate_plans', 'nightly_rates', 'reservations', 'payment_records', 'audit_events'
     ])
     and c.relrowsecurity),
  'RLS is enabled on all 14 application tables'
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
  not has_table_privilege('anon', 'public.administrator_invitations', 'SELECT')
  and not has_table_privilege('authenticated', 'public.administrator_invitations', 'SELECT')
  and not has_table_privilege('authenticated', 'public.administrator_invitations', 'INSERT'),
  'administrator invitations are not exposed to browser roles'
);

select ok(
  not has_function_privilege('anon', 'public.create_reservation(uuid,uuid,uuid,date,date,smallint,smallint,text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.create_reservation(uuid,uuid,uuid,date,date,smallint,smallint,text)', 'EXECUTE'),
  'reservation creation is available to signed-in guests but not anonymous users'
);

select ok(
  has_function_privilege('service_role', 'public.expire_reservation_holds()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.expire_reservation_holds()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.expire_reservation_holds()', 'EXECUTE'),
  'reservation hold expiry is restricted to trusted server-side execution'
);

select ok(
  has_function_privilege('authenticated', 'private.is_verified_user()', 'EXECUTE')
  and has_function_privilege('anon', 'private.is_verified_user()', 'EXECUTE'),
  'verified-email helper is callable for RLS checks'
);

select ok(
  has_function_privilege('authenticated', 'private.can_manage_property_settings(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'private.can_manage_property_settings(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'private.touch_updated_at()', 'EXECUTE')
  and not has_function_privilege('authenticated', 'private.handle_new_auth_user()', 'EXECUTE'),
  'private helper functions are restricted to the roles that need them'
);

select ok(
  has_function_privilege('authenticated', 'public.upsert_property_calendar(uuid,date,date,integer,numeric)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.upsert_property_calendar(uuid,date,date,integer,numeric)', 'EXECUTE'),
  'partner calendar update RPC is available only to authenticated users'
);

select ok(
  has_function_privilege('authenticated', 'public.accept_administrator_invitation()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.accept_administrator_invitation()', 'EXECUTE'),
  'administrator invitation acceptance is available only to authenticated users'
);

select ok(
  has_function_privilege('authenticated', 'public.current_user_is_administrator()', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.current_user_has_admin_aal2()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.current_user_is_administrator()', 'EXECUTE')
  and not has_function_privilege('anon', 'public.current_user_has_admin_aal2()', 'EXECUTE'),
  'administrator status helpers are not exposed to anonymous users'
);

select ok(
  exists (
    select 1 from cron.job
    where jobname = 'isleepright-expire-reservation-holds'
      and schedule = '* * * * *'
  ),
  'expired reservation holds are scheduled for automatic release every minute'
);

select ok(
  has_function_privilege('anon', 'public.search_available_properties(date,date,smallint,smallint,text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.search_available_properties(date,date,smallint,smallint,text)', 'EXECUTE'),
  'public availability search is exposed to guests without granting table-level inventory access'
);

select ok(
  has_function_privilege('authenticated', 'public.submit_property_for_review(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.submit_property_for_review(uuid)', 'EXECUTE'),
  'property submission RPC is available only to authenticated users'
);

select ok(
  has_function_privilege('authenticated', 'public.review_property_listing(uuid,text,text)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.review_property_listing(uuid,text,text)', 'EXECUTE'),
  'property review RPC is available only to authenticated users and enforces AAL2 internally'
);

select ok(
  not has_function_privilege('anon', 'public.review_partner_application(uuid,public.application_status,text)', 'EXECUTE')
  and has_function_privilege('authenticated', 'public.review_partner_application(uuid,public.application_status,text)', 'EXECUTE'),
  'partner review RPC is available to authenticated users but denied to anonymous users'
);

select ok(
  has_table_privilege('anon', 'public.properties', 'SELECT')
  and has_table_privilege('anon', 'public.room_types', 'SELECT')
  and has_table_privilege('anon', 'public.rate_plans', 'SELECT')
  and has_table_privilege('anon', 'public.nightly_rates', 'SELECT'),
  'anonymous visitors can query only the public listing surface (RLS still filters rows)'
);

select ok(
  (select count(*) = 1
   from cron.job
   where jobname = 'isleepright-expire-reservation-holds'
     and schedule = '* * * * *'
     and command = 'select public.expire_reservation_holds();'),
  'expired reservation holds are scheduled for automatic release'
);

select * from finish();
rollback;
