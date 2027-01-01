begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

select like(
  (select with_check from pg_policies where schemaname='storage' and tablename='objects' and policyname='property evidence upload by assigned owner'),
  '%objects.name%',
  'property evidence upload policy uses the Storage object path, not the property display name'
);
select like(
  (select qual from pg_policies where schemaname='storage' and tablename='objects' and policyname='property evidence read by assigned owner or reviewer'),
  '%objects.name%',
  'property evidence read policy binds access to the exact Storage object path'
);
select like(
  (select with_check from pg_policies where schemaname='storage' and tablename='objects' and policyname='property media upload by assigned owner'),
  '%objects.name%',
  'property media upload policy uses the Storage object path'
);
select like(
  (select qual from pg_policies where schemaname='storage' and tablename='objects' and policyname='property media signed read'),
  '%objects.name%',
  'property media read policy uses the Storage object path for both published and owner access'
);

select * from finish();
rollback;
