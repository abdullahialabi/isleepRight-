begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

select ok((select relrowsecurity from pg_class where oid='public.host_terms_acceptances'::regclass),'host consent table has RLS');
select ok((select relrowsecurity from pg_class where oid='public.property_buildings'::regclass),'building table has RLS');
select ok((select relrowsecurity from pg_class where oid='public.room_units'::regclass),'physical room unit table has RLS');
select ok((select relrowsecurity from pg_class where oid='public.room_beds'::regclass),'bed table has RLS');
select ok((select relrowsecurity from pg_class where oid='public.property_amenities'::regclass),'property amenities have RLS');
select ok((select relrowsecurity from pg_class where oid='public.room_amenities'::regclass),'room amenities have RLS');
select ok((select relrowsecurity from pg_class where oid='public.property_facilities'::regclass),'facilities have RLS');
select ok((select relrowsecurity from pg_class where oid='public.property_safety_declarations'::regclass),'safety declarations have RLS');
select ok((select relrowsecurity from pg_class where oid='public.property_media'::regclass),'property media metadata has RLS');
select ok((select relrowsecurity from pg_class where oid='public.host_verification_documents'::regclass),'verification document metadata has RLS');
select ok((select relrowsecurity from pg_class where oid='public.nearby_places'::regclass),'nearby places have RLS');
select ok((select relrowsecurity from pg_class where oid='public.property_verification_events'::regclass),'verification event history has RLS');
select ok((select not public from storage.buckets where id='property-media'),'listing media bucket is private');
select ok((select not public from storage.buckets where id='host-verification'),'identity and ownership evidence bucket is private');
select ok(not has_column_privilege('authenticated','public.property_media','moderation_status','UPDATE'),'hosts cannot self-approve media moderation');
select ok(not has_column_privilege('authenticated','public.host_verification_documents','review_status','INSERT'),'hosts cannot insert pre-approved verification documents');
select ok(not has_column_privilege('authenticated','public.nearby_places','is_verified','UPDATE'),'hosts cannot mark nearby places platform verified');
select ok(not has_column_privilege('authenticated','public.nearby_places','distance_source','UPDATE'),'hosts cannot claim platform-calculated distance');
select ok(not has_column_privilege('authenticated','public.room_types','capacity_override_status','UPDATE'),'hosts cannot self-approve occupancy overrides');

select * from finish();
rollback;
