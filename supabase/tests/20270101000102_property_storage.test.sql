-- The CI stack keeps PostgreSQL and Storage enabled while excluding unrelated services.
begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

select is((select public from storage.buckets where id='property-media'),false,'property media bucket is private');
select is((select public from storage.buckets where id='property-evidence'),false,'property evidence bucket is private');
select is((select file_size_limit::bigint from storage.buckets where id='property-media'),10485760::bigint,'property media bucket enforces a 10 MB file limit');
select is((select file_size_limit::bigint from storage.buckets where id='property-evidence'),10485760::bigint,'property evidence bucket enforces a 10 MB file limit');

select * from finish();
rollback;
