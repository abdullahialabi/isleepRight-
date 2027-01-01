begin;

create extension if not exists pgtap with schema extensions;
select plan(3);

insert into auth.users(
  id,aud,role,email,encrypted_password,email_confirmed_at,
  raw_app_meta_data,raw_user_meta_data,created_at,updated_at
) values (
  '60000000-0000-4000-8000-000000000001',
  'authenticated','authenticated','guest-name-test@example.test','',now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"first_name":"Amara","last_name":"Dlamini","display_name":"Amara Dlamini","date_of_birth":"1995-04-12","phone":"+27820000000","address":"1 Test Road","emergency_contact_name":"Kabelo Dlamini","emergency_contact_phone":"+27821111111"}'::jsonb,
  now(),now()
);

select is(
  (select first_name from public.profiles where id='60000000-0000-4000-8000-000000000001'),
  'Amara'::text,
  'auth signup persists guest first name to the private profile'
);

select is(
  (select last_name from public.profiles where id='60000000-0000-4000-8000-000000000001'),
  'Dlamini'::text,
  'auth signup persists guest last name to the private profile'
);

select is(
  (select display_name from public.profiles where id='60000000-0000-4000-8000-000000000001'),
  'Amara Dlamini'::text,
  'auth signup preserves a combined display name for compatibility'
);

select * from finish();
rollback;
