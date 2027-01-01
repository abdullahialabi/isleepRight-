begin;

create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '30000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'property-admin@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Property Admin"}'::jsonb,
    now(),
    now()
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'property-partner@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Property Partner"}'::jsonb,
    now(),
    now()
  ),
  (
    '30000000-0000-4000-8000-000000000003',
    'authenticated',
    'authenticated',
    'property-staff@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Property Staff"}'::jsonb,
    now(),
    now()
  ),
  (
    '30000000-0000-4000-8000-000000000004',
    'authenticated',
    'authenticated',
    'inventory-manager@example.test',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Inventory Manager"}'::jsonb,
    now(),
    now()
  );

insert into public.administrator_invitations (
  email_normalized, invited_by, expires_at
)
values (
  'property-admin@example.test',
  '30000000-0000-4000-8000-000000000002',
  now() + interval '1 day'
);

insert into public.organizations (id, legal_name, display_name, status)
values (
  '30000000-0000-4000-8000-000000000010',
  'Property Test Org',
  'Property Test Org',
  'active'
);

insert into public.organization_memberships (organization_id, user_id, role, status)
values
  ('30000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000002', 'owner', 'active'),
  ('30000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000003', 'staff', 'active'),
  ('30000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000004', 'manager', 'active');

insert into public.properties (
  id, organization_id, name, slug, property_type, city, address_line_1, latitude, longitude, facilities_confirmed_none, nearby_places_confirmed_none, safety_information_confirmed, legal_business_name, host_terms_accepted_at, host_privacy_accepted_at, status, is_published
)
values (
  '30000000-0000-4000-8000-000000000020',
  '30000000-0000-4000-8000-000000000010',
  'Review Test House',
  'review-test-house',
  'guesthouse',
  'Cape Town',
  '1 Test Street',
  -33.9249,
  18.4241,
  true,
  true,
  true,
  'Test Accommodation Ltd',
  now(),
  now(),
  'draft',
  false
);

insert into public.property_members (property_id,user_id,role,permissions,status,assigned_by)
values (
  '30000000-0000-4000-8000-000000000020',
  '30000000-0000-4000-8000-000000000004',
  'manager',
  '{"listing_manage":false,"inventory_manage":true,"reservations_manage":true,"guest_contact":true}'::jsonb,
  'active',
  '30000000-0000-4000-8000-000000000002'
);

insert into public.room_types (id, property_id, name, max_adults, max_children)
values (
  '30000000-0000-4000-8000-000000000030',
  '30000000-0000-4000-8000-000000000020',
  'Double room',
  2,
  0
);
insert into public.property_members (property_id,user_id,role,permissions,status,assigned_by)
values (
  '30000000-0000-4000-8000-000000000020',
  '30000000-0000-4000-8000-000000000003',
  'staff',
  '{"listing_manage":false,"inventory_manage":false,"reservations_manage":true,"guest_contact":true}'::jsonb,
  'active',
  '30000000-0000-4000-8000-000000000002'
);

insert into public.rate_plans (id, property_id, room_type_id, name, currency)
values (
  '30000000-0000-4000-8000-000000000040',
  '30000000-0000-4000-8000-000000000020',
  '30000000-0000-4000-8000-000000000030',
  'Standard',
  'ZAR'
);

insert into public.inventory_days (room_type_id, stay_date, quantity_total)
values
  ('30000000-0000-4000-8000-000000000030', '2027-01-20', 2),
  ('30000000-0000-4000-8000-000000000030', '2027-01-21', 2),
  ('30000000-0000-4000-8000-000000000030', '2027-01-22', 2);

insert into public.nightly_rates (rate_plan_id, stay_date, amount)
values
  ('30000000-0000-4000-8000-000000000040', '2027-01-20', 1200),
  ('30000000-0000-4000-8000-000000000040', '2027-01-21', 1200);
update public.room_types set room_area_m2=18,bathroom_type='private_ensuite' where id='30000000-0000-4000-8000-000000000030';

insert into public.room_units(id,property_id,room_type_id,unit_label)
values('30000000-0000-4000-8000-000000000050','30000000-0000-4000-8000-000000000020','30000000-0000-4000-8000-000000000030','101');
insert into public.beds(id,property_id,room_unit_id,label,bed_type)
values('30000000-0000-4000-8000-000000000051','30000000-0000-4000-8000-000000000020','30000000-0000-4000-8000-000000000050','Queen bed','queen');
insert into public.room_amenities(room_type_id,amenity_id,availability_status)
select '30000000-0000-4000-8000-000000000030',id,'available' from public.amenity_catalog where code='wifi';

insert into public.property_authority_documents(property_id,document_type,storage_path,original_filename,uploaded_by)
values
 ('30000000-0000-4000-8000-000000000020','host_identity','30000000-0000-4000-8000-000000000020/authority/id.pdf','id.pdf','30000000-0000-4000-8000-000000000002'),
 ('30000000-0000-4000-8000-000000000020','ownership','30000000-0000-4000-8000-000000000020/authority/title.pdf','title.pdf','30000000-0000-4000-8000-000000000002');

insert into public.property_safety_declarations(property_id,feature_type,status,quantity,declared_by)
values('30000000-0000-4000-8000-000000000020','smoke_alarm','available',2,'30000000-0000-4000-8000-000000000002');

insert into public.property_media(property_id,room_type_id,category,storage_path,alt_text,is_cover,uploaded_by)
values
 ('30000000-0000-4000-8000-000000000020',null,'property','30000000-0000-4000-8000-000000000020/cover.jpg','Front exterior of the property',true,'30000000-0000-4000-8000-000000000002'),
 ('30000000-0000-4000-8000-000000000020','30000000-0000-4000-8000-000000000030','room','30000000-0000-4000-8000-000000000020/room.jpg','Queen bedroom with en-suite bathroom',false,'30000000-0000-4000-8000-000000000002');


select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"30000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

reset role;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000003', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"30000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select is((select count(*)::integer from public.get_staff_properties()),1,'staff receives a limited property workspace projection');
select is((select count(*)::integer from public.get_partner_properties()),0,'staff cannot retrieve owner and manager property details');

select throws_ok(
  $sql$select public.upsert_property_calendar(
    '30000000-0000-4000-8000-000000000040',
    '2027-01-20',
    '2027-01-21',
    3,
    1300
  )$sql$,
  'P0001',
  'Inventory manager access is required',
  'staff cannot use the partner calendar update RPC'
);

reset role;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"30000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select is(
  public.upsert_property_calendar(
    '30000000-0000-4000-8000-000000000040',
    '2027-01-20',
    '2027-01-21',
    3,
    1300
  ),
  2,
  'property owner can update inventory and rates for the requested dates'
);
select ok(
  (select count(*) = 2
   from public.inventory_days
   where room_type_id = '30000000-0000-4000-8000-000000000030'
     and stay_date between '2027-01-20' and '2027-01-21'
     and quantity_total = 3)
  and (select count(*) = 2
       from public.nightly_rates
       where rate_plan_id = '30000000-0000-4000-8000-000000000040'
         and stay_date between '2027-01-20' and '2027-01-21'
         and amount = 1300),
  'calendar RPC writes matching inventory and nightly rates'
);

select ok(
  public.submit_property_for_review('30000000-0000-4000-8000-000000000020'),
  'partner owner can submit a bookable property for review'
);
select ok(
  (select status = 'pending_review' and is_published = false
   from public.properties where id = '30000000-0000-4000-8000-000000000020'),
  'submission keeps the property unpublished pending approval'
);

reset role;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"30000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select ok(public.accept_administrator_invitation(), 'invited administrator accepts verified invitation');
select is((select count(*)::integer from public.get_admin_property_review_queue()),0,'AAL1 administrator cannot retrieve private property review details');

select throws_ok(
  $sql$select public.review_property_listing('30000000-0000-4000-8000-000000000020', 'approved', null)$sql$,
  'P0001',
  'Administrator MFA (AAL2) is required',
  'administrator without AAL2 cannot publish the property'
);

reset role;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"30000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',
  true
);
set local role authenticated;

select is((select count(*)::integer from public.get_admin_property_review_queue() where id='30000000-0000-4000-8000-000000000020'),1,'AAL2 administrator can retrieve the full pending property review record');
select ok(
  public.review_property_listing('30000000-0000-4000-8000-000000000020', 'approved', 'Business and listing details verified'),
  'administrator with AAL2 can approve the property'
);
reset role;
select ok(
  (select status = 'active' and is_published = true and reviewed_by = '30000000-0000-4000-8000-000000000001'
   from public.properties where id = '30000000-0000-4000-8000-000000000020'),
  'approved property is published with an audit-linked reviewer'
);

reset role;
select is(
  (select count(*)::integer from public.search_available_properties('2027-01-20'::date,'2027-01-22'::date,2::smallint,0::smallint,'Cape Town'::text)
   where property_id='30000000-0000-4000-8000-000000000020'),
  1,
  'operating and approved property is returned by live availability search'
);
update public.properties set operating_status='temporarily_closed'
where id='30000000-0000-4000-8000-000000000020';
select is(
  (select count(*)::integer from public.search_available_properties('2027-01-20'::date,'2027-01-22'::date,2::smallint,0::smallint,'Cape Town'::text)
   where property_id='30000000-0000-4000-8000-000000000020'),
  0,
  'temporarily closed property is excluded from live availability search'
);
update public.properties set operating_status='operating'
where id='30000000-0000-4000-8000-000000000020';

set local role anon;
select is(
  (select address_line_1 from public.get_public_property_location('30000000-0000-4000-8000-000000000020'::uuid)),
  null::text,
  'public location projection hides the exact address by default'
);
reset role;
update public.properties set hide_exact_address=false
where id='30000000-0000-4000-8000-000000000020';
set local role anon;
select is(
  (select address_line_1 from public.get_public_property_location('30000000-0000-4000-8000-000000000020'::uuid)),
  null::text,
  'public location projection never exposes the exact address even when the legacy host flag is disabled'
);
reset role;

reset role;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"30000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

select is(
  public.upsert_property_calendar(
    '30000000-0000-4000-8000-000000000040',
    '2027-01-22',
    '2027-01-22',
    2,
    1400
  ),
  1,
  'property owner can update availability and rates after publication'
);

reset role;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is(
  public.upsert_property_calendar('30000000-0000-4000-8000-000000000040','2027-01-25','2027-01-26',2,1250),
  2,
  'inventory-only manager can update rates and availability without listing-edit permission'
);

reset role;
select set_config('request.jwt.claim.sub','30000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"30000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;

update public.properties set name = 'Unreviewed name change'
where id = '30000000-0000-4000-8000-000000000020';

select ok(
  (select name = 'Review Test House' from public.properties where id = '30000000-0000-4000-8000-000000000020'),
  'partner cannot directly change a published listing without a new review'
);

reset role;
select set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000003', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"30000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',
  true
);
set local role authenticated;

with changed as (
  update public.inventory_days
  set quantity_total = 9
  where room_type_id = '30000000-0000-4000-8000-000000000030'
    and stay_date = '2027-01-20'
  returning 1
)
select is(
  (select count(*)::integer from changed),
  0,
  'staff cannot change property inventory'
);

select throws_ok(
  $sql$insert into public.inventory_days (room_type_id, stay_date, quantity_total)
    values ('30000000-0000-4000-8000-000000000030', '2027-01-23', 1)$sql$,
  '42501',
  null,
  'staff cannot add inventory dates'
);

select * from finish();
rollback;
