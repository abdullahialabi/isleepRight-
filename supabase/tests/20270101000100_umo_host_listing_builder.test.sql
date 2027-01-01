begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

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

select * from finish();
rollback;
