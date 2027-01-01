begin;

create extension if not exists pgtap with schema extensions;

select plan(14);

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
  ('30000000-0000-4000-8000-000000000010', '30000000-0000-4000-8000-000000000003', 'staff', 'active');

insert into public.properties (
  id, organization_id, name, slug, property_type, description, phone, city, province, suburb, address_line_1, latitude, longitude,
  check_in_time, check_out_time, guest_rules, cancellation_policy, smoking_policy, pets_policy, children_policy, parking_policy, payment_methods, emergency_contact_phone, guest_support_email, amenities_none_confirmed,
  safety_none_confirmed, facilities_none_confirmed, nearby_none_confirmed, status, is_published
)
values (
  '30000000-0000-4000-8000-000000000020',
  '30000000-0000-4000-8000-000000000010',
  'Review Test House',
  'review-test-house',
  'guesthouse',
  'A furnished guest house in Sea Point.',
  '+27210000000',
  'Cape Town',
  'Western Cape',
  'Sea Point',
  '1 Ocean Road',
  -33.9200,
  18.3800,
  '14:00',
  '10:00',
  'No smoking indoors',
  'Free cancellation up to 48 hours before arrival',
  'Non-smoking indoors',
  'No pets',
  'Children welcome',
  'Free parking on site',
  array['card','cash'],
  '+27210000001',
  'support@example.test',
  true,
  true,
  true,
  true,
  'draft',
  false
);

insert into public.room_types (id, property_id, name, max_adults, max_children, room_area, room_length, room_width, dimension_unit, bathroom_type, bathroom_count)
values (
  '30000000-0000-4000-8000-000000000030',
  '30000000-0000-4000-8000-000000000020',
  'Double room',
  2,
  0,
  20,
  5,
  4,
  'm',
  'ensuite',
  1
);

insert into public.room_units (id,property_id,room_type_id,unit_label)
values ('30000000-0000-4000-8000-000000000031','30000000-0000-4000-8000-000000000020','30000000-0000-4000-8000-000000000030','101');
insert into public.room_units (id,property_id,room_type_id,unit_label)
values
 ('30000000-0000-4000-8000-000000000032','30000000-0000-4000-8000-000000000020','30000000-0000-4000-8000-000000000030','102'),
 ('30000000-0000-4000-8000-000000000033','30000000-0000-4000-8000-000000000020','30000000-0000-4000-8000-000000000030','103');
insert into public.room_beds (room_unit_id,bed_type,bunk_position)
values
 ('30000000-0000-4000-8000-000000000031','double','not_bunk'),
 ('30000000-0000-4000-8000-000000000032','double','not_bunk'),
 ('30000000-0000-4000-8000-000000000033','double','not_bunk');

insert into public.host_terms_acceptances (property_id,user_id,terms_version,privacy_version)
values ('30000000-0000-4000-8000-000000000020','30000000-0000-4000-8000-000000000002','2027-01-01','2027-01-01');

insert into public.host_verification_documents (property_id,document_type,storage_path,original_filename,uploaded_by)
values
 ('30000000-0000-4000-8000-000000000020','identity_document','30000000-0000-4000-8000-000000000020/identity/id.pdf','id.pdf','30000000-0000-4000-8000-000000000002'),
 ('30000000-0000-4000-8000-000000000020','ownership_proof','30000000-0000-4000-8000-000000000020/ownership/title.pdf','title.pdf','30000000-0000-4000-8000-000000000002');

insert into public.property_media (property_id,media_category,storage_path,alt_text,is_cover,uploaded_by,rights_confirmed)
values ('30000000-0000-4000-8000-000000000020','exterior','30000000-0000-4000-8000-000000000020/exterior/cover.jpg','Exterior of the property',true,'30000000-0000-4000-8000-000000000002',true);
insert into public.property_media (property_id,room_type_id,media_category,storage_path,alt_text,uploaded_by,rights_confirmed)
values ('30000000-0000-4000-8000-000000000020','30000000-0000-4000-8000-000000000030','room','30000000-0000-4000-8000-000000000020/room/double.jpg','Double room with queen bed','30000000-0000-4000-8000-000000000002',true);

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

select throws_ok(
  $sql$select public.upsert_property_calendar(
    '30000000-0000-4000-8000-000000000040',
    '2027-01-20',
    '2027-01-21',
    3,
    1300
  )$sql$,
  'P0001',
  'Property manager access is required',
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

select public.confirm_property_listing_preview('30000000-0000-4000-8000-000000000020');
update public.properties set description='Updated guest-facing description.' where id='30000000-0000-4000-8000-000000000020';
select ok((select previewed_at is null and host_accuracy_confirmed_at is null from public.properties where id='30000000-0000-4000-8000-000000000020'),'editing listing details invalidates the prior preview');
select public.confirm_property_listing_preview('30000000-0000-4000-8000-000000000020');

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

select ok(
  public.review_property_listing('30000000-0000-4000-8000-000000000020', 'approved', 'Business and listing details verified'),
  'administrator with AAL2 can approve the property'
);
select ok(
  (select status = 'active' and is_published = true and reviewed_by = '30000000-0000-4000-8000-000000000001'
   from public.properties where id = '30000000-0000-4000-8000-000000000020'),
  'approved property is published with an audit-linked reviewer'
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
    '2027-01-22',
    '2027-01-22',
    2,
    1400
  ),
  1,
  'property owner can update availability and rates after publication'
);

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
