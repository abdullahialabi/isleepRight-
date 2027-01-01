-- UMO Phase 1: host property onboarding and listing builder.
-- Extends the existing marketplace schema; does not replace identity, reservations or payments.

alter table public.properties
  add column if not exists suburb text,
  add column if not exists other_property_type text,
  add column if not exists legal_business_name text,
  add column if not exists check_in_time time,
  add column if not exists check_out_time time,
  add column if not exists operating_status text not null default 'operating'
    check (operating_status in ('operating','temporarily_closed','seasonal','coming_soon')),
  add column if not exists accessibility_notes text,
  add column if not exists guest_rules text,
  add column if not exists cancellation_policy text,
  add column if not exists previewed_at timestamptz,
  add column if not exists host_accuracy_confirmed_at timestamptz,
  add column if not exists amenities_none_confirmed boolean not null default false,
  add column if not exists facilities_none_confirmed boolean not null default false,
  add column if not exists safety_none_confirmed boolean not null default false,
  add column if not exists nearby_none_confirmed boolean not null default false,
  add column if not exists short_summary text,
  add column if not exists target_guest_types text[] not null default '{}',
  add column if not exists languages_spoken text[] not null default '{}',
  add column if not exists landmark text,
  add column if not exists hide_exact_address_until_booking boolean not null default false,
  add column if not exists reception_hours text,
  add column if not exists quiet_hours text,
  add column if not exists minimum_guest_age smallint check (minimum_guest_age is null or minimum_guest_age between 0 and 100),
  add column if not exists smoking_policy text,
  add column if not exists pets_policy text,
  add column if not exists children_policy text,
  add column if not exists parking_policy text,
  add column if not exists payment_methods text[] not null default '{}',
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_phone text,
  add column if not exists onsite_contact_name text,
  add column if not exists onsite_contact_phone text,
  add column if not exists guest_support_email text,
  add column if not exists guest_support_phone text,
  add column if not exists host_emergency_instructions text;

alter table public.room_types
  add column if not exists room_kind text not null default 'private'
    check (room_kind in ('private','dormitory')),
  add column if not exists pricing_unit text not null default 'room'
    check (pricing_unit in ('room','bed')),
  add column if not exists room_area numeric(10,2),
  add column if not exists area_unit text not null default 'sqm'
    check (area_unit in ('sqm','sqft')),
  add column if not exists bathroom_type text
    check (bathroom_type is null or bathroom_type in ('ensuite','private_external','shared','not_applicable')),
  add column if not exists bathroom_count smallint
    check (bathroom_count is null or bathroom_count between 0 and 20),
  add column if not exists accessibility_notes text,
  add column if not exists inventory_unit text not null default 'room'
    check (inventory_unit in ('room','bed')),
  add column if not exists room_length numeric(10,2) check (room_length is null or room_length>0),
  add column if not exists room_width numeric(10,2) check (room_width is null or room_width>0),
  add column if not exists dimension_unit text not null default 'm' check (dimension_unit in ('m','ft')),
  add column if not exists gender_policy text not null default 'not_applicable'
    check (gender_policy in ('mixed','female_only','male_only','not_applicable')),
  add column if not exists locker_security_notes text,
  add column if not exists capacity_override_note text,
  add column if not exists capacity_override_status text not null default 'not_required'
    check (capacity_override_status in ('not_required','pending','approved','rejected'));

do $constraint$
begin
  if not exists (select 1 from pg_constraint where conname='room_types_pricing_unit_matches_kind') then
    alter table public.room_types add constraint room_types_pricing_unit_matches_kind
      check ((room_kind='private' and pricing_unit='room') or (room_kind='dormitory' and pricing_unit='bed'));
  end if;
end;
$constraint$;

create unique index if not exists room_types_id_property_unique on public.room_types(id,property_id);

do $constraint$
begin
  if not exists (select 1 from pg_constraint where conname='room_types_dorm_bed_capacity') then
    alter table public.room_types add constraint room_types_dorm_bed_capacity
      check (room_kind<>'dormitory' or (max_adults=1 and max_children=0));
  end if;
end;
$constraint$;

do $constraint$
begin
  if not exists (select 1 from pg_constraint where conname='room_types_gender_policy_matches_kind') then
    alter table public.room_types add constraint room_types_gender_policy_matches_kind
      check ((room_kind='private' and gender_policy='not_applicable')
        or (room_kind='dormitory' and gender_policy in ('mixed','female_only','male_only')));
  end if;
end;
$constraint$;

create table if not exists public.host_terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete restrict,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default now(),
  unique(property_id,user_id,terms_version,privacy_version)
);

create table if not exists public.property_buildings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  description text,
  floors smallint check (floors is null or floors between 1 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, property_id)
);
create index if not exists property_buildings_property_idx on public.property_buildings(property_id);

create table if not exists public.room_units (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  building_id uuid references public.property_buildings(id) on delete set null,
  unit_label text not null,
  floor_label text,
  unit_status text not null default 'active'
    check (unit_status in ('active','maintenance','out_of_service')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_type_id, unit_label),
  foreign key (building_id, property_id) references public.property_buildings(id, property_id) on delete set null (building_id),
  foreign key (room_type_id, property_id) references public.room_types(id, property_id) on delete cascade
);
create index if not exists room_units_property_idx on public.room_units(property_id, room_type_id);

create table if not exists public.room_beds (
  id uuid primary key default gen_random_uuid(),
  room_unit_id uuid not null references public.room_units(id) on delete cascade,
  bed_type text not null check (bed_type in ('single','double','queen','king','bunk','sofa_bed','twin','cot','crib','rollaway','other')),
  bunk_position text not null default 'not_bunk'
    check (bunk_position in ('not_bunk','upper','lower')),
  label text,
  bunk_frame_label text,
  bed_length_cm numeric(7,2) check (bed_length_cm is null or bed_length_cm>0),
  bed_width_cm numeric(7,2) check (bed_width_cm is null or bed_width_cm>0),
  dimensions_approximate boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((bed_type = 'bunk' and bunk_position in ('upper','lower') and nullif(trim(bunk_frame_label),'') is not null) or
         (bed_type <> 'bunk' and bunk_position = 'not_bunk'))
);
create index if not exists room_beds_unit_idx on public.room_beds(room_unit_id);
create unique index if not exists room_beds_bunk_frame_position_unique
  on public.room_beds(room_unit_id,bunk_frame_label,bunk_position) where bed_type='bunk';

create table if not exists public.amenity_catalog (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  category text not null,
  applies_to text not null check (applies_to in ('property','room','both')),
  is_active boolean not null default true,
  display_order integer not null default 100
);
insert into public.amenity_catalog(code,name,category,applies_to,display_order) values
 ('wifi','Wi-Fi','Connectivity','both',10),
 ('tv','Television','Entertainment','room',20),
 ('air_conditioning','Air conditioning','Climate','both',30),
 ('heating','Heating','Climate','both',40),
 ('iron','Iron','In-room equipment','room',50),
 ('ironing_board','Ironing board','In-room equipment','room',60),
 ('hair_dryer','Hair dryer','In-room equipment','room',70),
 ('desk','Work desk','In-room equipment','room',80),
 ('wardrobe','Wardrobe','In-room equipment','room',90),
 ('kettle','Kettle','In-room equipment','room',100),
 ('microwave','Microwave','Kitchen','both',110),
 ('refrigerator','Refrigerator','Kitchen','both',120),
 ('kitchen','Kitchen access','Kitchen','both',130),
 ('private_bathroom','Private bathroom','Bathroom','room',140),
 ('shared_bathroom','Shared bathroom','Bathroom','room',150),
 ('shower','Shower','Bathroom','room',160),
 ('bathtub','Bathtub','Bathroom','room',170),
 ('toiletries','Toiletries','Bathroom','room',180),
 ('linen','Bed linen','Bedroom','room',190),
 ('towels','Towels','Bedroom','room',200),
 ('parking','Parking','Transport','property',210),
 ('pool','Swimming pool','Outdoor','property',220),
 ('garden','Garden','Outdoor','property',230),
 ('fireplace','Fireplace','Outdoor','property',240),
 ('restaurant','Restaurant','Food','property',250),
 ('laundry','Laundry','Services','property',260),
 ('wheelchair_access','Wheelchair access','Accessibility','both',270),
 ('bedside_table','Bedside table','Furniture','room',280),
 ('clothes_rail','Clothes rail','Furniture','room',281),
 ('hangers','Hangers','Furniture','room',282),
 ('chair','Chair','Furniture','room',283),
 ('sofa','Sofa','Furniture','room',284),
 ('luggage_rack','Luggage rack','Furniture','room',285),
 ('mirror','Mirror','Furniture','room',286),
 ('drawers','Drawers','Furniture','room',287),
 ('dining_table','Dining table','Furniture','both',288),
 ('safe','In-room safe','Security','room',289),
 ('smart_tv','Smart TV','Electronics','room',290),
 ('streaming_access','Streaming access','Electronics','room',291),
 ('usb_charging','USB / charging points','Electronics','room',292),
 ('telephone','Telephone','Electronics','room',293),
 ('radio','Radio','Electronics','room',294),
 ('ceiling_fan','Ceiling fan','Climate','room',295),
 ('standing_fan','Standing fan','Climate','room',296),
 ('underfloor_heating','Underfloor heating','Climate','room',297),
 ('ventilation','Ventilation','Climate','both',298),
 ('blackout_curtains','Blackout curtains','Climate','room',299),
 ('mattress_protector','Mattress protector','Bedding','room',300),
 ('duvet','Duvet','Bedding','room',301),
 ('blankets','Blankets','Bedding','room',302),
 ('pillows','Pillows','Bedding','room',303),
 ('extra_pillows','Extra pillows','Bedding','room',304),
 ('hypoallergenic_bedding','Hypoallergenic bedding','Bedding','room',305),
 ('coffee_tea_station','Coffee / tea station','Kitchen','both',306),
 ('cups','Cups / mugs','Kitchen','room',307),
 ('mini_fridge','Mini-fridge','Kitchen','room',308),
 ('kitchenette','Kitchenette','Kitchen','room',309),
 ('cooking_facilities','Cooking facilities','Kitchen','both',310),
 ('bottled_water','Bottled water','Kitchen','room',311),
 ('laundry_basket','Laundry basket','Clothing care','room',312),
 ('laundry_service','Laundry service','Clothing care','property',313),
 ('drying_rack','Drying rack','Clothing care','room',314),
 ('washing_machine','Washing machine','Clothing care','property',315),
 ('tumble_dryer','Tumble dryer','Clothing care','property',316),
 ('toilet','Toilet','Bathroom','room',317),
 ('basin','Basin','Bathroom','room',318),
 ('hot_water','Hot water','Bathroom','room',319),
 ('bath_mat','Bath mat','Bathroom','room',320),
 ('soap','Soap','Bathroom','room',321),
 ('shampoo','Shampoo','Bathroom','room',322),
 ('conditioner','Conditioner','Bathroom','room',323),
 ('toilet_paper','Toilet paper','Bathroom','room',324),
 ('paid_wifi','Paid Wi-Fi','Connectivity','both',325),
 ('network_coverage','Mobile network coverage','Connectivity','both',326),
 ('workspace','Workspace','Connectivity','both',327),
 ('ethernet','Ethernet connection','Connectivity','room',328),
 ('step_free_access','Step-free access','Accessibility','both',329),
 ('lift','Lift / elevator','Accessibility','property',330),
 ('wide_doorway','Wide doorway','Accessibility','room',331),
 ('grab_rails','Grab rails','Accessibility','room',332),
 ('roll_in_shower','Roll-in shower','Accessibility','room',333),
 ('accessible_toilet','Accessible toilet','Accessibility','both',334),
 ('visual_alerts','Visual alerts','Accessibility','both',335),
 ('audible_alerts','Audible alerts','Accessibility','both',336),
 ('accessible_parking','Accessible parking','Accessibility','property',337),
 ('balcony','Balcony','Other','room',338),
 ('patio','Patio','Other','property',339),
 ('view_type','View type','Other','room',340),
 ('soundproofing','Soundproofing','Other','room',341),
 ('room_service','Room service','Other','property',342),
 ('daily_housekeeping','Daily housekeeping','Other','property',343),
 ('non_smoking_room','Non-smoking room','Other','room',344)
on conflict (code) do update set name=excluded.name, category=excluded.category,
  applies_to=excluded.applies_to, display_order=excluded.display_order, is_active=true;

create table if not exists public.property_amenities (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  amenity_id uuid not null references public.amenity_catalog(id) on delete restrict,
  availability_status text not null
    check (availability_status in ('available','unavailable','on_request','not_confirmed')),
  notes text,
  quantity integer check (quantity is null or quantity>=0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(property_id, amenity_id)
);
create table if not exists public.room_amenities (
  id uuid primary key default gen_random_uuid(),
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  amenity_id uuid not null references public.amenity_catalog(id) on delete restrict,
  availability_status text not null
    check (availability_status in ('available','unavailable','on_request','not_confirmed')),
  notes text,
  quantity integer check (quantity is null or quantity>=0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(room_type_id, amenity_id)
);

create table if not exists public.property_facilities (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  facility_type text not null,
  name text not null,
  description text,
  rules text,
  availability_status text not null default 'available'
    check (availability_status in ('available','unavailable','on_request','not_confirmed')),
  opening_hours text,
  dimensions text,
  facility_details jsonb not null default '{}'::jsonb,
  location_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists property_facilities_property_idx on public.property_facilities(property_id);

create table if not exists public.property_safety_declarations (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_type_id uuid references public.room_types(id) on delete cascade,
  equipment_type text not null,
  availability_status text not null
    check (availability_status in ('available','unavailable','not_applicable','not_confirmed')),
  quantity integer check (quantity is null or quantity >= 0),
  location_notes text,
  notes text,
  equipment_details text,
  cctv_coverage_areas text[] not null default '{}',
  inspection_date date,
  last_confirmed_at timestamptz not null default now(),
  location_area text not null default 'common_area'
    check (location_area in ('common_area','corridor','kitchen','reception','exterior','bedroom','bathroom','other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (equipment_type <> 'cctv' or location_area not in ('bedroom','bathroom')),
  check (equipment_type <> 'cctv' or not (cctv_coverage_areas && array['bedroom','bathroom','private_room','guest_room']::text[])),
  foreign key (room_type_id,property_id) references public.room_types(id,property_id) on delete cascade
);
create index if not exists property_safety_property_idx on public.property_safety_declarations(property_id);

create table if not exists public.property_media (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_type_id uuid references public.room_types(id) on delete cascade,
  amenity_id uuid references public.amenity_catalog(id) on delete set null,
  media_category text not null
    check (media_category in ('exterior','reception','lounge','kitchen','dining','interior','room','bathroom','amenity','facility','safety','pool','fireplace','garden','parking','view','surroundings','nearby_area')),
  storage_path text not null unique,
  caption text,
  alt_text text not null check (length(trim(alt_text))>0),
  sort_order integer not null default 0,
  is_cover boolean not null default false,
  optimized_storage_path text,
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending','approved','rejected')),
  moderation_note text,
  rights_confirmed boolean not null default false,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((media_category in ('room','bathroom') and room_type_id is not null and amenity_id is null) or
         (media_category='amenity' and amenity_id is not null) or
         (media_category not in ('room','bathroom','amenity') and room_type_id is null and amenity_id is null)),
  foreign key (room_type_id,property_id) references public.room_types(id,property_id) on delete cascade
);
alter table public.property_safety_declarations add column if not exists evidence_media_id uuid references public.property_media(id) on delete set null;
create index if not exists property_media_property_idx on public.property_media(property_id, sort_order);
create unique index if not exists property_media_one_cover_idx on public.property_media(property_id) where is_cover;

create table if not exists public.host_verification_documents (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  document_type text not null
    check (document_type in ('identity_document','ownership_proof','management_authority','business_registration','address_evidence')),
  storage_path text not null unique,
  original_filename text not null,
  review_status text not null default 'pending'
    check (review_status in ('pending','approved','rejected')),
  reviewer_note text,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists host_verification_documents_property_idx
  on public.host_verification_documents(property_id, document_type, review_status);

create table if not exists public.nearby_places (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  category text not null,
  distance_value numeric(8,2) check (distance_value is null or distance_value>=0),
  distance_unit text check (distance_unit is null or distance_unit in ('m','km')),
  distance_source text not null default 'host_supplied'
    check (distance_source in ('host_supplied','platform_calculated')),
  travel_time_minutes integer check (travel_time_minutes is null or travel_time_minutes >= 0),
  travel_mode text check (travel_mode is null or travel_mode in ('walking','driving','public_transport')),
  address text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  description text,
  accessibility_notes text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (latitude is null or latitude between -90 and 90),
  check (longitude is null or longitude between -180 and 180)
);
create unique index if not exists nearby_places_id_property_unique on public.nearby_places(id,property_id);
create index if not exists nearby_places_property_idx on public.nearby_places(property_id);

create table if not exists public.property_verification_events (
  id bigint generated always as identity primary key,
  property_id uuid not null references public.properties(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null
    check (event_type in ('submitted','approved','rejected','document_reviewed','media_reviewed')),
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists property_verification_events_property_idx
  on public.property_verification_events(property_id, created_at desc);

create or replace function public.create_room_type_with_inventory(
  p_property_id uuid,
  p_name text,
  p_description text,
  p_room_kind text,
  p_pricing_unit text,
  p_max_adults smallint,
  p_max_children smallint,
  p_room_area numeric,
  p_area_unit text,
  p_room_length numeric,
  p_room_width numeric,
  p_dimension_unit text,
  p_bathroom_type text,
  p_bathroom_count smallint,
  p_accessibility_notes text,
  p_gender_policy text,
  p_locker_security_notes text,
  p_unit_label text,
  p_bed_type text,
  p_capacity_override_note text,
  p_bed_length_cm numeric,
  p_bed_width_cm numeric,
  p_dimensions_approximate boolean,
  p_bunk_frame_count integer default 0,
  p_bunk_upper integer default 0,
  p_bunk_lower integer default 0
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  v_room_id uuid;
  v_unit_id uuid;
  v_i integer;
begin
  if (select auth.uid()) is null or not private.is_verified_user()
     or not private.can_manage_property_settings(p_property_id) then
    raise exception 'Verified property owner or manager access required';
  end if;
  if not exists(select 1 from public.properties where id=p_property_id and status in ('draft','rejected')) then
    raise exception 'Property is not editable';
  end if;
  if nullif(trim(coalesce(p_name,'')),'') is null or nullif(trim(coalesce(p_unit_label,'')),'') is null then
    raise exception 'Room type and physical unit labels are required';
  end if;
  if p_room_area is null or p_room_area<=0 or p_room_length is null or p_room_length<=0
     or p_room_width is null or p_room_width<=0 then raise exception 'Positive room dimensions are required'; end if;
  if (p_room_kind='private' and p_pricing_unit<>'room') or (p_room_kind='dormitory' and p_pricing_unit<>'bed') then
    raise exception 'Private rooms are priced per room and dormitories are priced per bed';
  end if;
  if p_room_kind='dormitory' and (p_max_adults<>1 or p_max_children<>0) then
    raise exception 'Each dormitory bed accommodates one adult and no children';
  end if;
  if p_bed_type='bunk' and coalesce(p_bunk_upper,0)+coalesce(p_bunk_lower,0)<1 then
    raise exception 'At least one upper or lower bunk sleeping place is required';
  end if;
  if p_bed_type='bunk' and coalesce(p_bunk_frame_count,0)<>greatest(coalesce(p_bunk_upper,0),coalesce(p_bunk_lower,0)) then
    raise exception 'Bunk frame count must equal the greater of upper or lower berth count';
  end if;
  if p_bunk_upper<0 or p_bunk_lower<0 or p_bunk_frame_count<0 then
    raise exception 'Bunk counts cannot be negative';
  end if;
  if p_bed_type<>'bunk' and p_bed_type not in ('single','double','queen','king','sofa_bed','twin','cot','crib','rollaway','other') then
    raise exception 'Unsupported bed type';
  end if;

  insert into public.room_types(
    property_id,name,description,room_kind,pricing_unit,inventory_unit,max_adults,max_children,
    room_area,area_unit,room_length,room_width,dimension_unit,bathroom_type,bathroom_count,
    accessibility_notes,bed_configuration,gender_policy,locker_security_notes,capacity_override_note
  ) values (
    p_property_id,trim(p_name),nullif(trim(coalesce(p_description,'')),''),p_room_kind,p_pricing_unit,p_pricing_unit,
    p_max_adults,p_max_children,p_room_area,p_area_unit,p_room_length,p_room_width,p_dimension_unit,
    p_bathroom_type,p_bathroom_count,nullif(trim(coalesce(p_accessibility_notes,'')),''),
    case when p_bed_type='bunk' then 'Bunk beds' else p_bed_type end,
    p_gender_policy,nullif(trim(coalesce(p_locker_security_notes,'')),''),nullif(trim(coalesce(p_capacity_override_note,'')),'')
  ) returning id into v_room_id;

  insert into public.room_units(property_id,room_type_id,unit_label)
  values(p_property_id,v_room_id,trim(p_unit_label)) returning id into v_unit_id;

  if p_bed_type='bunk' then
    for v_i in 1..coalesce(p_bunk_upper,0) loop
      insert into public.room_beds(room_unit_id,bed_type,bunk_position,bunk_frame_label,bed_length_cm,bed_width_cm,dimensions_approximate)
      values(v_unit_id,'bunk','upper','Bunk '||v_i,p_bed_length_cm,p_bed_width_cm,coalesce(p_dimensions_approximate,false));
    end loop;
    for v_i in 1..coalesce(p_bunk_lower,0) loop
      insert into public.room_beds(room_unit_id,bed_type,bunk_position,bunk_frame_label,bed_length_cm,bed_width_cm,dimensions_approximate)
      values(v_unit_id,'bunk','lower','Bunk '||v_i,p_bed_length_cm,p_bed_width_cm,coalesce(p_dimensions_approximate,false));
    end loop;
  else
    insert into public.room_beds(room_unit_id,bed_type,bunk_position,bed_length_cm,bed_width_cm,dimensions_approximate)
    values(v_unit_id,p_bed_type,'not_bunk',p_bed_length_cm,p_bed_width_cm,coalesce(p_dimensions_approximate,false));
  end if;

  return v_room_id;
end;
$fn$;

revoke all on function public.create_room_type_with_inventory(uuid,text,text,text,text,smallint,smallint,numeric,text,numeric,numeric,text,text,smallint,text,text,text,text,text,text,numeric,numeric,boolean,integer,integer,integer) from public,anon,authenticated;
grant execute on function public.create_room_type_with_inventory(uuid,text,text,text,text,smallint,smallint,numeric,text,numeric,numeric,text,text,smallint,text,text,text,text,text,text,numeric,numeric,boolean,integer,integer,integer) to authenticated;

-- A host can only confirm a preview after the listing has been saved.
create or replace function public.upsert_property_calendar(
  p_rate_plan_id uuid,p_start_date date,p_end_date date,p_quantity_total integer,p_nightly_amount numeric
)
returns integer
language plpgsql
set search_path = ''
as $fn$
declare
  v_property_id uuid;
  v_room_type_id uuid;
  v_days integer;
  v_capacity integer;
  v_pricing_unit text;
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

  select rp.property_id,rp.room_type_id,rt.pricing_unit
    into v_property_id,v_room_type_id,v_pricing_unit
  from public.rate_plans rp
  join public.properties p on p.id=rp.property_id
  join public.room_types rt on rt.id=rp.room_type_id and rt.property_id=rp.property_id
  where rp.id=p_rate_plan_id and rp.is_active and rt.is_active
    and p.status in ('draft','rejected','active');
  if not found then raise exception 'Rate plan is not available for editing'; end if;
  if not private.can_manage_property_settings(v_property_id) then
    raise exception 'Property manager access is required';
  end if;

  if v_pricing_unit='bed' then
    select count(*) into v_capacity
    from public.room_units ru join public.room_beds b on b.room_unit_id=ru.id
    where ru.room_type_id=v_room_type_id and ru.unit_status='active';
  else
    select count(*) into v_capacity from public.room_units ru
    where ru.room_type_id=v_room_type_id and ru.unit_status='active';
  end if;
  if v_capacity<1 then raise exception 'Add active physical rooms or beds before setting inventory'; end if;
  if p_quantity_total>v_capacity then
    raise exception 'Availability exceeds physical inventory: this room type has % sellable % units',v_capacity,v_pricing_unit;
  end if;

  v_days:=p_end_date-p_start_date+1;
  insert into public.inventory_days(room_type_id,stay_date,quantity_total,closed_to_arrival,closed_to_departure,min_nights)
  select v_room_type_id,d::date,p_quantity_total,false,false,1
  from pg_catalog.generate_series(p_start_date::timestamp,p_end_date::timestamp,interval '1 day') as dates(d)
  on conflict(room_type_id,stay_date) do update set
    quantity_total=excluded.quantity_total,closed_to_arrival=false,closed_to_departure=false,min_nights=1,max_nights=null;

  insert into public.nightly_rates(rate_plan_id,stay_date,amount)
  select p_rate_plan_id,d::date,p_nightly_amount
  from pg_catalog.generate_series(p_start_date::timestamp,p_end_date::timestamp,interval '1 day') as dates(d)
  on conflict(rate_plan_id,stay_date) do update set amount=excluded.amount;

  return v_days;
end;
$fn$;

create or replace function public.confirm_property_listing_preview(p_property_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if (select auth.uid()) is null
     or not private.is_verified_user()
     or not private.can_manage_property_settings(p_property_id) then
    raise exception 'Verified property owner or manager access required';
  end if;
  update public.properties
  set previewed_at = now(), host_accuracy_confirmed_at = now()
  where id = p_property_id and status in ('draft','rejected');
  if not found then raise exception 'Property draft not found or not editable'; end if;
  return true;
end;
$fn$;

create or replace function public.submit_property_for_review(p_property_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  p public.properties%rowtype;
  v_room_count integer;
  v_missing_room_count integer;
  v_bed_capacity integer;
  v_room public.room_types%rowtype;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
  if not private.is_verified_user() then raise exception 'A verified email address is required'; end if;
  if not private.can_manage_property_settings(p_property_id) then raise exception 'Property owner or manager access required'; end if;

  select * into p from public.properties where id = p_property_id for update;
  if not found then raise exception 'Property not found'; end if;
  if p.status not in ('draft','rejected') then raise exception 'Property is not eligible for submission'; end if;

  if p.name is null or length(trim(p.name))=0 or p.property_type is null or p.city is null
     or p.province is null or p.suburb is null or p.address_line_1 is null or p.description is null or length(trim(p.description))=0
     or (p.email is null and p.phone is null)
     or p.latitude is null or p.longitude is null or p.check_in_time is null
     or p.check_out_time is null or p.guest_rules is null or p.cancellation_policy is null
     or p.smoking_policy is null or p.pets_policy is null or p.children_policy is null or p.parking_policy is null
     or coalesce(array_length(p.payment_methods,1),0)=0
     or (p.emergency_contact_phone is null and p.onsite_contact_phone is null)
     or (p.guest_support_email is null and p.guest_support_phone is null) then
    raise exception 'Complete property identity, description, contact details, full address, map coordinates, check-in/out, operational policies, emergency contact and guest support details';
  end if;

  if p.property_type='other' and nullif(trim(coalesce(p.other_property_type,'')),'') is null then
    raise exception 'Describe the other property category';
  end if;

  if not exists (
    select 1 from public.host_terms_acceptances c where c.property_id=p_property_id and c.user_id=(select auth.uid())
  ) then raise exception 'Accept the host terms and privacy notice before submitting'; end if;

  if not exists (
    select 1 from public.host_verification_documents d
    where d.property_id=p_property_id and d.document_type='identity_document' and d.review_status in ('pending','approved')
  ) or not exists (
    select 1 from public.host_verification_documents d
    where d.property_id=p_property_id
      and d.document_type in ('ownership_proof','management_authority','business_registration')
      and d.review_status in ('pending','approved')
  ) then
    raise exception 'Upload host identity and proof of ownership or management authority';
  end if;

  select count(*) into v_room_count from public.room_types rt where rt.property_id=p_property_id and rt.is_active;
  if v_room_count=0 then raise exception 'Add at least one active room type'; end if;

  select count(*) into v_missing_room_count
  from public.room_types rt
  where rt.property_id=p_property_id and rt.is_active and (
    rt.room_area is null or rt.room_area<=0 or rt.room_length is null or rt.room_width is null or rt.bathroom_type is null
    or not exists (select 1 from public.room_units ru where ru.room_type_id=rt.id)
    or not exists (
      select 1 from public.room_units ru join public.room_beds b on b.room_unit_id=ru.id
      where ru.room_type_id=rt.id
    )
    or exists (
      select 1 from public.room_units ru where ru.room_type_id=rt.id
        and not exists(select 1 from public.room_beds b where b.room_unit_id=ru.id)
    )
  );
  if v_missing_room_count>0 then
    raise exception 'Every active room type needs dimensions, bathroom details, a physical room unit and at least one bed';
  end if;

  for v_room in select * from public.room_types where property_id=p_property_id and is_active loop
    select coalesce(sum(case when b.bed_type in ('double','queen','king','sofa_bed') then 2 else 1 end),0)
      into v_bed_capacity
    from public.room_units ru join public.room_beds b on b.room_unit_id=ru.id
    where ru.room_type_id=v_room.id and ru.unit_status='active';
    if v_room.max_adults+v_room.max_children>v_bed_capacity then
      if nullif(trim(coalesce(v_room.capacity_override_note,'')),'') is null then
        raise exception 'Room type % allows more guests than its declared beds can accommodate. Add an override reason for reviewer approval.',v_room.name;
      end if;
      update public.room_types set capacity_override_status='pending' where id=v_room.id;
    else
      update public.room_types set capacity_override_status='not_required' where id=p.id;
    end if;
  end loop;

  if not p.amenities_none_confirmed and not exists (
    select 1 from public.property_amenities where property_id=p_property_id
      and availability_status <> 'not_confirmed'
  ) then raise exception 'Add property amenities or confirm that there are none'; end if;
  if exists (select 1 from public.property_amenities where property_id=p_property_id and availability_status='not_confirmed') then
    raise exception 'Resolve every property amenity marked not confirmed';
  end if;
  if exists (select 1 from public.room_amenities ra join public.room_types rt on rt.id=ra.room_type_id where rt.property_id=p_property_id and ra.availability_status='not_confirmed') then
    raise exception 'Resolve every room amenity marked not confirmed';
  end if;
  if not p.amenities_none_confirmed and exists (
    select 1 from public.room_types rt where rt.property_id=p_property_id and rt.is_active
      and not exists(select 1 from public.room_amenities ra where ra.room_type_id=rt.id)
  ) then raise exception 'Add room amenities or confirm that no room amenities apply'; end if;

  if not p.safety_none_confirmed and not exists (
    select 1 from public.property_safety_declarations where property_id=p_property_id
      and availability_status <> 'not_confirmed'
  ) then raise exception 'Complete safety declarations or confirm that none apply'; end if;
  if exists (select 1 from public.property_safety_declarations where property_id=p_property_id and availability_status='not_confirmed') then
    raise exception 'Resolve every safety declaration marked not confirmed';
  end if;

  if not p.facilities_none_confirmed and not exists (
    select 1 from public.property_facilities where property_id=p_property_id
      and availability_status <> 'not_confirmed'
  ) then raise exception 'Add property facilities or confirm that there are none'; end if;
  if exists (select 1 from public.property_facilities where property_id=p_property_id and availability_status='not_confirmed') then
    raise exception 'Resolve every facility marked not confirmed';
  end if;

  if not p.nearby_none_confirmed and not exists (
    select 1 from public.nearby_places where property_id=p_property_id
  ) then raise exception 'Add nearby places or confirm that none are listed'; end if;

  if exists (select 1 from public.property_media where property_id=p_property_id and rights_confirmed=false) then
    raise exception 'Confirm usage rights for every uploaded photograph';
  end if;

  if not exists (
    select 1 from public.property_media m where m.property_id=p_property_id
      and m.room_type_id is null and m.nearby_place_id is null and m.amenity_id is null and m.is_cover
      and m.media_category in ('exterior','interior','reception','lounge','view') and m.moderation_status<>'rejected'
  ) then raise exception 'Upload and select a property cover photo'; end if;

  if exists (
    select 1 from public.room_types rt where rt.property_id=p_property_id and rt.is_active
      and not exists (select 1 from public.property_media m where m.property_id=p_property_id and m.room_type_id=rt.id)
  ) then raise exception 'Upload at least one photo for every active room type'; end if;

  if p.previewed_at is null or p.host_accuracy_confirmed_at is null then
    raise exception 'Preview the guest listing and confirm that the information is accurate';
  end if;

  if not exists (
    select 1 from public.room_types rt
    join public.rate_plans rp on rp.room_type_id=rt.id and rp.property_id=rt.property_id
    join public.nightly_rates nr on nr.rate_plan_id=rp.id
    join public.inventory_days inv on inv.room_type_id=rt.id and inv.stay_date=nr.stay_date
    where rt.property_id=p_property_id and rt.is_active and rp.is_active
      and nr.stay_date>=current_date and inv.quantity_total>inv.quantity_reserved
  ) then raise exception 'Add an active rate plan, nightly rate and available inventory before submission'; end if;

  update public.properties set status='pending_review', is_published=false,
    reviewed_at=null, reviewed_by=null, verification_note=null where id=p_property_id;

  insert into public.property_verification_events(property_id,actor_user_id,event_type,metadata)
  values (p_property_id,(select auth.uid()),'submitted',
    jsonb_build_object('organization_id',p.organization_id));

  insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
  values ((select auth.uid()),'property_submitted_for_review','property',p_property_id::text,
    jsonb_build_object('organization_id',p.organization_id));

  return true;
end;
$fn$;

create or replace function public.review_property_listing(
  p_property_id uuid, p_decision text, p_decision_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  p public.properties%rowtype;
  v_media_count integer;
begin
  if (select auth.uid()) is null or not private.has_admin_aal2() then
    raise exception 'Administrator MFA (AAL2) is required';
  end if;
  if p_decision not in ('approved','rejected') then raise exception 'Decision must be approved or rejected'; end if;
  if nullif(trim(coalesce(p_decision_note,'')),'') is null then
    raise exception 'A verification decision note is required';
  end if;

  select * into p from public.properties where id=p_property_id for update;
  if not found or p.status<>'pending_review' then raise exception 'Property is not awaiting review'; end if;
  if private.is_org_member(p.organization_id) then
    raise exception 'A reviewer cannot approve or reject a property belonging to their own organisation';
  end if;

  if p_decision='approved' then
    if not exists (select 1 from public.host_verification_documents where property_id=p_property_id and document_type='identity_document' and review_status in ('pending','approved')) then
      raise exception 'An identity document is required for review';
    end if;
    if not exists (select 1 from public.host_verification_documents where property_id=p_property_id and document_type in ('ownership_proof','management_authority','business_registration') and review_status in ('pending','approved')) then
      raise exception 'Ownership or management authority evidence is required for review';
    end if;
    select count(*) into v_media_count from public.property_media
    where property_id=p_property_id and moderation_status='pending';
    if v_media_count=0 and not exists (
      select 1 from public.property_media where property_id=p_property_id and moderation_status='approved'
    ) then raise exception 'Review listing photos before approval'; end if;

    update public.room_types set capacity_override_status='approved' where property_id=p_property_id and capacity_override_status='pending';
    update public.host_verification_documents set review_status='approved',reviewed_by=(select auth.uid()),
      reviewed_at=now(),reviewer_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000)
    where property_id=p_property_id and review_status='pending';
    update public.property_media set moderation_status='approved',moderation_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000)
    where property_id=p_property_id and moderation_status='pending';
    update public.properties set status='active',is_published=true,reviewed_at=now(),
      reviewed_by=(select auth.uid()),verification_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000)
    where id=p_property_id;
  else
    update public.room_types set capacity_override_status='rejected' where property_id=p_property_id and capacity_override_status='pending';
    update public.host_verification_documents set review_status='rejected',reviewed_by=(select auth.uid()),
      reviewed_at=now(),reviewer_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000)
    where property_id=p_property_id and review_status='pending';
    update public.property_media set moderation_status='rejected',moderation_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000)
    where property_id=p_property_id and moderation_status='pending';
    update public.properties set status='rejected',is_published=false,reviewed_at=now(),
      reviewed_by=(select auth.uid()),verification_note=left(nullif(trim(coalesce(p_decision_note,'')),''),2000)
    where id=p_property_id;
  end if;

  insert into public.property_verification_events(property_id,actor_user_id,event_type,reason)
  values (p_property_id,(select auth.uid()),case when p_decision='approved' then 'approved' else 'rejected' end,
    left(nullif(trim(coalesce(p_decision_note,'')),''),2000));
  insert into public.audit_events(actor_user_id,action,target_type,target_id,metadata)
  values ((select auth.uid()),case when p_decision='approved' then 'property_listing_approved' else 'property_listing_rejected' end,
    'property',p_property_id::text,jsonb_build_object('decision_note',left(coalesce(p_decision_note,''),2000)));
  return true;
end;
$fn$;

-- Keep all new tables tenant-scoped. Staff may read; only owners/managers edit listing content.
alter table public.host_terms_acceptances enable row level security;
alter table public.property_buildings enable row level security;
alter table public.room_units enable row level security;
alter table public.room_beds enable row level security;
alter table public.amenity_catalog enable row level security;
alter table public.property_amenities enable row level security;
alter table public.room_amenities enable row level security;
alter table public.property_facilities enable row level security;
alter table public.property_safety_declarations enable row level security;
alter table public.property_media enable row level security;
alter table public.host_verification_documents enable row level security;
alter table public.nearby_places enable row level security;
alter table public.property_verification_events enable row level security;

create policy host_terms_acceptances_read on public.host_terms_acceptances for select to authenticated
  using (user_id=(select auth.uid()) or private.has_admin_aal2());
create policy host_terms_acceptances_insert on public.host_terms_acceptances for insert to authenticated
  with check (user_id=(select auth.uid()) and private.is_verified_user() and private.can_manage_property_settings(property_id));

create policy amenity_catalog_read on public.amenity_catalog for select to anon,authenticated using (is_active=true);
create policy property_buildings_read on public.property_buildings for select to authenticated
  using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy property_buildings_manage on public.property_buildings for all to authenticated
  using (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')))
  with check (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));

create policy room_units_read on public.room_units for select to authenticated
  using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy room_units_manage on public.room_units for all to authenticated
  using (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')))
  with check (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));

create policy room_beds_read on public.room_beds for select to authenticated
  using (exists(select 1 from public.room_units ru where ru.id=room_unit_id
    and (private.can_manage_property(ru.property_id) or private.has_admin_aal2())));
create policy room_beds_manage on public.room_beds for all to authenticated
  using (exists(select 1 from public.room_units ru where ru.id=room_unit_id
    and private.is_verified_user() and private.can_manage_property_settings(ru.property_id)
    and exists(select 1 from public.properties p where p.id=ru.property_id and p.status in ('draft','rejected'))))
  with check (exists(select 1 from public.room_units ru where ru.id=room_unit_id
    and private.is_verified_user() and private.can_manage_property_settings(ru.property_id)
    and exists(select 1 from public.properties p where p.id=ru.property_id and p.status in ('draft','rejected'))));

create policy property_amenities_read on public.property_amenities for select to authenticated
  using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy property_amenities_manage on public.property_amenities for all to authenticated
  using (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')))
  with check (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));

create policy room_amenities_read on public.room_amenities for select to authenticated
  using (exists(select 1 from public.room_types rt where rt.id=room_type_id
    and (private.can_manage_property(rt.property_id) or private.has_admin_aal2())));
create policy room_amenities_manage on public.room_amenities for all to authenticated
  using (exists(select 1 from public.room_types rt where rt.id=room_type_id
    and private.is_verified_user() and private.can_manage_property_settings(rt.property_id)
    and exists(select 1 from public.properties p where p.id=rt.property_id and p.status in ('draft','rejected'))))
  with check (exists(select 1 from public.room_types rt where rt.id=room_type_id
    and private.is_verified_user() and private.can_manage_property_settings(rt.property_id)
    and exists(select 1 from public.properties p where p.id=rt.property_id and p.status in ('draft','rejected'))));

create policy property_facilities_read on public.property_facilities for select to authenticated
  using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy property_facilities_manage on public.property_facilities for all to authenticated
  using (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')))
  with check (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));

create policy property_safety_read on public.property_safety_declarations for select to authenticated
  using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy property_safety_manage on public.property_safety_declarations for all to authenticated
  using (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')))
  with check (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));

create policy property_media_read on public.property_media for select to authenticated
  using (private.can_manage_property_settings(property_id) or private.has_admin_aal2());
create policy property_media_insert on public.property_media for insert to authenticated
  with check (uploaded_by=(select auth.uid()) and private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));
create policy property_media_update on public.property_media for update to authenticated
  using (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')))
  with check (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));
create policy property_media_delete on public.property_media for delete to authenticated
  using (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));

create policy host_documents_read on public.host_verification_documents for select to authenticated
  using (private.can_manage_property_settings(property_id) or private.has_admin_aal2());
create policy host_documents_insert on public.host_verification_documents for insert to authenticated
  with check (uploaded_by=(select auth.uid()) and private.is_verified_user()
    and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));
create policy nearby_places_read on public.nearby_places for select to authenticated
  using (private.can_manage_property(property_id) or private.has_admin_aal2());
create policy nearby_places_manage on public.nearby_places for all to authenticated
  using (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')))
  with check (private.is_verified_user() and private.can_manage_property_settings(property_id)
    and exists(select 1 from public.properties p where p.id=property_id and p.status in ('draft','rejected')));

create policy property_verification_events_read on public.property_verification_events for select to authenticated
  using (private.has_admin_aal2() or private.can_manage_property(property_id));

grant select on public.amenity_catalog to anon,authenticated;
grant select on public.property_buildings,public.room_units,public.room_beds,
  public.property_amenities,public.room_amenities,public.property_facilities,
  public.property_safety_declarations,public.property_media,public.nearby_places,
  public.property_verification_events to authenticated;
grant insert,update,delete on public.property_buildings,public.room_units,public.room_beds,
  public.property_amenities,public.room_amenities,public.property_facilities,
  public.property_safety_declarations to authenticated;
revoke insert,update on public.property_media from authenticated;
grant delete on public.property_media to authenticated;
grant insert (property_id,room_type_id,amenity_id,nearby_place_id,media_category,storage_path,optimized_storage_path,caption,alt_text,sort_order,is_cover,rights_confirmed,uploaded_by) on public.property_media to authenticated;
grant update (room_type_id,amenity_id,nearby_place_id,media_category,caption,alt_text,sort_order,is_cover,rights_confirmed) on public.property_media to authenticated;
revoke insert,update,delete on public.host_verification_documents from authenticated;
grant select,insert (property_id,document_type,storage_path,original_filename,uploaded_by) on public.host_verification_documents to authenticated;
revoke insert,update,delete on public.host_terms_acceptances from authenticated;
grant select,insert (property_id,user_id,terms_version,privacy_version) on public.host_terms_acceptances to authenticated;
revoke insert,update,delete on public.nearby_places from authenticated;
grant select on public.nearby_places to authenticated;
grant delete on public.nearby_places to authenticated;
grant insert (property_id,name,category,address,latitude,longitude,distance_value,distance_unit,travel_time_minutes,travel_mode,description) on public.nearby_places to authenticated;
grant update (name,category,address,latitude,longitude,distance_value,distance_unit,travel_time_minutes,travel_mode,description) on public.nearby_places to authenticated;
grant usage,select on sequence public.property_verification_events_id_seq to authenticated;
grant update (suburb,other_property_type,legal_business_name,check_in_time,check_out_time,operating_status,accessibility_notes,guest_rules,cancellation_policy,previewed_at,host_accuracy_confirmed_at,amenities_none_confirmed,facilities_none_confirmed,safety_none_confirmed,nearby_none_confirmed,short_summary,target_guest_types,languages_spoken,landmark,hide_exact_address_until_booking,reception_hours,quiet_hours,minimum_guest_age,smoking_policy,pets_policy,children_policy,parking_policy,payment_methods,emergency_contact_name,emergency_contact_phone,onsite_contact_name,onsite_contact_phone,guest_support_email,guest_support_phone,host_emergency_instructions) on public.properties to authenticated;
revoke insert (capacity_override_status) on public.room_types from authenticated;
revoke update (capacity_override_status) on public.room_types from authenticated;
grant update (room_length,room_width,dimension_unit,gender_policy,locker_security_notes,capacity_override_note) on public.room_types to authenticated;
grant insert (room_length,room_width,dimension_unit,gender_policy,locker_security_notes,capacity_override_note) on public.room_types to authenticated;
grant insert (property_id,name,description,max_adults,max_children,bed_configuration,room_kind,pricing_unit,room_area,area_unit,bathroom_type,bathroom_count,accessibility_notes,inventory_unit) on public.room_types to authenticated;
grant update (name,description,max_adults,max_children,bed_configuration,room_kind,pricing_unit,room_area,area_unit,bathroom_type,bathroom_count,accessibility_notes,inventory_unit) on public.room_types to authenticated;

revoke all on function public.confirm_property_listing_preview(uuid) from public,anon,authenticated;
grant execute on function public.confirm_property_listing_preview(uuid) to authenticated;
revoke all on function public.submit_property_for_review(uuid) from public,anon,authenticated;
grant execute on function public.submit_property_for_review(uuid) to authenticated;
revoke all on function public.review_property_listing(uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_property_listing(uuid,text,text) to authenticated;

-- Private storage: both media and evidence are served through short-lived signed URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values
 ('property-media','property-media',false,10485760,array['image/jpeg','image/png','image/webp']),
 ('host-verification','host-verification',false,10485760,array['image/jpeg','image/png','application/pdf'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

create or replace function private.can_access_property_storage_object(object_name text, sensitive boolean default false)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $fn$
declare
  property_folder text;
  property_uuid uuid;
begin
  property_folder := split_part(object_name,'/',1);
  if property_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  property_uuid := property_folder::uuid;
  if sensitive then
    return private.can_manage_property_settings(property_uuid) or private.has_admin_aal2();
  end if;
  return private.can_manage_property_settings(property_uuid) or private.has_admin_aal2();
end;
$fn$;
revoke all on function private.can_access_property_storage_object(text,boolean) from public,anon,authenticated;
grant execute on function private.can_access_property_storage_object(text,boolean) to authenticated;

create policy property_media_objects_select on storage.objects for select to authenticated
  using (bucket_id='property-media' and private.can_access_property_storage_object(name));
create policy property_media_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id='property-media' and private.can_edit_property_storage_object(name)
    and private.is_verified_user());
create policy property_media_objects_update on storage.objects for update to authenticated
  using (bucket_id='property-media' and private.can_edit_property_storage_object(name)
    and private.is_verified_user())
  with check (bucket_id='property-media' and private.can_edit_property_storage_object(name)
    and private.is_verified_user());
create policy property_media_objects_delete on storage.objects for delete to authenticated
  using (bucket_id='property-media' and private.can_edit_property_storage_object(name)
    and private.is_verified_user());

create policy host_verification_objects_select on storage.objects for select to authenticated
  using (bucket_id='host-verification' and private.can_access_property_storage_object(name,true));
create policy host_verification_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id='host-verification' and private.can_edit_property_storage_object(name)
    and private.is_verified_user());
create policy host_verification_objects_update on storage.objects for update to authenticated
  using (bucket_id='host-verification' and private.can_edit_property_storage_object(name)
    and private.is_verified_user())
  with check (bucket_id='host-verification' and private.can_edit_property_storage_object(name)
    and private.is_verified_user());
create policy host_verification_objects_delete on storage.objects for delete to authenticated
  using (bucket_id='host-verification' and private.can_edit_property_storage_object(name)
    and private.is_verified_user());

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
