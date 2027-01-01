-- UMO Milestone 1: host identity, structured listing builder, evidence, media and verification.
-- Existing marketplace tables and reservation lifecycle are preserved.

alter table public.properties
  add column if not exists legal_business_name text,
  add column if not exists operating_status text not null default 'operating' check (operating_status in ('operating','temporarily_closed','seasonal','not_yet_open')),
  add column if not exists host_terms_accepted_at timestamptz,
  add column if not exists host_privacy_accepted_at timestamptz,
  add column if not exists host_type text not null default 'business' check (host_type in ('individual','business','manager')),
  add column if not exists suburb text,
  add column if not exists directions text,
  add column if not exists landmark text,
  add column if not exists short_summary text,
  add column if not exists languages_spoken text[] not null default '{}',
  add column if not exists check_in_time time,
  add column if not exists check_out_time time,
  add column if not exists reception_hours text,
  add column if not exists quiet_hours text,
  add column if not exists age_restrictions text,
  add column if not exists smoking_policy text,
  add column if not exists pets_policy text,
  add column if not exists children_policy text,
  add column if not exists parking_details text,
  add column if not exists payment_methods text[] not null default '{}',
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_phone text,
  add column if not exists hide_exact_address boolean not null default true,
  add column if not exists facilities_confirmed_none boolean not null default false,
  add column if not exists nearby_places_confirmed_none boolean not null default false,
  add column if not exists safety_information_confirmed boolean not null default false;

alter table public.room_types
  add column if not exists room_kind text not null default 'private' check (room_kind in ('private','dormitory','shared_room')),
  add column if not exists room_area_m2 numeric(8,2) check (room_area_m2 is null or room_area_m2 > 0),
  add column if not exists bathroom_type text check (bathroom_type in ('private_ensuite','private_external','shared','none','not_confirmed')),
  add column if not exists pricing_unit text not null default 'per_room' check (pricing_unit in ('per_room','per_bed')),
  add column if not exists gender_policy text,
  add column if not exists locker_arrangements text,
  add column if not exists accessibility_notes text;

create table if not exists public.property_members (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('manager','staff')),
  permissions jsonb not null default '{"listing_manage":false,"inventory_manage":false,"reservations_manage":false,"guest_contact":false}'::jsonb,
  status text not null default 'active' check (status in ('pending','active','suspended','removed')),
  assigned_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(property_id,user_id)
);
create index if not exists property_members_user_idx on public.property_members(user_id,status);

create table if not exists public.property_buildings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  floor_count smallint not null default 1 check (floor_count between 1 and 200),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(property_id,name),
  unique(id,property_id)
);
create index if not exists property_buildings_property_idx on public.property_buildings(property_id);

create table if not exists public.room_units (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  building_id uuid,
  unit_label text not null,
  guest_alias text,
  floor_label text,
  operational_status text not null default 'active' check (operational_status in ('active','maintenance','inactive')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(room_type_id,unit_label),
  unique(id,property_id),
  foreign key(room_type_id,property_id) references public.room_types(id,property_id) on delete cascade,
  foreign key(building_id,property_id) references public.property_buildings(id,property_id)
);
create index if not exists room_units_property_idx on public.room_units(property_id,room_type_id);

create table if not exists public.beds (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_unit_id uuid not null references public.room_units(id) on delete cascade,
  label text not null,
  bed_type text not null check (bed_type in ('single','double','queen','king','bunk','sofa_bed','cot','other')),
  bunk_level text not null default 'not_applicable' check (bunk_level in ('upper','lower','not_applicable')),
  length_cm numeric(7,2) check (length_cm is null or length_cm > 0),
  width_cm numeric(7,2) check (width_cm is null or width_cm > 0),
  is_sellable boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  unique(room_unit_id,label),
  foreign key(room_unit_id,property_id) references public.room_units(id,property_id) on delete cascade
);
create index if not exists beds_property_idx on public.beds(property_id,room_unit_id);

create table if not exists public.amenity_catalog (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  category text not null check (category in ('bedroom','bathroom','kitchen','technology','comfort','accessibility','security','general')),
  display_name text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0
);
insert into public.amenity_catalog(code,category,display_name,sort_order) values
 ('wifi','technology','Wi-Fi',10),('tv','technology','Television',20),('air_conditioning','comfort','Air conditioning',30),
 ('heating','comfort','Heating',40),('desk','bedroom','Work desk',50),('wardrobe','bedroom','Wardrobe',60),
 ('iron','bedroom','Iron',70),('ironing_board','bedroom','Ironing board',80),('hair_dryer','bathroom','Hair dryer',90),
 ('ensuite_bathroom','bathroom','En-suite bathroom',100),('shared_bathroom','bathroom','Shared bathroom',110),
 ('shower','bathroom','Shower',120),('bathtub','bathroom','Bathtub',130),('towels','bathroom','Towels',140),
 ('kettle','kitchen','Kettle',150),('fridge','kitchen','Refrigerator',160),('microwave','kitchen','Microwave',170),
 ('kitchen_access','kitchen','Kitchen access',180),('wheelchair_access','accessibility','Wheelchair access',190),
 ('step_free_access','accessibility','Step-free access',200),('locker','security','Secure locker',210),
 ('smoke_detector','security','Smoke detector',220),('blackout_curtains','comfort','Blackout curtains',230),
 ('fan','comfort','Fan',240),('balcony','general','Balcony',250),('sea_view','general','Sea view',260)
on conflict(code) do update set category=excluded.category,display_name=excluded.display_name,sort_order=excluded.sort_order;

create table if not exists public.property_amenities (
  property_id uuid not null references public.properties(id) on delete cascade,
  amenity_id uuid not null references public.amenity_catalog(id) on delete restrict,
  notes text,
  availability_status text not null default 'available' check (availability_status in ('available','unavailable','not_applicable','not_confirmed')),
  primary key(property_id,amenity_id)
);
create table if not exists public.room_amenities (
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  amenity_id uuid not null references public.amenity_catalog(id) on delete restrict,
  quantity smallint check (quantity is null or quantity >= 0),
  notes text,
  availability_status text not null default 'available' check (availability_status in ('available','unavailable','not_applicable','not_confirmed')),
  primary key(room_type_id,amenity_id)
);

create table if not exists public.property_facilities (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  facility_type text not null,
  name text not null,
  description text,
  rules text,
  location_notes text,
  opening_hours text,
  availability_status text not null default 'available' check (availability_status in ('available','unavailable','not_applicable','not_confirmed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists property_facilities_property_idx on public.property_facilities(property_id);

create table if not exists public.property_safety_declarations (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  feature_type text not null check (feature_type in ('smoke_alarm','fire_alarm','fire_extinguisher','emergency_exit','first_aid_kit','cctv_common_area','security_personnel','emergency_plan','other')),
  status text not null check (status in ('available','unavailable','not_applicable','not_confirmed')),
  quantity integer check (quantity is null or quantity >= 0),
  location_notes text,
  details text,
  declared_by uuid not null default auth.uid() references auth.users(id),
  declared_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists property_safety_property_idx on public.property_safety_declarations(property_id);

create table if not exists public.property_media (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_type_id uuid references public.room_types(id) on delete cascade,
  category text not null check (category in ('property','room','bathroom','amenity','safety','surrounding_area')),
  storage_path text not null unique,
  caption text,
  alt_text text not null,
  sort_order integer not null default 0,
  is_cover boolean not null default false,
  moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected')),
  moderation_note text,
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  check ((category = 'property' and room_type_id is null) or (category in ('room','bathroom') and room_type_id is not null) or (category in ('amenity','safety','surrounding_area') and room_type_id is null)),
  check (split_part(storage_path,'/',1)=property_id::text),
  foreign key(room_type_id,property_id) references public.room_types(id,property_id) on delete cascade
);
create index if not exists property_media_property_order_idx on public.property_media(property_id,category,sort_order);
create unique index if not exists property_media_one_cover_idx on public.property_media(property_id) where is_cover and category='property';

create table if not exists public.property_nearby_places (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  category text not null check (category in ('transport','beach','restaurant','shop','hospital','attraction','airport','university','other')),
  distance_value numeric(8,2) check (distance_value is null or distance_value >= 0),
  distance_unit text not null default 'km' check (distance_unit in ('m','km','minutes_walk','minutes_drive')),
  description text,
  address text,
  created_at timestamptz not null default now()
);
create index if not exists property_nearby_places_property_idx on public.property_nearby_places(property_id);

create table if not exists public.property_authority_documents (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  document_type text not null check (document_type in ('host_identity','ownership','authority_to_let','business_registration','address_evidence','other')),
  storage_path text not null unique,
  original_filename text not null,
  status text not null default 'submitted' check (status in ('submitted','under_review','verified','rejected','expired')),
  expires_on date,
  reviewer_id uuid references auth.users(id) on delete set null,
  review_note text,
  uploaded_by uuid not null default auth.uid() references auth.users(id),
  uploaded_at timestamptz not null default now(),
  reviewed_at timestamptz,
  check (split_part(storage_path,'/',1)=property_id::text)
);
create index if not exists property_authority_documents_property_idx on public.property_authority_documents(property_id,status);

-- Every new public table is explicitly exposed only to the roles that need it.
grant select on public.amenity_catalog to anon, authenticated;
grant select,insert,update,delete on public.property_members,public.property_buildings,public.room_units,public.beds,
 public.property_amenities,public.room_amenities,public.property_facilities,
 public.property_safety_declarations,public.property_media,public.property_nearby_places,
 public.property_authority_documents to authenticated;
grant all on public.property_members,public.property_buildings,public.room_units,public.beds,
 public.amenity_catalog,public.property_amenities,public.room_amenities,
 public.property_facilities,public.property_safety_declarations,public.property_media,
 public.property_nearby_places,public.property_authority_documents to service_role;

-- Existing properties/room_types use column-level grants. Explicitly grant new fields to the authenticated host workspace.
grant select (
  legal_business_name,operating_status,host_terms_accepted_at,host_privacy_accepted_at,host_type,
  suburb,directions,landmark,short_summary,languages_spoken,check_in_time,check_out_time,
  reception_hours,quiet_hours,age_restrictions,smoking_policy,pets_policy,children_policy,
  parking_details,emergency_contact_name,emergency_contact_phone,hide_exact_address,
  facilities_confirmed_none,nearby_places_confirmed_none,safety_information_confirmed
) on public.properties to authenticated;
grant update (
  legal_business_name,operating_status,host_terms_accepted_at,host_privacy_accepted_at,host_type,
  suburb,directions,landmark,short_summary,languages_spoken,check_in_time,check_out_time,
  reception_hours,quiet_hours,age_restrictions,smoking_policy,pets_policy,children_policy,
  parking_details,emergency_contact_name,emergency_contact_phone,hide_exact_address,
  facilities_confirmed_none,nearby_places_confirmed_none,safety_information_confirmed
) on public.properties to authenticated;
grant select (short_summary,check_in_time,check_out_time,reception_hours,quiet_hours,age_restrictions,smoking_policy,pets_policy,children_policy,parking_details)
on public.properties to anon;
grant select (room_kind,room_area_m2,bathroom_type,pricing_unit,gender_policy,locker_arrangements,accessibility_notes)
on public.room_types to authenticated;
grant insert (room_kind,room_area_m2,bathroom_type,pricing_unit,gender_policy,locker_arrangements,accessibility_notes)
on public.room_types to authenticated;
grant update (room_kind,room_area_m2,bathroom_type,pricing_unit,gender_policy,locker_arrangements,accessibility_notes)
on public.room_types to authenticated;

-- Guest-facing structured listing data is public only for published properties under table RLS.
grant select on public.property_amenities,public.room_amenities,public.property_facilities,
  public.property_safety_declarations,public.property_media,public.property_nearby_places to anon;

-- Remove broad table grants, then expose only the columns needed by public and authenticated guest views.
revoke select on table public.properties from anon,authenticated;
grant select (id,name,slug,description,property_type,website,country_code,province,city,status,is_published,created_at,updated_at,
  short_summary,check_in_time,check_out_time,reception_hours,quiet_hours,age_restrictions,smoking_policy,pets_policy,children_policy,parking_details)
on public.properties to anon;
grant select (id,organization_id,name,slug,description,property_type,website,country_code,province,city,status,is_published,created_at,updated_at)
on public.properties to authenticated;
-- Explicitly revoke any older column-level grants to sensitive fields as well.
revoke select (address_line_1,address_line_2,latitude,longitude,postal_code,email,phone,organization_id,reviewed_at,reviewed_by,verification_note)
on public.properties from anon;
revoke select (address_line_1,address_line_2,latitude,longitude,postal_code,email,phone,reviewed_at,reviewed_by,verification_note)
on public.properties from authenticated;

-- Controlled public projection: exact address and coordinates are returned only when the host opts to show them.
-- Use a private SECURITY DEFINER projection rather than a view: ordinary views bypass RLS by default.
drop view if exists public.public_property_locations;
create or replace function private.get_public_property_location_impl(p_property_id uuid)
returns table(
  suburb text,city text,province text,address_line_1 text,address_line_2 text,
  postal_code text,latitude numeric,longitude numeric,hide_exact_address boolean
)
language plpgsql stable security definer set search_path = ''
as $fn$
declare v_user_id uuid;
begin
  v_user_id:=(select auth.uid());
  if p_property_id is null then raise exception 'Property is required'; end if;
  -- Anonymous and authenticated guests receive the same public projection; no private host fields are returned.
  return query
  select case when p.hide_exact_address then null else p.suburb end,p.city,p.province,
    case when p.hide_exact_address then null else p.address_line_1 end,
    case when p.hide_exact_address then null else p.address_line_2 end,
    case when p.hide_exact_address then null else p.postal_code end,
    case when p.hide_exact_address then null else p.latitude end,
    case when p.hide_exact_address then null else p.longitude end,
    p.hide_exact_address
  from public.properties p
  where p.id=p_property_id and p.status='active' and p.is_published
    and (v_user_id is null or p.is_published);
end;
$fn$;
revoke all on function private.get_public_property_location_impl(uuid) from public;
grant execute on function private.get_public_property_location_impl(uuid) to anon,authenticated;

create or replace function public.get_public_property_location(p_property_id uuid)
returns table(
  suburb text,city text,province text,address_line_1 text,address_line_2 text,
  postal_code text,latitude numeric,longitude numeric,hide_exact_address boolean
)
language sql stable security invoker set search_path = ''
as $fn$
 select * from private.get_public_property_location_impl(p_property_id);
$fn$;
revoke all on function public.get_public_property_location(uuid) from public;
grant execute on function public.get_public_property_location(uuid) to anon,authenticated;


alter table public.property_members enable row level security;
alter table public.property_buildings enable row level security;
alter table public.room_units enable row level security;
alter table public.beds enable row level security;
alter table public.amenity_catalog enable row level security;
alter table public.property_amenities enable row level security;
alter table public.room_amenities enable row level security;
alter table public.property_facilities enable row level security;
alter table public.property_safety_declarations enable row level security;
alter table public.property_media enable row level security;
alter table public.property_nearby_places enable row level security;
alter table public.property_authority_documents enable row level security;

create policy "amenity catalogue is readable" on public.amenity_catalog for select to anon,authenticated using (is_active);
drop policy if exists properties_insert_for_org on public.properties;
create policy "properties_insert_for_org_owner" on public.properties for insert to authenticated with check (
 private.is_verified_user() and private.is_org_member(organization_id,'owner'));

create policy "property members read" on public.property_members for select to authenticated using (
 user_id=(select auth.uid()) or exists(select 1 from public.properties p where p.id=property_id and private.is_org_member(p.organization_id,'owner')) or private.has_admin_aal2());
create policy "property members manage" on public.property_members for all to authenticated using (
 exists(select 1 from public.properties p where p.id=property_id and private.is_org_member(p.organization_id,'owner')) and private.is_verified_user())
 with check (exists(select 1 from public.properties p where p.id=property_id and private.is_org_member(p.organization_id,'owner')) and private.is_verified_user());
create policy "property buildings read" on public.property_buildings for select to authenticated using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy "property buildings manage" on public.property_buildings for all to authenticated using (private.can_manage_property_settings(property_id) and private.is_verified_user()) with check (private.can_manage_property_settings(property_id) and private.is_verified_user());
create policy "room units read" on public.room_units for select to authenticated using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy "room units manage" on public.room_units for all to authenticated using (private.can_manage_property_settings(property_id) and private.is_verified_user()) with check (private.can_manage_property_settings(property_id) and private.is_verified_user());
create policy "beds read" on public.beds for select to authenticated using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy "beds manage" on public.beds for all to authenticated using (private.can_manage_property_settings(property_id) and private.is_verified_user()) with check (private.can_manage_property_settings(property_id) and private.is_verified_user());
create policy "property amenities read" on public.property_amenities for select to anon,authenticated using (
 exists(select 1 from public.properties p where p.id=property_id and p.status='active' and p.is_published)
 or private.can_manage_property(property_id) or private.has_admin_aal2());
create policy "property amenities manage" on public.property_amenities for all to authenticated using (private.can_manage_property_settings(property_id) and private.is_verified_user()) with check (private.can_manage_property_settings(property_id) and private.is_verified_user());
create policy "room amenities read" on public.room_amenities for select to anon,authenticated using (
 exists(select 1 from public.room_types rt join public.properties p on p.id=rt.property_id where rt.id=room_type_id and p.status='active' and p.is_published)
 or exists(select 1 from public.room_types rt where rt.id=room_type_id and private.can_manage_property(rt.property_id))
 or private.has_admin_aal2());
create policy "room amenities manage" on public.room_amenities for all to authenticated using (
 exists(select 1 from public.room_types rt where rt.id=room_type_id and private.can_manage_property_settings(rt.property_id) and private.is_verified_user()))
 with check (exists(select 1 from public.room_types rt where rt.id=room_type_id and private.can_manage_property_settings(rt.property_id) and private.is_verified_user()));
create policy "property facilities read" on public.property_facilities for select to anon,authenticated using (
 exists(select 1 from public.properties p where p.id=property_id and p.status='active' and p.is_published)
 or private.can_manage_property(property_id) or private.has_admin_aal2());
create policy "property facilities manage" on public.property_facilities for all to authenticated using (private.can_manage_property_settings(property_id) and private.is_verified_user()) with check (private.can_manage_property_settings(property_id) and private.is_verified_user());
create policy "property safety read" on public.property_safety_declarations for select to anon,authenticated using (
 exists(select 1 from public.properties p where p.id=property_id and p.status='active' and p.is_published)
 or private.can_manage_property(property_id) or private.has_admin_aal2());
create policy "property safety insert" on public.property_safety_declarations for insert to authenticated with check (private.can_manage_property_settings(property_id) and private.is_verified_user() and declared_by=(select auth.uid()));
create policy "property media read" on public.property_media for select to anon,authenticated using (
 (moderation_status='approved' and exists(select 1 from public.properties p where p.id=property_id and p.status='active' and p.is_published))
 or private.can_manage_property(property_id) or private.has_admin_aal2());
create policy "property media insert" on public.property_media for insert to authenticated with check (private.can_manage_property_settings(property_id) and private.is_verified_user() and uploaded_by=(select auth.uid()) and moderation_status='pending');
create policy "property media update own pending" on public.property_media for update to authenticated using (private.can_manage_property_settings(property_id) and moderation_status in ('pending','rejected')) with check (private.can_manage_property_settings(property_id) and moderation_status in ('pending','rejected'));
create policy "property media delete own pending" on public.property_media for delete to authenticated using (private.can_manage_property_settings(property_id) and moderation_status in ('pending','rejected'));
create policy "nearby places read" on public.property_nearby_places for select to anon,authenticated using (
 exists(select 1 from public.properties p where p.id=property_id and p.status='active' and p.is_published)
 or private.can_manage_property(property_id) or private.has_admin_aal2());
create policy "nearby places manage" on public.property_nearby_places for all to authenticated using (private.can_manage_property_settings(property_id) and private.is_verified_user()) with check (private.can_manage_property_settings(property_id) and private.is_verified_user());
create policy "authority documents read" on public.property_authority_documents for select to authenticated using (
 exists(select 1 from public.properties p where p.id=property_id and private.is_org_member(p.organization_id,'owner'))
 or (uploaded_by=(select auth.uid()) and private.can_manage_property_settings(property_id))
 or private.has_admin_aal2());
create policy "authority documents insert" on public.property_authority_documents for insert to authenticated with check (
 (exists(select 1 from public.properties p where p.id=property_id and private.is_org_member(p.organization_id,'owner'))
  or (private.can_manage_property_settings(property_id) and document_type in ('host_identity','authority_to_let','business_registration','address_evidence')))
 and private.is_verified_user() and uploaded_by=(select auth.uid()) and status='submitted');


create or replace function private.can_manage_property(target_property uuid)
returns boolean language sql stable security definer set search_path = ''
as $fn$
 select exists(select 1 from public.properties p where p.id=target_property and private.is_org_member(p.organization_id,'owner'))
 or exists(select 1 from public.property_members pm join public.properties p on p.id=pm.property_id join public.organization_memberships om on om.organization_id=p.organization_id and om.user_id=pm.user_id and om.status='active' where pm.property_id=target_property and pm.user_id=(select auth.uid()) and pm.status='active')
 or private.has_admin_aal2();
$fn$;

create or replace function private.can_manage_property_settings(target_property uuid)
returns boolean language sql stable security definer set search_path = ''
as $fn$
 select exists(select 1 from public.properties p where p.id=target_property and private.is_org_member(p.organization_id,'owner'))
 or exists(select 1 from public.property_members pm join public.properties p on p.id=pm.property_id join public.organization_memberships om on om.organization_id=p.organization_id and om.user_id=pm.user_id and om.status='active' where pm.property_id=target_property and pm.user_id=(select auth.uid()) and pm.status='active' and pm.role='manager' and coalesce((pm.permissions->>'listing_manage')::boolean,false))
 or private.has_admin_aal2();
$fn$;

grant usage on schema private to authenticated;

create or replace function private.assign_property_manager_impl(p_property_id uuid,p_email text,p_role text default 'manager',p_permissions jsonb default '{"listing_manage":true,"inventory_manage":true,"reservations_manage":true,"guest_contact":true}'::jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $fn$
declare target_user uuid; org_id uuid; member_id uuid;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
 select organization_id into org_id from public.properties where id=p_property_id;
 if org_id is null then raise exception 'Property not found'; end if;
 if not private.is_org_member(org_id,'owner') then raise exception 'Only the organisation owner can assign property managers'; end if;
 if p_role not in ('manager','staff') then raise exception 'Role must be manager or staff'; end if;
 if p_role='staff' then
   p_permissions:=jsonb_build_object('listing_manage',false,'inventory_manage',false,
     'reservations_manage',coalesce((p_permissions->>'reservations_manage')::boolean,true),
     'guest_contact',coalesce((p_permissions->>'guest_contact')::boolean,true));
 else
   p_permissions:=jsonb_build_object('listing_manage',coalesce((p_permissions->>'listing_manage')::boolean,true),
     'inventory_manage',coalesce((p_permissions->>'inventory_manage')::boolean,true),
     'reservations_manage',coalesce((p_permissions->>'reservations_manage')::boolean,true),
     'guest_contact',coalesce((p_permissions->>'guest_contact')::boolean,true));
 end if;
 select id into target_user from auth.users where lower(email)=lower(trim(p_email));
 if target_user is null then raise exception 'This email does not have an iSleepRight account yet. Ask the person to register first.'; end if;
 if target_user=(select auth.uid()) then raise exception 'You cannot assign your own account as a property manager or staff member'; end if;
 if exists(select 1 from public.organization_memberships where organization_id=org_id and user_id=target_user and role='owner') then
   raise exception 'An organisation owner cannot be downgraded through property assignment';
 end if;
 if not exists(select 1 from public.property_members where property_id=p_property_id and user_id=target_user and status='active')
   and (select count(*) from public.property_members where property_id=p_property_id and status='active')>=3 then
   raise exception 'A property can have no more than three active management staff accounts';
 end if;
 insert into public.organization_memberships(organization_id,user_id,role,status,invited_by)
 values(org_id,target_user,p_role::public.membership_role,'active',(select auth.uid()))
 on conflict(organization_id,user_id) do update set role=excluded.role,status='active',invited_by=excluded.invited_by,updated_at=now();
 insert into public.property_members(property_id,user_id,role,permissions,status,assigned_by)
 values(p_property_id,target_user,p_role,coalesce(p_permissions,'{}'::jsonb),'active',(select auth.uid()))
 on conflict(property_id,user_id) do update set role=excluded.role,permissions=excluded.permissions,status='active',assigned_by=excluded.assigned_by,updated_at=now()
 returning id into member_id;
 insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
 values((select auth.uid()),'property_member_assigned','property_member',member_id::text,jsonb_build_object('property_id',p_property_id,'user_id',target_user,'role',p_role));
 return member_id;
end;
$fn$;
revoke all on function private.assign_property_manager_impl(uuid,text,text,jsonb) from public,anon;
grant execute on function private.assign_property_manager_impl(uuid,text,text,jsonb) to authenticated;

create or replace function public.assign_property_manager(p_property_id uuid,p_email text,p_role text default 'manager',p_permissions jsonb default '{"listing_manage":true,"inventory_manage":true,"reservations_manage":true,"guest_contact":true}'::jsonb)
returns uuid language sql security invoker set search_path = ''
as $fn$
 select private.assign_property_manager_impl(p_property_id,p_email,p_role,p_permissions);
$fn$;
revoke all on function public.assign_property_manager(uuid,text,text,jsonb) from public,anon;
grant execute on function public.assign_property_manager(uuid,text,text,jsonb) to authenticated;

create or replace function private.revoke_property_member_impl(p_member_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $fn$
declare member_row public.property_members%rowtype; org_id uuid;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
 select * into member_row from public.property_members where id=p_member_id for update;
 if not found then raise exception 'Property assignment not found'; end if;
 select organization_id into org_id from public.properties where id=member_row.property_id;
 if not private.is_org_member(org_id,'owner') then raise exception 'Only the organisation owner can revoke property access'; end if;
 update public.property_members set status='removed',updated_at=now() where id=p_member_id;
 insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
 values((select auth.uid()),'property_member_access_revoked','property_member',p_member_id::text,
   jsonb_build_object('property_id',member_row.property_id,'user_id',member_row.user_id,'role',member_row.role));
 return true;
end;
$fn$;
revoke all on function private.revoke_property_member_impl(uuid) from public,anon;
grant execute on function private.revoke_property_member_impl(uuid) to authenticated;

create or replace function public.revoke_property_member(p_member_id uuid)
returns boolean language sql security invoker set search_path = ''
as $fn$
 select private.revoke_property_member_impl(p_member_id);
$fn$;
revoke all on function public.revoke_property_member(uuid) from public,anon;
grant execute on function public.revoke_property_member(uuid) to authenticated;

create or replace function private.can_manage_property_inventory(target_property uuid)
returns boolean language plpgsql stable security definer set search_path = ''
as $fn$
declare target_org uuid;
begin
  if target_property is null or (select auth.uid()) is null then return false; end if;
  select organization_id into target_org from public.properties where id=target_property;
  if target_org is null then return false; end if;
  return private.is_org_member(target_org,'owner')
    or exists(
      select 1 from public.property_members pm
      join public.organization_memberships om on om.organization_id=target_org and om.user_id=pm.user_id and om.status='active'
      where pm.property_id=target_property and pm.user_id=(select auth.uid()) and pm.status='active'
        and pm.role='manager' and coalesce((pm.permissions->>'inventory_manage')::boolean,false)
    )
    or private.has_admin_aal2();
end;
$fn$;

drop policy if exists rate_plans_insert_for_partner on public.rate_plans;
create policy rate_plans_insert_for_partner on public.rate_plans for insert to authenticated with check (
  private.can_manage_property_inventory(property_id) and private.is_verified_user()
  and exists(select 1 from public.properties p where p.id=rate_plans.property_id and p.status in ('draft','rejected'))
);
drop policy if exists rate_plans_update_for_partner on public.rate_plans;
create policy rate_plans_update_for_partner on public.rate_plans for update to authenticated using (
  private.can_manage_property_inventory(property_id) and private.is_verified_user()
  and exists(select 1 from public.properties p where p.id=rate_plans.property_id and p.status in ('draft','rejected'))
) with check (
  private.can_manage_property_inventory(property_id) and private.is_verified_user()
  and exists(select 1 from public.properties p where p.id=rate_plans.property_id and p.status in ('draft','rejected'))
);
drop policy if exists inventory_read_for_partner on public.inventory_days;
create policy inventory_read_for_partner on public.inventory_days for select to authenticated using (
  exists(select 1 from public.room_types rt where rt.id=inventory_days.room_type_id and private.can_manage_property(rt.property_id))
  or private.has_admin_aal2()
);
drop policy if exists inventory_manage_for_partner on public.inventory_days;
create policy inventory_manage_for_partner on public.inventory_days for all to authenticated using (
  private.is_verified_user() and (exists(select 1 from public.room_types rt where rt.id=inventory_days.room_type_id and private.can_manage_property_inventory(rt.property_id)) or private.has_admin_aal2())
) with check (
  private.is_verified_user() and (exists(select 1 from public.room_types rt where rt.id=inventory_days.room_type_id and private.can_manage_property_inventory(rt.property_id)) or private.has_admin_aal2())
);
drop policy if exists nightly_rates_insert_for_partner on public.nightly_rates;
create policy nightly_rates_insert_for_partner on public.nightly_rates for insert to authenticated with check (
  exists(select 1 from public.rate_plans rp where rp.id=nightly_rates.rate_plan_id and private.can_manage_property_inventory(rp.property_id) and private.is_verified_user())
);
drop policy if exists nightly_rates_update_for_partner on public.nightly_rates;
create policy nightly_rates_update_for_partner on public.nightly_rates for update to authenticated using (
  exists(select 1 from public.rate_plans rp where rp.id=nightly_rates.rate_plan_id and private.can_manage_property_inventory(rp.property_id) and private.is_verified_user())
) with check (
  exists(select 1 from public.rate_plans rp where rp.id=nightly_rates.rate_plan_id and private.can_manage_property_inventory(rp.property_id) and private.is_verified_user())
);

create or replace function public.upsert_property_calendar(
  p_rate_plan_id uuid,p_start_date date,p_end_date date,p_quantity_total integer,p_nightly_amount numeric
)
returns integer language plpgsql set search_path = ''
as $function$
declare
  v_property_id uuid;
  v_room_type_id uuid;
  v_days integer;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if not private.is_verified_user() then raise exception 'Verified email is required'; end if;
  if p_start_date is null or p_end_date is null or p_start_date<current_date
    or p_end_date<p_start_date or p_end_date-p_start_date+1>180 then
    raise exception 'Invalid availability date range';
  end if;
  if p_quantity_total is null or p_quantity_total<0 or p_quantity_total>1000
    or p_nightly_amount is null or p_nightly_amount<=0 or p_nightly_amount>9999999999.99 then
    raise exception 'Invalid inventory quantity or nightly rate';
  end if;
  select rp.property_id,rp.room_type_id into v_property_id,v_room_type_id
  from public.rate_plans rp
  join public.properties p on p.id=rp.property_id
  where rp.id=p_rate_plan_id and rp.is_active and p.status in ('draft','rejected','active')
    and exists(select 1 from public.room_types rt where rt.id=rp.room_type_id and rt.is_active);
  if not found then raise exception 'Rate plan is not available for editing'; end if;
  if not private.can_manage_property_inventory(v_property_id) then
    raise exception 'Inventory manager access is required';
  end if;
  v_days:=p_end_date-p_start_date+1;
  insert into public.inventory_days(room_type_id,stay_date,quantity_total,closed_to_arrival,closed_to_departure,min_nights)
  select v_room_type_id,d::date,p_quantity_total,false,false,1
  from pg_catalog.generate_series(p_start_date::timestamp,p_end_date::timestamp,interval '1 day') as dates(d)
  on conflict(room_type_id,stay_date) do update set quantity_total=excluded.quantity_total,
    closed_to_arrival=false,closed_to_departure=false,min_nights=1,max_nights=null;
  insert into public.nightly_rates(rate_plan_id,stay_date,amount)
  select p_rate_plan_id,d::date,p_nightly_amount
  from pg_catalog.generate_series(p_start_date::timestamp,p_end_date::timestamp,interval '1 day') as dates(d)
  on conflict(rate_plan_id,stay_date) do update set amount=excluded.amount;
  return v_days;
end;
$function$;

create or replace function private.property_listing_checklist(target_property uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $fn$
declare
  p public.properties%rowtype;
  items jsonb;
  missing jsonb;
  room_count integer;
  unit_count integer;
  bed_count integer;
begin
  select * into p from public.properties where id=target_property;
  if not found then raise exception 'Property not found'; end if;
  select count(*) into room_count from public.room_types where property_id=target_property and is_active;
  select count(*) into unit_count from public.room_units where property_id=target_property and operational_status='active';
  select count(*) into bed_count from public.beds where property_id=target_property and is_sellable;
  items := jsonb_build_array(
    jsonb_build_object('key','host_consent','label','Host terms and privacy notice accepted','complete',p.host_terms_accepted_at is not null and p.host_privacy_accepted_at is not null),
    jsonb_build_object('key','property_identity','label','Property identity and full address completed','complete',p.name is not null and length(trim(p.name))>0 and p.property_type is not null and p.city is not null and p.address_line_1 is not null and p.latitude is not null and p.longitude is not null),
    jsonb_build_object('key','host_evidence','label','Host identity and ownership / authority evidence submitted','complete',
      exists(select 1 from public.property_authority_documents d where d.property_id=target_property and d.document_type='host_identity' and d.status in ('submitted','under_review','verified'))
      and exists(select 1 from public.property_authority_documents d where d.property_id=target_property and d.document_type in ('ownership','authority_to_let') and d.status in ('submitted','under_review','verified'))),
    jsonb_build_object('key','room_inventory','label','Every active room type has physical units and every unit has at least one sellable bed','complete',room_count>0 and unit_count>0 and bed_count>0
      and not exists(select 1 from public.room_types rt where rt.property_id=target_property and rt.is_active and not exists(select 1 from public.room_units u where u.room_type_id=rt.id and u.operational_status='active'))
      and not exists(select 1 from public.room_units u where u.property_id=target_property and u.operational_status='active' and not exists(select 1 from public.beds b where b.room_unit_id=u.id and b.is_sellable))),
    jsonb_build_object('key','room_details','label','Room measurements, bathroom details and room amenities completed','complete',
      not exists(select 1 from public.room_types rt where rt.property_id=target_property and rt.is_active and (rt.room_area_m2 is null or rt.bathroom_type is null))
      and not exists(select 1 from public.room_types rt where rt.property_id=target_property and rt.is_active and not exists(select 1 from public.room_amenities ra where ra.room_type_id=rt.id))),
    jsonb_build_object('key','safety','label','Safety equipment and emergency information declared','complete',p.safety_information_confirmed and exists(select 1 from public.property_safety_declarations s where s.property_id=target_property)),
    jsonb_build_object('key','facilities','label','Property facilities entered or confirmed none','complete',p.facilities_confirmed_none or exists(select 1 from public.property_facilities f where f.property_id=target_property)),
    jsonb_build_object('key','photos','label','Property cover photo and labelled room photo uploaded','complete',
      exists(select 1 from public.property_media m where m.property_id=target_property and m.category='property' and m.is_cover and m.alt_text<>'' and m.moderation_status<>'rejected')
      and not exists(select 1 from public.room_types rt where rt.property_id=target_property and rt.is_active and not exists(select 1 from public.property_media m where m.property_id=target_property and m.category='room' and m.room_type_id=rt.id and m.alt_text<>'' and m.moderation_status<>'rejected'))),
    jsonb_build_object('key','nearby','label','Nearby places added or confirmed none','complete',p.nearby_places_confirmed_none or exists(select 1 from public.property_nearby_places n where n.property_id=target_property))
  );
  select coalesce(jsonb_agg(x),'[]'::jsonb) into missing from jsonb_array_elements(items) x where (x->>'complete')::boolean is false;
  return jsonb_build_object('items',items,'missing',missing,'complete',jsonb_array_length(missing)=0);
end;
$fn$;

create or replace function private.get_partner_properties_impl()
returns setof public.properties
language sql stable security definer set search_path = ''
as $fn$
 select p.* from public.properties p
 where (select auth.uid()) is not null and (
   exists(select 1 from public.organization_memberships om where om.organization_id=p.organization_id and om.user_id=(select auth.uid()) and om.role='owner' and om.status='active')
   or exists(select 1 from public.property_members pm join public.organization_memberships om on om.organization_id=p.organization_id and om.user_id=pm.user_id and om.status='active' where pm.property_id=p.id and pm.user_id=(select auth.uid()) and pm.status='active' and pm.role='manager')
 )
 order by p.created_at desc;
$fn$;
revoke all on function private.get_partner_properties_impl() from public,anon;
grant execute on function private.get_partner_properties_impl() to authenticated;

create or replace function public.get_partner_properties()
returns setof public.properties
language sql stable security invoker set search_path = ''
as $fn$
 select * from private.get_partner_properties_impl();
$fn$;
revoke all on function public.get_partner_properties() from public,anon;
grant execute on function public.get_partner_properties() to authenticated;

create or replace function private.get_staff_properties_impl()
returns table(
  id uuid,organization_id uuid,name text,slug text,description text,property_type text,
  website text,country_code text,province text,city text,status public.property_status,
  is_published boolean,created_at timestamptz
)
language sql stable security definer set search_path = ''
as $fn$
 select p.id,p.organization_id,p.name,p.slug,p.description,p.property_type,p.website,p.country_code,
   p.province,p.city,p.status,p.is_published,p.created_at
 from public.properties p
 where (select auth.uid()) is not null and exists(
   select 1 from public.property_members pm
   join public.organization_memberships om on om.organization_id=p.organization_id and om.user_id=pm.user_id and om.status='active'
   where pm.property_id=p.id and pm.user_id=(select auth.uid()) and pm.status='active' and pm.role='staff'
 );
$fn$;
revoke all on function private.get_staff_properties_impl() from public,anon;
grant execute on function private.get_staff_properties_impl() to authenticated;

create or replace function public.get_staff_properties()
returns table(
  id uuid,organization_id uuid,name text,slug text,description text,property_type text,
  website text,country_code text,province text,city text,status public.property_status,
  is_published boolean,created_at timestamptz
)
language sql stable security invoker set search_path = ''
as $fn$
 select * from private.get_staff_properties_impl();
$fn$;
revoke all on function public.get_staff_properties() from public,anon;
grant execute on function public.get_staff_properties() to authenticated;

create or replace function private.get_admin_property_review_queue_impl()
returns setof public.properties
language sql stable security definer set search_path = ''
as $fn$
 select p.* from public.properties p
 where (select auth.uid()) is not null and private.has_admin_aal2() and p.status='pending_review'
 order by p.created_at asc;
$fn$;
revoke all on function private.get_admin_property_review_queue_impl() from public,anon;
grant execute on function private.get_admin_property_review_queue_impl() to authenticated;

create or replace function public.get_admin_property_review_queue()
returns setof public.properties
language sql stable security invoker set search_path = ''
as $fn$
 select * from private.get_admin_property_review_queue_impl();
$fn$;
revoke all on function public.get_admin_property_review_queue() from public,anon;
grant execute on function public.get_admin_property_review_queue() to authenticated;

revoke all on function private.property_listing_checklist(uuid) from public,anon;
grant execute on function private.property_listing_checklist(uuid) to authenticated;

create or replace function public.get_property_completion_checklist(p_property_id uuid)
returns jsonb language plpgsql stable security invoker set search_path = ''
as $fn$
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if not (private.can_manage_property(p_property_id) or private.has_admin_aal2()) then raise exception 'Property access required'; end if;
  return private.property_listing_checklist(p_property_id);
end;
$fn$;
revoke all on function public.get_property_completion_checklist(uuid) from public,anon;
grant execute on function public.get_property_completion_checklist(uuid) to authenticated;

create or replace function public.submit_property_for_review(p_property_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $fn$
declare
  property_row public.properties%rowtype;
  checklist jsonb;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  select * into property_row from public.properties where id=p_property_id for update;
  if not found then raise exception 'Property not found'; end if;
  if not private.is_verified_user() then raise exception 'A verified email address is required'; end if;
  if not private.can_manage_property_settings(p_property_id) then raise exception 'Property owner or manager access required'; end if;
  if property_row.status not in ('draft','rejected') then raise exception 'Property is not eligible for submission'; end if;
  checklist := private.property_listing_checklist(p_property_id);
  if (checklist->>'complete')::boolean is not true then
    raise exception 'Complete all required listing sections before submission. Missing: %', checklist->'missing';
  end if;
  if not exists (
    select 1 from public.room_types rt
    join public.rate_plans rp on rp.room_type_id=rt.id and rp.property_id=rt.property_id
    join public.nightly_rates nr on nr.rate_plan_id=rp.id
    join public.inventory_days inv on inv.room_type_id=rt.id and inv.stay_date=nr.stay_date
    where rt.property_id=p_property_id and rt.is_active and rp.is_active
      and nr.stay_date>=current_date and inv.quantity_total>inv.quantity_reserved
  ) then raise exception 'Add an active room type, rate plan, nightly rate and available inventory before submission'; end if;
  update public.properties set status='pending_review',is_published=false,reviewed_at=null,reviewed_by=null,verification_note=null where id=p_property_id;
  insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
  values((select auth.uid()),'property_submitted_for_review','property',p_property_id::text,
    jsonb_build_object('organization_id',property_row.organization_id,'checklist',checklist));
  return true;
end;
$fn$;
revoke all on function public.submit_property_for_review(uuid) from public,anon;
grant execute on function public.submit_property_for_review(uuid) to authenticated;

create or replace function public.review_property_listing(p_property_id uuid,p_decision text,p_decision_note text default null)
returns boolean language plpgsql security definer set search_path = ''
as $fn$
declare
  property_row public.properties%rowtype;
  next_status public.property_status;
  checklist jsonb;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if not private.has_admin_aal2() then raise exception 'Administrator MFA (AAL2) is required'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected'; end if;
  select * into property_row from public.properties where id=p_property_id for update;
  if not found then raise exception 'Property not found'; end if;
  if property_row.status<>'pending_review' then raise exception 'Property is not awaiting review'; end if;
  if p_decision='approved' then
    checklist:=private.property_listing_checklist(p_property_id);
    if (checklist->>'complete')::boolean is not true then raise exception 'Listing is incomplete: %',checklist->'missing'; end if;
    if not exists (
      select 1 from public.room_types rt join public.rate_plans rp on rp.room_type_id=rt.id and rp.property_id=rt.property_id
      join public.nightly_rates nr on nr.rate_plan_id=rp.id join public.inventory_days inv on inv.room_type_id=rt.id and inv.stay_date=nr.stay_date
      where rt.property_id=p_property_id and rt.is_active and rp.is_active and nr.stay_date>=current_date and inv.quantity_total>inv.quantity_reserved
    ) then raise exception 'A bookable room, rate and available inventory are required for approval'; end if;
  end if;
  next_status:=case when p_decision='approved' then 'active'::public.property_status else 'rejected'::public.property_status end;
  update public.properties set status=next_status,is_published=(p_decision='approved'),reviewed_at=now(),reviewed_by=(select auth.uid()),
    verification_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000) where id=p_property_id;
  if p_decision='approved' then
    update public.property_media set moderation_status='approved',moderation_note=null where property_id=p_property_id and moderation_status='pending';
    update public.property_authority_documents set status='verified',reviewer_id=(select auth.uid()),reviewed_at=now(),review_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000) where property_id=p_property_id and status in ('submitted','under_review');
  else
    update public.property_media set moderation_status='rejected',moderation_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000)
      where property_id=p_property_id and moderation_status='pending';
    update public.property_authority_documents set status='rejected',reviewer_id=(select auth.uid()),reviewed_at=now(),review_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000)
      where property_id=p_property_id and status in ('submitted','under_review');
  end if;
  insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
  values((select auth.uid()),case when p_decision='approved' then 'property_listing_approved' else 'property_listing_rejected' end,
    'property',p_property_id::text,jsonb_build_object('decision_note',left(coalesce(p_decision_note,''),2000),'checklist',coalesce(checklist,'{}'::jsonb)));
  return true;
end;
$fn$;
revoke all on function public.review_property_listing(uuid,text,text) from public,anon;
grant execute on function public.review_property_listing(uuid,text,text) to authenticated;

-- Do not surface temporarily closed or not-yet-open properties in live availability search.
create or replace function public.search_available_properties(
  p_check_in date,
  p_check_out date,
  p_adults smallint,
  p_children smallint default 0,
  p_city text default null
)
returns table(
  property_id uuid,
  property_name text,
  slug text,
  property_type text,
  city text,
  province text,
  description text,
  room_type_id uuid,
  room_type_name text,
  rate_plan_id uuid,
  rate_plan_name text,
  currency character,
  total_amount numeric,
  available_rooms integer
)
language plpgsql stable security definer set search_path = ''
as $function$
declare
  v_nights integer;
begin
  if p_check_in is null or p_check_out is null or p_check_in < current_date or p_check_out <= p_check_in then
    raise exception 'Invalid stay dates';
  end if;
  if p_adults is null or p_adults < 1 or p_children is null or p_children < 0 then
    raise exception 'Invalid guest count';
  end if;
  v_nights := p_check_out - p_check_in;
  if v_nights > 180 or p_adults > 20 or p_children > 20 then
    raise exception 'Stay length or guest count exceeds the search limits';
  end if;
  if length(coalesce(p_city,'')) > 120 then raise exception 'Destination query is too long'; end if;

  return query
  with stay_dates as (
    select d::date as stay_date
    from generate_series(p_check_in::timestamp,(p_check_out-1)::timestamp,interval '1 day') as dates(d)
  ),
  matching_nights as (
    select p.id as property_id,p.name as property_name,p.slug,p.property_type,p.city,p.province,p.description,
      rt.id as room_type_id,rt.name as room_type_name,rp.id as rate_plan_id,rp.name as rate_plan_name,
      rp.currency,nr.stay_date,nr.amount,inv.quantity_total-inv.quantity_reserved as available_rooms,
      inv.closed_to_arrival,inv.min_nights,inv.max_nights
    from public.properties p
    join public.room_types rt on rt.property_id=p.id and rt.is_active
    join public.rate_plans rp on rp.property_id=p.id and rp.room_type_id=rt.id and rp.is_active
    join stay_dates sd on true
    join public.nightly_rates nr on nr.rate_plan_id=rp.id and nr.stay_date=sd.stay_date
    join public.inventory_days inv on inv.room_type_id=rt.id and inv.stay_date=sd.stay_date
    where p.status='active' and p.is_published and p.operating_status='operating'
      and rt.max_adults>=p_adults and rt.max_children>=p_children
      and (nullif(trim(coalesce(p_city,'')),'') is null or p.city ilike '%'||trim(p_city)||'%' or coalesce(p.province,'') ilike '%'||trim(p_city)||'%' or p.name ilike '%'||trim(p_city)||'%')
      and not exists(select 1 from public.inventory_days departure_day where departure_day.room_type_id=rt.id and departure_day.stay_date=p_check_out and departure_day.closed_to_departure)
  )
  select mn.property_id,mn.property_name,mn.slug,mn.property_type,mn.city,mn.province,mn.description,
    mn.room_type_id,mn.room_type_name,mn.rate_plan_id,mn.rate_plan_name,mn.currency,
    sum(mn.amount)::numeric,min(mn.available_rooms)::integer
  from matching_nights mn
  group by mn.property_id,mn.property_name,mn.slug,mn.property_type,mn.city,mn.province,mn.description,
    mn.room_type_id,mn.room_type_name,mn.rate_plan_id,mn.rate_plan_name,mn.currency
  having count(distinct mn.stay_date)=v_nights
    and min(mn.available_rooms)>0
    and not bool_or(mn.closed_to_arrival and mn.stay_date=p_check_in)
    and max(case when mn.stay_date=p_check_in then mn.min_nights end)<=v_nights
    and (max(case when mn.stay_date=p_check_in then mn.max_nights end) is null
      or max(case when mn.stay_date=p_check_in then mn.max_nights end)>=v_nights)
  order by total_amount asc,mn.property_name asc
  limit 100;
end;
$function$;

create or replace function private.get_public_room_type_details_impl(p_room_type_id uuid)
returns table(
  room_type_id uuid,name text,room_kind text,room_area_m2 numeric,bathroom_type text,
  pricing_unit text,max_adults smallint,max_children smallint,bed_configuration text,
  gender_policy text,accessibility_notes text,bed_layouts jsonb
)
language plpgsql stable security definer set search_path = ''
as $fn$
declare v_user_id uuid;
begin
  v_user_id:=(select auth.uid());
  if p_room_type_id is null then raise exception 'Room type is required'; end if;
  return query
  select rt.id,rt.name,rt.room_kind,rt.room_area_m2,rt.bathroom_type,rt.pricing_unit,
    rt.max_adults,rt.max_children,rt.bed_configuration,rt.gender_policy,rt.accessibility_notes,
    coalesce((
      select jsonb_agg(distinct layouts.layout order by layouts.layout::text)
      from (
        select jsonb_agg(jsonb_build_object(
          'bed_type',b.bed_type,'bunk_level',b.bunk_level,
          'length_cm',b.length_cm,'width_cm',b.width_cm
        ) order by b.label) as layout
        from public.room_units ru
        join public.beds b on b.room_unit_id=ru.id
        where ru.room_type_id=rt.id and ru.operational_status='active' and b.is_sellable
        group by ru.id
      ) layouts
    ),'[]'::jsonb)
  from public.room_types rt
  join public.properties p on p.id=rt.property_id
  where rt.id=p_room_type_id and rt.is_active and p.status='active' and p.is_published
    and (v_user_id is null or p.is_published);
end;
$fn$;
revoke all on function private.get_public_room_type_details_impl(uuid) from public;
grant execute on function private.get_public_room_type_details_impl(uuid) to anon,authenticated;

create or replace function public.get_public_room_type_details(p_room_type_id uuid)
returns table(
  room_type_id uuid,name text,room_kind text,room_area_m2 numeric,bathroom_type text,
  pricing_unit text,max_adults smallint,max_children smallint,bed_configuration text,
  gender_policy text,accessibility_notes text,bed_layouts jsonb
)
language sql stable security invoker set search_path = ''
as $fn$
 select * from private.get_public_room_type_details_impl(p_room_type_id);
$fn$;
revoke all on function public.get_public_room_type_details(uuid) from public;
grant execute on function public.get_public_room_type_details(uuid) to anon,authenticated;

-- Audit listing edits without copying sensitive values or storage paths into the audit log.
create or replace function private.audit_property_listing_change()
returns trigger language plpgsql security definer set search_path = ''
as $fn$
declare
  old_data jsonb;
  new_data jsonb;
  row_data jsonb;
  property_key uuid;
  target_key text;
  changed text[];
begin
  if tg_op='DELETE' then
    old_data:=to_jsonb(old);
    row_data:=old_data;
    changed:=array(select jsonb_object_keys(old_data));
  elsif tg_op='INSERT' then
    new_data:=to_jsonb(new);
    row_data:=new_data;
    changed:=array(select jsonb_object_keys(new_data));
  else
    old_data:=to_jsonb(old);
    new_data:=to_jsonb(new);
    row_data:=new_data;
    select coalesce(array_agg(n.key order by n.key),'{}'::text[]) into changed
    from jsonb_each(new_data) n
    where n.value is distinct from old_data->n.key;
  end if;

  target_key:=coalesce(row_data->>'id',row_data->>'room_type_id',row_data->>'room_unit_id');
  property_key:=nullif(row_data->>'property_id','')::uuid;
  if property_key is null and tg_table_name='properties' then
    property_key:=nullif(row_data->>'id','')::uuid;
  elsif property_key is null and nullif(row_data->>'room_type_id','') is not null then
    select rt.property_id into property_key from public.room_types rt where rt.id=(row_data->>'room_type_id')::uuid;
  elsif property_key is null and nullif(row_data->>'room_unit_id','') is not null then
    select ru.property_id into property_key from public.room_units ru where ru.id=(row_data->>'room_unit_id')::uuid;
  end if;
  insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
  values((select auth.uid()),'property_listing_record_'||lower(tg_op),tg_table_name,target_key,
    jsonb_build_object('property_id',property_key,'changed_fields',changed,'operation',lower(tg_op)));
  if tg_op='DELETE' then return old; end if;
  return new;
end;
$fn$;

drop trigger if exists properties_listing_audit on public.properties;
create trigger properties_listing_audit after insert or update or delete on public.properties for each row execute function private.audit_property_listing_change();

drop trigger if exists room_types_listing_audit on public.room_types;
create trigger room_types_listing_audit after insert or update or delete on public.room_types for each row execute function private.audit_property_listing_change();

drop trigger if exists property_buildings_listing_audit on public.property_buildings;
create trigger property_buildings_listing_audit after insert or update or delete on public.property_buildings for each row execute function private.audit_property_listing_change();

drop trigger if exists room_units_listing_audit on public.room_units;
create trigger room_units_listing_audit after insert or update or delete on public.room_units for each row execute function private.audit_property_listing_change();

drop trigger if exists beds_listing_audit on public.beds;
create trigger beds_listing_audit after insert or update or delete on public.beds for each row execute function private.audit_property_listing_change();

drop trigger if exists property_amenities_listing_audit on public.property_amenities;
create trigger property_amenities_listing_audit after insert or update or delete on public.property_amenities for each row execute function private.audit_property_listing_change();

drop trigger if exists room_amenities_listing_audit on public.room_amenities;
create trigger room_amenities_listing_audit after insert or update or delete on public.room_amenities for each row execute function private.audit_property_listing_change();

drop trigger if exists property_facilities_listing_audit on public.property_facilities;
create trigger property_facilities_listing_audit after insert or update or delete on public.property_facilities for each row execute function private.audit_property_listing_change();

drop trigger if exists property_safety_declarations_listing_audit on public.property_safety_declarations;
create trigger property_safety_declarations_listing_audit after insert or update or delete on public.property_safety_declarations for each row execute function private.audit_property_listing_change();

drop trigger if exists property_media_listing_audit on public.property_media;
create trigger property_media_listing_audit after insert or update or delete on public.property_media for each row execute function private.audit_property_listing_change();

drop trigger if exists property_nearby_places_listing_audit on public.property_nearby_places;
create trigger property_nearby_places_listing_audit after insert or update or delete on public.property_nearby_places for each row execute function private.audit_property_listing_change();

drop trigger if exists property_authority_documents_listing_audit on public.property_authority_documents;
create trigger property_authority_documents_listing_audit after insert or update or delete on public.property_authority_documents for each row execute function private.audit_property_listing_change();

-- Storage objects are governed by RLS; provision both buckets as PRIVATE through the Storage API.
create policy "property evidence upload by assigned owner" on storage.objects for insert to authenticated
with check (bucket_id='property-evidence' and exists (
 select 1 from public.properties p where p.id::text=(storage.foldername(name))[1]
 and (private.is_org_member(p.organization_id,'owner') or private.can_manage_property_settings(p.id)) and private.is_verified_user()));
create policy "property evidence read by assigned owner or reviewer" on storage.objects for select to authenticated
using (bucket_id='property-evidence' and exists (
 select 1 from public.properties p where p.id::text=(storage.foldername(name))[1]
 and (private.is_org_member(p.organization_id,'owner') or private.has_admin_aal2()
   or (private.can_manage_property_settings(p.id) and owner_id=(select auth.uid())::text))));
create policy "property media signed read" on storage.objects for select to anon,authenticated
using (
 (bucket_id='property-media' and exists (
  select 1 from public.property_media m join public.properties p on p.id=m.property_id
  where m.storage_path=name and m.moderation_status='approved' and p.status='active' and p.is_published))
 or (bucket_id='property-media' and exists (
  select 1 from public.properties p where p.id::text=(storage.foldername(name))[1]
  and (private.can_manage_property(p.id) or private.has_admin_aal2())))
);
create policy "property media upload by assigned owner" on storage.objects for insert to authenticated
with check (bucket_id='property-media' and exists (
 select 1 from public.properties p where p.id::text=(storage.foldername(name))[1]
 and private.can_manage_property_settings(p.id) and private.is_verified_user()));
create policy "property media update by assigned owner" on storage.objects for update to authenticated
using (bucket_id='property-media' and exists (
 select 1 from public.properties p where p.id::text=(storage.foldername(name))[1]
 and private.can_manage_property_settings(p.id) and private.is_verified_user()))
with check (bucket_id='property-media' and exists (
 select 1 from public.properties p where p.id::text=(storage.foldername(name))[1]
 and private.can_manage_property_settings(p.id) and private.is_verified_user()));
create policy "property media delete by assigned owner" on storage.objects for delete to authenticated
using (bucket_id='property-media' and exists (
 select 1 from public.properties p where p.id::text=(storage.foldername(name))[1]
 and private.can_manage_property_settings(p.id) and private.is_verified_user()));

comment on table public.property_authority_documents is 'Private evidence metadata only; files belong in the private property-evidence bucket. Never expose storage paths to guests.';
comment on table public.property_media is 'Guest-facing listing media metadata. Public display requires property publication and media moderation approval.';
comment on table public.property_safety_declarations is 'Host-declared safety information, not a certification or inspection result.';

-- CI validates this migration with the minimal local Supabase stack.

-- Final migration validation after privilege and audit-trigger ordering fixes.

-- Database tests use one active CI run per branch to avoid Docker resource contention.

-- Regression coverage verifies the search RPC with its declared argument types.

-- Regression tests exercise the public location RPC rather than a default-definer view.

-- Team assignment limit regression coverage caps active managers and staff at three per property.
