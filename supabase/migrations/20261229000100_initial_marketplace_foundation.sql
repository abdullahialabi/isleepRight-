-- iSleepRight initial marketplace foundation.
-- Review and apply only after the Supabase Auth dashboard configuration is verified.
-- All privileged state transitions remain server-side; clients receive read-only access
-- to reservation/payment state and cannot assign roles or approve partners.

create schema if not exists private;

create type public.app_role as enum ('guest', 'partner', 'administrator');
create type public.application_status as enum ('submitted', 'under_review', 'approved', 'rejected', 'withdrawn');
create type public.membership_role as enum ('owner', 'manager', 'staff');
create type public.membership_status as enum ('pending', 'active', 'suspended', 'removed');
create type public.property_status as enum ('draft', 'pending_review', 'active', 'rejected', 'suspended', 'archived');
create type public.reservation_status as enum ('pending', 'awaiting_payment', 'confirmed', 'cancelled', 'completed', 'no_show', 'refunded');
create type public.payment_status as enum ('created', 'pending', 'authorized', 'paid', 'failed', 'partially_refunded', 'refunded', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  phone text,
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.administrator_invitations (
  id uuid primary key default gen_random_uuid(),
  email_normalized text not null unique,
  invited_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null,
  accepted_user_id uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (email_normalized = lower(trim(email_normalized))),
  check (accepted_at is null or accepted_user_id is not null)
);

create table public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_name text not null,
  registration_number text,
  contact_phone text,
  website text,
  message text,
  status public.application_status not null default 'submitted',
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  decision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index partner_applications_one_open_per_user
  on public.partner_applications(user_id)
  where status in ('submitted', 'under_review');
create index partner_applications_user_status_idx
  on public.partner_applications(user_id, status, submitted_at desc);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  display_name text not null,
  registration_number text,
  country_code char(2) not null default 'ZA',
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_memberships (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.membership_role not null default 'staff',
  status public.membership_status not null default 'pending',
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_memberships_user_status_idx
  on public.organization_memberships(user_id, status);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  slug text not null unique,
  description text,
  property_type text not null,
  email text,
  phone text,
  website text,
  country_code char(2) not null default 'ZA',
  province text,
  city text not null,
  address_line_1 text,
  address_line_2 text,
  postal_code text,
  latitude numeric(9,6),
  longitude numeric(9,6),
  status public.property_status not null default 'draft',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (latitude is null or latitude between -90 and 90),
  check (longitude is null or longitude between -180 and 180)
);
create index properties_public_search_idx
  on public.properties(country_code, province, city)
  where status = 'active' and is_published = true;

create table public.room_types (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  name text not null,
  description text,
  max_adults smallint not null default 2 check (max_adults between 1 and 20),
  max_children smallint not null default 0 check (max_children between 0 and 20),
  bed_configuration text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (property_id, name),
  unique (id, property_id)
);
create index room_types_property_active_idx on public.room_types(property_id, is_active);

create table public.inventory_days (
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  stay_date date not null,
  quantity_total integer not null default 0 check (quantity_total >= 0),
  quantity_reserved integer not null default 0 check (quantity_reserved >= 0 and quantity_reserved <= quantity_total),
  closed_to_arrival boolean not null default false,
  closed_to_departure boolean not null default false,
  min_nights smallint not null default 1 check (min_nights >= 1),
  max_nights smallint check (max_nights is null or max_nights >= min_nights),
  updated_at timestamptz not null default now(),
  primary key (room_type_id, stay_date)
);

create table public.rate_plans (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete cascade,
  room_type_id uuid not null references public.room_types(id) on delete cascade,
  name text not null,
  currency char(3) not null default 'ZAR',
  meal_plan text not null default 'room_only',
  is_refundable boolean not null default true,
  cancellation_terms text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (room_type_id, name),
  unique (id, room_type_id),
  foreign key (room_type_id, property_id) references public.room_types(id, property_id) on delete cascade
);

create table public.nightly_rates (
  rate_plan_id uuid not null references public.rate_plans(id) on delete cascade,
  stay_date date not null,
  amount numeric(12,2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (rate_plan_id, stay_date)
);
create index nightly_rates_date_idx on public.nightly_rates(stay_date, rate_plan_id);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_code text not null unique,
  guest_id uuid not null references auth.users(id) on delete restrict,
  property_id uuid not null references public.properties(id) on delete restrict,
  room_type_id uuid not null references public.room_types(id) on delete restrict,
  rate_plan_id uuid not null references public.rate_plans(id) on delete restrict,
  check_in date not null,
  check_out date not null,
  adults smallint not null check (adults >= 1),
  children smallint not null default 0 check (children >= 0),
  currency char(3) not null,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  taxes numeric(12,2) not null default 0 check (taxes >= 0),
  fees numeric(12,2) not null default 0 check (fees >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  status public.reservation_status not null default 'pending',
  guest_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in),
  unique (id, guest_id),
  foreign key (room_type_id, property_id) references public.room_types(id, property_id),
  foreign key (rate_plan_id, room_type_id) references public.rate_plans(id, room_type_id)
);

create index reservations_guest_created_idx on public.reservations(guest_id, created_at desc);
create index reservations_property_dates_idx on public.reservations(property_id, check_in, check_out);
create index reservations_status_created_idx on public.reservations(status, created_at desc);

create table public.payment_records (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete restrict,
  guest_id uuid not null references auth.users(id) on delete restrict,
  provider text not null,
  provider_reference text unique,
  amount numeric(12,2) not null check (amount >= 0),
  currency char(3) not null,
  status public.payment_status not null default 'created',
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (reservation_id, guest_id) references public.reservations(id, guest_id)
);

create index payment_records_guest_created_idx on public.payment_records(guest_id, created_at desc);

create table public.audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function private.has_role(required_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role = required_role
  );
$$;

create or replace function private.is_org_member(target_org uuid, required_role public.membership_role default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_memberships om
    join public.organizations o on o.id = om.organization_id
    where om.organization_id = target_org
      and om.user_id = (select auth.uid())
      and om.status = 'active'
      and o.status = 'active'
      and (required_role is null or om.role = required_role)
  );
$$;

create or replace function private.can_manage_property(target_property uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.properties p
    where p.id = target_property
      and private.is_org_member(p.organization_id)
  );
$$;

create or replace function private.can_manage_property_settings(target_property uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select exists (
    select 1
    from public.properties p
    where p.id = target_property
      and (
        private.is_org_member(p.organization_id, 'owner')
        or private.is_org_member(p.organization_id, 'manager')
      )
  );
$fn$;

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $fn$
begin
  new.updated_at = now();
  return new;
end;
$fn$;

create or replace function public.review_partner_application(
  p_application_id uuid,
  p_decision public.application_status,
  p_decision_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  application_row public.partner_applications%rowtype;
  new_organization_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if not private.has_role('administrator')
     or coalesce((select auth.jwt() ->> 'aal'), 'aal1') <> 'aal2' then
    raise exception 'Administrator MFA (AAL2) is required';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;

  select * into application_row
  from public.partner_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Partner application not found';
  end if;

  if application_row.status not in ('submitted', 'under_review') then
    raise exception 'Partner application is not awaiting review';
  end if;

  update public.partner_applications
  set status = p_decision,
      reviewed_at = now(),
      reviewed_by = (select auth.uid()),
      decision_note = left(nullif(trim(coalesce(p_decision_note, '')), ''), 2000)
  where id = p_application_id;

  if p_decision = 'approved' then
    insert into public.organizations (legal_name, display_name, registration_number, status)
    values (
      application_row.business_name,
      application_row.business_name,
      application_row.registration_number,
      'active'
    )
    returning id into new_organization_id;

    insert into public.organization_memberships (
      organization_id, user_id, role, status, invited_by
    )
    values (
      new_organization_id, application_row.user_id, 'owner', 'active', (select auth.uid())
    );

    insert into public.user_roles (user_id, role, granted_by)
    values (application_row.user_id, 'partner', (select auth.uid()))
    on conflict (user_id, role) do nothing;

    insert into public.audit_events (
      actor_user_id, action, target_type, target_id, metadata
    )
    values (
      (select auth.uid()),
      'partner_application_approved',
      'partner_application',
      p_application_id::text,
      jsonb_build_object('organization_id', new_organization_id)
    );

    return new_organization_id;
  end if;

  insert into public.audit_events (
    actor_user_id, action, target_type, target_id, metadata
  )
  values (
    (select auth.uid()),
    'partner_application_rejected',
    'partner_application',
    p_application_id::text,
    jsonb_build_object('decision_note', left(coalesce(p_decision_note, ''), 2000))
  );

  return null;
end;
$fn$;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '')
  );

  -- Ignore all role claims supplied in user metadata. Every public signup is a guest.
  insert into public.user_roles (user_id, role)
  values (new.id, 'guest');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger partner_applications_touch_updated_at before update on public.partner_applications
  for each row execute function private.touch_updated_at();
create trigger organizations_touch_updated_at before update on public.organizations
  for each row execute function private.touch_updated_at();
create trigger organization_memberships_touch_updated_at before update on public.organization_memberships
  for each row execute function private.touch_updated_at();
create trigger properties_touch_updated_at before update on public.properties
  for each row execute function private.touch_updated_at();
create trigger room_types_touch_updated_at before update on public.room_types
  for each row execute function private.touch_updated_at();
create trigger inventory_days_touch_updated_at before update on public.inventory_days
  for each row execute function private.touch_updated_at();
create trigger rate_plans_touch_updated_at before update on public.rate_plans
  for each row execute function private.touch_updated_at();
create trigger nightly_rates_touch_updated_at before update on public.nightly_rates
  for each row execute function private.touch_updated_at();
create trigger reservations_touch_updated_at before update on public.reservations
  for each row execute function private.touch_updated_at();
create trigger payment_records_touch_updated_at before update on public.payment_records
  for each row execute function private.touch_updated_at();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.administrator_invitations enable row level security;
alter table public.partner_applications enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.properties enable row level security;
alter table public.room_types enable row level security;
alter table public.inventory_days enable row level security;
alter table public.rate_plans enable row level security;
alter table public.nightly_rates enable row level security;
alter table public.reservations enable row level security;
alter table public.payment_records enable row level security;
alter table public.audit_events enable row level security;

create policy profiles_read_own on public.profiles
  for select to authenticated using (id = (select auth.uid()) or private.has_role('administrator'));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy partner_applications_read_own_or_admin on public.partner_applications
  for select to authenticated
  using (user_id = (select auth.uid()) or private.has_role('administrator'));
create policy partner_applications_submit_own on public.partner_applications
  for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'submitted');

create policy organizations_read_member_or_admin on public.organizations
  for select to authenticated
  using (private.is_org_member(id) or private.has_role('administrator'));
create policy memberships_read_self_or_admin on public.organization_memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or private.has_role('administrator'));

create policy properties_read_published on public.properties
  for select to anon, authenticated
  using ((status = 'active' and is_published = true) or private.can_manage_property(id) or private.has_role('administrator'));
create policy properties_insert_for_org on public.properties
  for insert to authenticated
  with check (private.is_org_member(organization_id, 'owner') or private.is_org_member(organization_id, 'manager'));
create policy properties_update_for_org on public.properties
  for update to authenticated
  using (private.can_manage_property_settings(id))
  with check (private.can_manage_property_settings(id));

create policy room_types_read_published_or_partner on public.room_types
  for select to anon, authenticated
  using (
    exists (select 1 from public.properties p where p.id = property_id and p.status = 'active' and p.is_published)
    or private.can_manage_property(property_id)
    or private.has_role('administrator')
  );
create policy room_types_insert_for_partner on public.room_types
  for insert to authenticated
  with check (private.can_manage_property_settings(property_id));
create policy room_types_update_for_partner on public.room_types
  for update to authenticated
  using (private.can_manage_property_settings(property_id))
  with check (private.can_manage_property_settings(property_id));

create policy inventory_manage_for_partner on public.inventory_days
  for all to authenticated
  using (
    exists (select 1 from public.room_types rt where rt.id = room_type_id and private.can_manage_property(rt.property_id))
    or private.has_role('administrator')
  )
  with check (
    exists (select 1 from public.room_types rt where rt.id = room_type_id and private.can_manage_property(rt.property_id))
    or private.has_role('administrator')
  );

create policy rate_plans_read_published_or_partner on public.rate_plans
  for select to anon, authenticated
  using (
    exists (select 1 from public.properties p where p.id = property_id and p.status = 'active' and p.is_published)
    or private.can_manage_property(property_id)
    or private.has_role('administrator')
  );
create policy rate_plans_insert_for_partner on public.rate_plans
  for insert to authenticated
  with check (private.can_manage_property_settings(property_id));
create policy rate_plans_update_for_partner on public.rate_plans
  for update to authenticated
  using (private.can_manage_property_settings(property_id))
  with check (private.can_manage_property_settings(property_id));

create policy nightly_rates_read_published_or_partner on public.nightly_rates
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.rate_plans rp
      join public.properties p on p.id = rp.property_id
      where rp.id = rate_plan_id
        and p.status = 'active'
        and p.is_published
    )
    or exists (
      select 1 from public.rate_plans rp
      where rp.id = rate_plan_id and private.can_manage_property(rp.property_id)
    )
    or private.has_role('administrator')
  );
create policy nightly_rates_insert_for_partner on public.nightly_rates
  for insert to authenticated
  with check (
    exists (select 1 from public.rate_plans rp where rp.id = rate_plan_id and private.can_manage_property_settings(rp.property_id))
  );
create policy nightly_rates_update_for_partner on public.nightly_rates
  for update to authenticated
  using (
    exists (select 1 from public.rate_plans rp where rp.id = rate_plan_id and private.can_manage_property_settings(rp.property_id))
  )
  with check (
    exists (select 1 from public.rate_plans rp where rp.id = rate_plan_id and private.can_manage_property_settings(rp.property_id))
  );

create policy reservations_read_guest_partner_admin on public.reservations
  for select to authenticated
  using (
    guest_id = (select auth.uid())
    or private.has_role('administrator')
    or private.can_manage_property(property_id)
  );

create policy payments_read_guest_or_admin on public.payment_records
  for select to authenticated
  using (guest_id = (select auth.uid()) or private.has_role('administrator'));

-- Remove Supabase default public-schema table privileges, then grant only the required columns.
-- No client-side role assignment, partner approval, reservation creation, payment mutation,
-- audit insertion, deletes, inventory reservation-count changes or privileged status changes.
revoke all on all tables in schema public from anon, authenticated;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.has_role(public.app_role) to anon, authenticated;
grant execute on function private.is_org_member(uuid, public.membership_role) to anon, authenticated;
grant execute on function private.can_manage_property(uuid) to anon, authenticated;
grant execute on function private.can_manage_property_settings(uuid) to authenticated;
revoke all on function public.review_partner_application(uuid, public.application_status, text) from public, anon, authenticated;
grant execute on function public.review_partner_application(uuid, public.application_status, text) to authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, phone) on public.profiles to authenticated;

grant select on public.partner_applications to authenticated;
grant insert (business_name, registration_number, contact_phone, website, message)
  on public.partner_applications to authenticated;
grant select on public.organizations, public.organization_memberships to authenticated;

grant select on public.properties, public.room_types, public.rate_plans, public.nightly_rates to anon, authenticated;
grant insert (organization_id, name, slug, description, property_type, email, phone, website, country_code, province, city, address_line_1, address_line_2, postal_code, latitude, longitude)
  on public.properties to authenticated;
grant update (name, description, property_type, email, phone, website, province, city, address_line_1, address_line_2, postal_code, latitude, longitude)
  on public.properties to authenticated;

grant insert (property_id, name, description, max_adults, max_children, bed_configuration)
  on public.room_types to authenticated;
grant update (name, description, max_adults, max_children, bed_configuration)
  on public.room_types to authenticated;

grant select on public.inventory_days to authenticated;
grant insert (room_type_id, stay_date, quantity_total, closed_to_arrival, closed_to_departure, min_nights, max_nights)
  on public.inventory_days to authenticated;
grant update (quantity_total, closed_to_arrival, closed_to_departure, min_nights, max_nights)
  on public.inventory_days to authenticated;
grant insert (property_id, room_type_id, name, currency, meal_plan, is_refundable, cancellation_terms)
  on public.rate_plans to authenticated;
grant update (name, meal_plan, is_refundable, cancellation_terms)
  on public.rate_plans to authenticated;
grant insert (rate_plan_id, stay_date, amount) on public.nightly_rates to authenticated;
grant update (amount) on public.nightly_rates to authenticated;

grant select on public.reservations, public.payment_records to authenticated;

revoke all on public.user_roles, public.administrator_invitations, public.audit_events from anon, authenticated;
revoke all on all tables in schema private from public, anon, authenticated;

-- The Supabase service_role bypasses RLS and is reserved for trusted server-side workflows.
