begin;

create extension if not exists pgtap with schema extensions;

select plan(10);

select has_table('public','property_buildings','property buildings table exists');
select has_table('public','room_units','physical room units are modelled separately');
select has_table('public','beds','beds are modelled separately from room types');
select has_table('public','property_media','property media metadata table exists');
select has_table('public','property_authority_documents','private verification evidence metadata exists');
select has_table('public','property_members','property-scoped access assignments exist');
select has_function('public','get_property_completion_checklist',array['uuid'],'completion checklist RPC exists');
select has_function('public','assign_property_manager',array['uuid','text','text','jsonb'],'owner-only property manager assignment RPC exists');
select has_function('public','revoke_property_member',array['uuid'],'owner-only audited access revocation RPC exists');
select ok(
  (select relrowsecurity from pg_class where oid='public.property_authority_documents'::regclass),
  'verification evidence table has row-level security enabled'
);

select * from finish();
rollback;
