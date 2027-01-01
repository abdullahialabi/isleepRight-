begin;

create extension if not exists pgtap with schema extensions;

select plan(21);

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

select ok(not has_column_privilege('anon','public.properties','address_line_1','SELECT'),'anonymous clients cannot query raw street address');
select ok(not has_column_privilege('anon','public.properties','latitude','SELECT'),'anonymous clients cannot query exact property coordinates');
select ok(not has_column_privilege('anon','public.properties','email','SELECT'),'anonymous clients cannot query host email');
select ok(has_function_privilege('anon','public.get_public_property_location(uuid)','EXECUTE'),'anonymous guests can use the controlled public location projection');
select ok(not has_column_privilege('authenticated','public.properties','address_line_1','SELECT'),'authenticated guests cannot query raw street address');
select ok(not has_column_privilege('authenticated','public.properties','email','SELECT'),'authenticated guests cannot query host email');
select has_function('public','get_partner_properties',array[]::text[],'scoped partner property details RPC exists');
select ok(has_function_privilege('authenticated','public.get_partner_properties()','EXECUTE'),'authenticated partners can call the scoped property RPC');
select ok(exists(select 1 from pg_trigger where tgrelid='public.properties'::regclass and tgname='properties_listing_audit' and not tgisinternal),'property edits are written to the audit history');
select has_function('public','get_staff_properties',array[]::text[],'limited staff property projection RPC exists');
select ok(has_function_privilege('authenticated','public.get_staff_properties()','EXECUTE'),'authenticated staff can call the limited property projection');

select * from finish();
rollback;
