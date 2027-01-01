begin;

create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
 ('50000000-0000-4000-8000-000000000001','authenticated','authenticated','address-guest@example.test','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now()),
 ('50000000-0000-4000-8000-000000000002','authenticated','authenticated','other-address-guest@example.test','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now());

insert into public.organizations(id,legal_name,display_name,status)
values('50000000-0000-4000-8000-000000000010','Address Test Org','Address Test Org','active');

insert into public.properties(
 id,organization_id,name,slug,property_type,city,status,is_published,address_line_1,suburb,province,postal_code,latitude,longitude,hide_exact_address
) values (
 '50000000-0000-4000-8000-000000000020','50000000-0000-4000-8000-000000000010',
 'Address Test House','address-test-house','guesthouse','Cape Town','active',true,
 '10 Test Street','Gardens','Western Cape','8001',-33.93,18.41,false
);

insert into public.room_types(id,property_id,name,max_adults,max_children,room_kind,room_area_m2,bathroom_type,pricing_unit)
values('50000000-0000-4000-8000-000000000030','50000000-0000-4000-8000-000000000020','Dormitory',4,0,'dormitory',24,'shared','per_bed');

insert into public.room_units(id,property_id,room_type_id,unit_label)
values('50000000-0000-4000-8000-000000000031','50000000-0000-4000-8000-000000000020','50000000-0000-4000-8000-000000000030','D1');

insert into public.beds(id,property_id,room_unit_id,label,bed_type,bunk_level,length_cm,width_cm)
values
 ('50000000-0000-4000-8000-000000000032','50000000-0000-4000-8000-000000000020','50000000-0000-4000-8000-000000000031','Upper 1','bunk','upper',200,90),
 ('50000000-0000-4000-8000-000000000033','50000000-0000-4000-8000-000000000020','50000000-0000-4000-8000-000000000031','Lower 1','bunk','lower',200,90);

insert into public.rate_plans(id,property_id,room_type_id,name,currency)
values('50000000-0000-4000-8000-000000000040','50000000-0000-4000-8000-000000000020','50000000-0000-4000-8000-000000000030','Standard','ZAR');

insert into public.inventory_days(room_type_id,stay_date,quantity_total)
select '50000000-0000-4000-8000-000000000030',current_date + d,1 from generate_series(10,12) d;
insert into public.nightly_rates(rate_plan_id,stay_date,amount)
select '50000000-0000-4000-8000-000000000040',current_date + d,500 from generate_series(10,11) d;

set local role anon;
select ok(
 (select address_line_1 is null and address_line_2 is null and postal_code is null and latitude is null and longitude is null and hide_exact_address
  from public.get_public_property_location('50000000-0000-4000-8000-000000000020')),
 'public property location never reveals the exact address, even when the host legacy flag is false'
);
select is(
 (public.get_public_room_details('50000000-0000-4000-8000-000000000030')->>'pricing_unit'),
 'per_bed',
 'public room projection exposes the room pricing unit'
);
select ok(
 (public.get_public_room_details('50000000-0000-4000-8000-000000000030')->>'max_adults')::integer = 4
 and (public.get_public_room_details('50000000-0000-4000-8000-000000000030')->>'room_area_m2')::numeric = 24,
 'public room projection exposes capacity and room dimensions'
);
select ok(
 jsonb_array_length(public.get_public_room_details('50000000-0000-4000-8000-000000000030')->'beds') = 2,
 'public room projection exposes aggregated sellable bed configuration'
);
select ok(
 not has_function_privilege('anon','public.get_confirmed_reservation_property_location(uuid)','EXECUTE'),
 'anonymous users cannot call the confirmed-reservation address endpoint'
);

select set_config('request.jwt.claim.sub','50000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
reset role;
set local role authenticated;
select set_config('test.address_reservation_id',reservation_id::text,true)
from public.create_reservation(
 '50000000-0000-4000-8000-000000000020',
 '50000000-0000-4000-8000-000000000030',
 '50000000-0000-4000-8000-000000000040',
 current_date + 10,current_date + 12,2::smallint,'50000000-0000-4000-8000-000000000101',0::smallint,null
);

reset role;
set local role service_role;
insert into public.payment_records(reservation_id,guest_id,provider,provider_reference,amount,currency,status)
select current_setting('test.address_reservation_id')::uuid,'50000000-0000-4000-8000-000000000001','mock','address-payment-1',1000,'ZAR','pending';
select is(
 public.apply_payment_event('mock','address-event-1','address-payment-1','payment.succeeded'),
 'confirmed',
 'successful payment confirms the reservation before exact address access is granted'
);

reset role;
select set_config('request.jwt.claim.sub','50000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"50000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is(
 (select address_line_1 from public.get_confirmed_reservation_property_location(current_setting('test.address_reservation_id')::uuid)),
 '10 Test Street',
 'the confirmed guest receives the exact property address for their own paid reservation'
);

reset role;
select set_config('request.jwt.claim.sub','50000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"50000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is(
 (select count(*)::integer from public.get_confirmed_reservation_property_location(current_setting('test.address_reservation_id')::uuid)),
 0,
 'a different guest cannot retrieve another guest reservation address'
);

select * from finish();
rollback;
