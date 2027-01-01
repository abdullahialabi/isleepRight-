begin;

create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users(id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values
 ('40000000-0000-4000-8000-000000000001','authenticated','authenticated','owner-scope@example.test','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now()),
 ('40000000-0000-4000-8000-000000000002','authenticated','authenticated','manager-scope@example.test','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now()),
 ('40000000-0000-4000-8000-000000000003','authenticated','authenticated','inventory-scope@example.test','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now()),
 ('40000000-0000-4000-8000-000000000004','authenticated','authenticated','staff-one@example.test','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now()),
 ('40000000-0000-4000-8000-000000000005','authenticated','authenticated','staff-two@example.test','',now(),'{"provider":"email","providers":["email"]}'::jsonb,'{}'::jsonb,now(),now());

insert into public.organizations(id,legal_name,display_name,status)
values('40000000-0000-4000-8000-000000000010','Scope Test Org','Scope Test Org','active');
insert into public.organization_memberships(organization_id,user_id,role,status)
values('40000000-0000-4000-8000-000000000010','40000000-0000-4000-8000-000000000001','owner','active');

insert into public.properties(id,organization_id,name,slug,property_type,city,status)
values
 ('40000000-0000-4000-8000-000000000020','40000000-0000-4000-8000-000000000010','Assigned Property','assigned-property','guesthouse','Cape Town','draft'),
 ('40000000-0000-4000-8000-000000000021','40000000-0000-4000-8000-000000000010','Unassigned Property','unassigned-property','guesthouse','Cape Town','draft');

select set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"40000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select ok(
 public.assign_property_manager('40000000-0000-4000-8000-000000000020','manager-scope@example.test','manager') is not null,
 'owner can assign a manager to one property'
);
select ok(
 public.assign_property_manager('40000000-0000-4000-8000-000000000020','inventory-scope@example.test','manager',
   '{"listing_manage":false,"inventory_manage":true,"reservations_manage":true,"guest_contact":true}'::jsonb) is not null,
 'owner can assign inventory-only manager permissions'
);
select ok(
 public.assign_property_manager('40000000-0000-4000-8000-000000000020','staff-one@example.test','staff') is not null,
 'owner can assign the third management account'
);
select throws_ok(
  $sql$select public.assign_property_manager('40000000-0000-4000-8000-000000000020','staff-two@example.test','staff')$sql$,
  'P0001',
  'A property can have no more than three active management staff accounts',
  'owner cannot exceed the three-account management team limit'
);

reset role;
select set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"40000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select is(
 (select count(*)::integer from public.properties where id='40000000-0000-4000-8000-000000000020'),
 1,
 'assigned manager can access the assigned property'
);
select is(
 (select count(*)::integer from public.properties where id='40000000-0000-4000-8000-000000000021'),
 0,
 'assigned manager cannot access another property in the same organisation'
);
select is(
 (select count(*)::integer from public.organization_memberships where organization_id='40000000-0000-4000-8000-000000000010' and user_id='40000000-0000-4000-8000-000000000002' and role='manager' and status='active'),
 1,
 'property assignment creates the minimum organisation membership needed for workspace discovery'
);

select is((select count(*)::integer from public.get_partner_properties()),1,'partner property details RPC returns only assigned properties');
select is((select count(*)::integer from public.get_partner_properties() where id='40000000-0000-4000-8000-000000000021'),0,'partner property details RPC cannot expose an unassigned property');

reset role;
select set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"40000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',true);
set local role authenticated;
select ok(private.can_manage_property_inventory('40000000-0000-4000-8000-000000000020'),'inventory-only manager can manage sellable inventory');
select ok(not private.can_manage_property_settings('40000000-0000-4000-8000-000000000020'),'inventory-only manager cannot edit listing structure');

select * from finish();
rollback;
