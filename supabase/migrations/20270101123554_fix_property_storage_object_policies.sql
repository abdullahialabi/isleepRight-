-- UMO Milestone 1 production correction: qualify Storage object paths explicitly.
-- Without the qualification, PostgreSQL resolves "name" to properties.name inside
-- the correlated subqueries, breaking owner uploads and media reads.

drop policy if exists "property evidence upload by assigned owner" on storage.objects;
drop policy if exists "property evidence read by assigned owner or reviewer" on storage.objects;
drop policy if exists "property media signed read" on storage.objects;
drop policy if exists "property media upload by assigned owner" on storage.objects;
drop policy if exists "property media update by assigned owner" on storage.objects;
drop policy if exists "property media delete by assigned owner" on storage.objects;

create policy "property evidence upload by assigned owner"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'property-evidence'
  and exists (
    select 1
    from public.properties p
    where p.id::text = (storage.foldername(storage.objects.name))[1]
      and (
        private.is_org_member(p.organization_id, 'owner'::public.membership_role)
        or private.can_manage_property_settings(p.id)
      )
      and private.is_verified_user()
  )
);

create policy "property evidence read by assigned owner or reviewer"
on storage.objects for select to authenticated
using (
  bucket_id = 'property-evidence'
  and exists (
    select 1
    from public.property_authority_documents d
    join public.properties p on p.id = d.property_id
    where d.storage_path = storage.objects.name
      and (
        private.is_org_member(p.organization_id, 'owner'::public.membership_role)
        or private.has_admin_aal2()
        or (
          d.uploaded_by = (select auth.uid())
          and private.can_manage_property_settings(p.id)
        )
      )
  )
);

create policy "property media signed read"
on storage.objects for select to anon, authenticated
using (
  (
    bucket_id = 'property-media'
    and exists (
      select 1
      from public.property_media m
      join public.properties p on p.id = m.property_id
      where m.storage_path = storage.objects.name
        and m.moderation_status = 'approved'
        and p.status = 'active'::public.property_status
        and p.is_published
    )
  )
  or (
    bucket_id = 'property-media'
    and exists (
      select 1
      from public.properties p
      where p.id::text = (storage.foldername(storage.objects.name))[1]
        and (private.can_manage_property(p.id) or private.has_admin_aal2())
    )
  )
);

create policy "property media upload by assigned owner"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'property-media'
  and exists (
    select 1
    from public.properties p
    where p.id::text = (storage.foldername(storage.objects.name))[1]
      and private.can_manage_property_settings(p.id)
      and private.is_verified_user()
  )
);

create policy "property media update by assigned owner"
on storage.objects for update to authenticated
using (
  bucket_id = 'property-media'
  and exists (
    select 1
    from public.properties p
    where p.id::text = (storage.foldername(storage.objects.name))[1]
      and private.can_manage_property_settings(p.id)
      and private.is_verified_user()
  )
)
with check (
  bucket_id = 'property-media'
  and exists (
    select 1
    from public.properties p
    where p.id::text = (storage.foldername(storage.objects.name))[1]
      and private.can_manage_property_settings(p.id)
      and private.is_verified_user()
  )
);

create policy "property media delete by assigned owner"
on storage.objects for delete to authenticated
using (
  bucket_id = 'property-media'
  and exists (
    select 1
    from public.properties p
    where p.id::text = (storage.foldername(storage.objects.name))[1]
      and private.can_manage_property_settings(p.id)
      and private.is_verified_user()
  )
);
