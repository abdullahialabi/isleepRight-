begin;

create extension if not exists pgtap with schema extensions;

select plan(19);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'rls-guest-a@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Guest A","role":"administrator"}'::jsonb,
    now(),
    now()
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'rls-guest-b@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Guest B","role":"partner"}'::jsonb,
    now(),
    now()
  ),
  (
    '10000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'rls-unverified@example.test',
    '',
    null,
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Unverified Guest"}'::jsonb,
    now(),
    now()
  );

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select ok(private.has_role('guest'), 'new public signup receives the guest role');
select ok(not private.has_role('administrator'), 'administrator metadata cannot grant administrator access');
select ok((select count(*) = 1 from public.profiles), 'guest A sees only their own profile');
select ok(
  (select count(*) = 0 from public.profiles where id = '10000000-0000-4000-8000-000000000002'),
  'guest A cannot read guest B profile'
);

insert into public.partner_applications (business_name) values ('Guest A Test Stays');
select ok(
  (select count(*) = 1 from public.partner_applications),
  'guest A can submit and read their own partner application'
);

select throws_ok(
  $sql$insert into public.partner_applications (business_name, status) values ('Privilege Escalation', 'approved')$sql$,
  '42501',
  null,
  'guest cannot set partner approval status during submission'
);

reset role;

insert into public.administrator_invitations (
  email_normalized, invited_by, expires_at
)
values (
  'rls-guest-a@example.test',
  '10000000-0000-4000-8000-000000000002',
  now() + interval '1 day'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select ok(public.accept_administrator_invitation(), 'verified invited user can claim their matching administrator invitation');
select ok(public.current_user_is_administrator(), 'accepted invitation grants administrator role');
select ok(not public.current_user_has_admin_aal2(), 'administrator role alone does not satisfy MFA assurance');
select ok((select count(*) = 1 from public.profiles), 'administrator without AAL2 cannot use administrator read access');
select throws_ok(
  $sql$select public.review_partner_application(gen_random_uuid(), 'approved', null)$sql$,
  'P0001',
  'Administrator MFA (AAL2) is required',
  'administrator without AAL2 cannot approve partner applications'
);
select throws_ok(
  $sql$select public.review_property_listing(gen_random_uuid(), 'approved', null)$sql$,
  'P0001',
  'Administrator MFA (AAL2) is required',
  'administrator without AAL2 cannot approve property listings'
);

reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select ok(private.has_role('guest'), 'new public signup receives guest role regardless of metadata');
select ok(not private.has_role('partner'), 'partner metadata cannot grant partner access');
select ok(not public.accept_administrator_invitation(), 'an unrelated verified user cannot claim another email address invitation');
select ok((select count(*) = 1 from public.profiles), 'guest B sees only their own profile');
select ok(
  (select count(*) = 0 from public.partner_applications),
  'guest B cannot read guest A partner application'
);
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select ok(not private.is_verified_user(), 'unverified email account fails verified-user check');
select throws_ok(
  $sql$insert into public.partner_applications (business_name) values ('Unverified Partner')$sql$,
  '42501',
  null,
  'unverified email account cannot submit a partner application'
);

select * from finish();
rollback;
