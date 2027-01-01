begin;

create extension if not exists pgtap with schema extensions;
select plan(4);

select ok(
  (select with_check like '%objects.name%' from pg_policies where schemaname='storage' and tablename='objects' and policyname='property evidence upload by assigned owner'),
  'property evidence upload policy uses the Storage object path, not the property display name'
);
select ok(
  (select qual like '%objects.name%' from pg_policies where schemaname='storage' and tablename='objects' and policyname='property evidence read by assigned owner or reviewer'),
  'property evidence read policy binds access to the exact Storage object path'
);
select ok(
  (select with_check like '%objects.name%' from pg_policies where schemaname='storage' and tablename='objects' and policyname='property media upload by assigned owner'),
  'property media upload policy uses the Storage object path'
);
select ok(
  (select qual like '%objects.name%' from pg_policies where schemaname='storage' and tablename='objects' and policyname='property media signed read'),
  'property media read policy uses the Storage object path for both published and owner access'
);

select * from finish();
rollback;
