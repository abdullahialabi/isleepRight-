-- iSleepRight initial marketplace foundation.
-- Review and apply only after the Supabase Auth dashboard configuration is verified.
-- All privileged state transitions remain server-side; clients receive read-only access
-- to reservation/payment state and cannot assign roles or approve partners.

create schema if not exists private;

-- Keep future private helper functions closed by default; grant execution explicitly below.
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;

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
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  verification_note text,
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
  quantity_total integer not null default 0 check (quantity_total between 0 and 1000),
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
  idempotency_key uuid not null,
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
  hold_expires_at timestamptz,
  guest_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (check_out > check_in),
  unique (id, guest_id),
  unique (guest_id, idempotency_key),
  foreign key (room_type_id, property_id) references public.room_types(id, property_id),
  foreign key (rate_plan_id, room_type_id) references public.rate_plans(id, room_type_id)
);

create index reservations_guest_created_idx on public.reservations(guest_id, created_at desc);
create index reservations_property_dates_idx on public.reservations(property_id, check_in, check_out);
create index reservations_status_created_idx on public.reservations(status, created_at desc);
create index reservations_expiring_holds_idx on public.reservations(hold_expires_at)
  where status = 'awaiting_payment';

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

create or replace function private.is_verified_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select exists (
    select 1 from auth.users u
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
  );
$fn$;

create or replace function private.has_admin_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select private.has_role('administrator')
    and coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$fn$;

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

  if not private.has_admin_aal2() then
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

create or replace function public.create_reservation(
  p_property_id uuid,
  p_room_type_id uuid,
  p_rate_plan_id uuid,
  p_check_in date,
  p_check_out date,
  p_adults smallint,
  p_idempotency_key uuid,
  p_children smallint default 0,
  p_guest_message text default null
)
returns table (
  reservation_id uuid,
  reservation_code text,
  total_amount numeric,
  currency char(3)
)
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_guest_id uuid;
  v_max_adults smallint;
  v_max_children smallint;
  v_room_active boolean;
  v_rate_currency char(3);
  v_rate_active boolean;
  v_available integer;
  v_closed_to_arrival boolean;
  v_closed_to_departure boolean;
  v_min_nights smallint;
  v_max_nights smallint;
  v_stay_date date;
  v_nightly_amount numeric(12,2);
  v_total numeric(12,2) := 0;
  v_nights integer;
  v_reservation_id uuid;
  v_reservation_code text;
  v_existing public.reservations%rowtype;
  v_guest_message text;
  v_updated_inventory_count integer;
begin
  v_guest_id := (select auth.uid());
  if v_guest_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from auth.users u
    where u.id = v_guest_id and u.email_confirmed_at is not null
  ) then
    raise exception 'A verified guest account is required';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_guest_id and p.account_status = 'active'
  ) then
    raise exception 'Guest account is not active';
  end if;

  if p_idempotency_key is null then
    raise exception 'Idempotency key is required';
  end if;

  v_guest_message := left(nullif(trim(coalesce(p_guest_message, '')), ''), 2000);

  select * into v_existing
  from public.reservations
  where guest_id = v_guest_id
    and idempotency_key = p_idempotency_key;

  if found then
    if v_existing.property_id is distinct from p_property_id
       or v_existing.room_type_id is distinct from p_room_type_id
       or v_existing.rate_plan_id is distinct from p_rate_plan_id
       or v_existing.check_in is distinct from p_check_in
       or v_existing.check_out is distinct from p_check_out
       or v_existing.adults is distinct from p_adults
       or v_existing.children is distinct from coalesce(p_children, 0)
       or v_existing.guest_message is distinct from v_guest_message then
      raise exception 'Idempotency key was already used for different reservation details';
    end if;

    return query select v_existing.id, v_existing.reservation_code, v_existing.total_amount, v_existing.currency;
    return;
  end if;

  if p_check_in is null or p_check_out is null
     or p_check_in < current_date or p_check_out <= p_check_in then
    raise exception 'Invalid stay dates';
  end if;

  if p_adults is null or p_adults < 1 or p_children is null or p_children < 0 then
    raise exception 'Invalid guest count';
  end if;

  v_nights := p_check_out - p_check_in;
  if v_nights > 180 or p_adults > 20 or p_children > 20 then
    raise exception 'Stay length or guest count exceeds the booking limits';
  end if;

  select rt.max_adults, rt.max_children, rt.is_active
    into v_max_adults, v_max_children, v_room_active
  from public.room_types rt
  join public.properties p on p.id = rt.property_id
  where rt.id = p_room_type_id
    and rt.property_id = p_property_id
    and p.status = 'active'
    and p.is_published = true;

  if not found or not v_room_active then
    raise exception 'Room type is not available for booking';
  end if;

  if p_adults > v_max_adults or p_children > v_max_children then
    raise exception 'Guest count exceeds room capacity';
  end if;

  select rp.currency, rp.is_active
    into v_rate_currency, v_rate_active
  from public.rate_plans rp
  where rp.id = p_rate_plan_id
    and rp.property_id = p_property_id
    and rp.room_type_id = p_room_type_id;

  if not found or not v_rate_active then
    raise exception 'Rate plan is not available';
  end if;

  for v_stay_date in
    select d::date
    from generate_series(
      p_check_in::timestamp,
      (p_check_out - 1)::timestamp,
      interval '1 day'
    ) as dates(d)
  loop
    select i.quantity_total - i.quantity_reserved,
           i.closed_to_arrival,
           i.min_nights,
           i.max_nights
      into v_available, v_closed_to_arrival, v_min_nights, v_max_nights
    from public.inventory_days i
    where i.room_type_id = p_room_type_id
      and i.stay_date = v_stay_date
    for update;

    if not found then
      raise exception 'Selected room is not available for the full stay';
    end if;

    -- A concurrent retry with the same key may have completed while this call
    -- waited for the inventory row lock. Return its reservation without holding
    -- inventory a second time.
    select * into v_existing
    from public.reservations
    where guest_id = v_guest_id
      and idempotency_key = p_idempotency_key;

    if found then
      if v_existing.property_id is distinct from p_property_id
         or v_existing.room_type_id is distinct from p_room_type_id
         or v_existing.rate_plan_id is distinct from p_rate_plan_id
         or v_existing.check_in is distinct from p_check_in
         or v_existing.check_out is distinct from p_check_out
         or v_existing.adults is distinct from p_adults
         or v_existing.children is distinct from coalesce(p_children, 0)
         or v_existing.guest_message is distinct from v_guest_message then
        raise exception 'Idempotency key was already used for different reservation details';
      end if;

      return query select v_existing.id, v_existing.reservation_code, v_existing.total_amount, v_existing.currency;
      return;
    end if;

    if v_available < 1 then
      raise exception 'Selected room is not available for the full stay';
    end if;

    if v_stay_date = p_check_in and v_closed_to_arrival then
      raise exception 'Arrival is not permitted on the selected check-in date';
    end if;

    if v_stay_date = p_check_in and v_nights < v_min_nights then
      raise exception 'Stay is shorter than the minimum stay requirement';
    end if;

    if v_stay_date = p_check_in and v_max_nights is not null and v_nights > v_max_nights then
      raise exception 'Stay exceeds the maximum stay requirement';
    end if;

    select nr.amount into v_nightly_amount
    from public.nightly_rates nr
    where nr.rate_plan_id = p_rate_plan_id
      and nr.stay_date = v_stay_date;

    if not found then
      raise exception 'A nightly rate is missing for the selected stay';
    end if;

    v_total := v_total + v_nightly_amount;
  end loop;

  select i.closed_to_departure into v_closed_to_departure
  from public.inventory_days i
  where i.room_type_id = p_room_type_id
    and i.stay_date = p_check_out;

  if found and v_closed_to_departure then
    raise exception 'Departure is not permitted on the selected check-out date';
  end if;

  v_reservation_id := gen_random_uuid();
  v_reservation_code := 'ISR-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into public.reservations as inserted_reservation (
    id, reservation_code, guest_id, idempotency_key, property_id, room_type_id, rate_plan_id,
    check_in, check_out, adults, children, currency, subtotal, taxes, fees,
    total_amount, status, hold_expires_at, guest_message
  )
  values (
    v_reservation_id, v_reservation_code, v_guest_id, p_idempotency_key, p_property_id, p_room_type_id, p_rate_plan_id,
    p_check_in, p_check_out, p_adults, p_children, v_rate_currency, v_total, 0, 0,
    v_total, 'awaiting_payment', now() + interval '15 minutes', v_guest_message
  )
  on conflict (guest_id, idempotency_key) do nothing
  returning inserted_reservation.id, inserted_reservation.reservation_code,
            inserted_reservation.total_amount, inserted_reservation.currency
  into v_reservation_id, v_reservation_code, v_total, v_rate_currency;

  if not found then
    select * into v_existing
    from public.reservations
    where guest_id = v_guest_id
      and idempotency_key = p_idempotency_key;

    if not found then
      raise exception 'Idempotent reservation could not be resolved';
    end if;

    if v_existing.property_id is distinct from p_property_id
       or v_existing.room_type_id is distinct from p_room_type_id
       or v_existing.rate_plan_id is distinct from p_rate_plan_id
       or v_existing.check_in is distinct from p_check_in
       or v_existing.check_out is distinct from p_check_out
       or v_existing.adults is distinct from p_adults
       or v_existing.children is distinct from coalesce(p_children, 0)
       or v_existing.guest_message is distinct from v_guest_message then
      raise exception 'Idempotency key was already used for different reservation details';
    end if;

    return query select v_existing.id, v_existing.reservation_code, v_existing.total_amount, v_existing.currency;
    return;
  end if;

  update public.inventory_days
  set quantity_reserved = quantity_reserved + 1
  where room_type_id = p_room_type_id
    and stay_date >= p_check_in
    and stay_date < p_check_out;

  get diagnostics v_updated_inventory_count = row_count;
  if v_updated_inventory_count <> v_nights then
    raise exception 'Inventory reservation reconciliation failed';
  end if;

  insert into public.audit_events (
    actor_user_id, action, target_type, target_id, metadata
  )
  values (
    v_guest_id,
    'reservation_hold_created',
    'reservation',
    v_reservation_id::text,
    jsonb_build_object('check_in', p_check_in, 'check_out', p_check_out, 'total_amount', v_total)
  );

  return query select v_reservation_id, v_reservation_code, v_total, v_rate_currency;
end;
$fn$;

create or replace function public.expire_reservation_holds()
returns integer
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  expired_row record;
  released_count integer := 0;
  updated_inventory_count integer;
  expected_inventory_count integer;
begin
  for expired_row in
    select r.id, r.room_type_id, r.check_in, r.check_out
    from public.reservations r
    where r.status = 'awaiting_payment'
      and r.hold_expires_at is not null
      and r.hold_expires_at <= now()
    order by r.hold_expires_at
    for update skip locked
  loop
    expected_inventory_count := expired_row.check_out - expired_row.check_in;

    update public.inventory_days
    set quantity_reserved = quantity_reserved - 1
    where room_type_id = expired_row.room_type_id
      and stay_date >= expired_row.check_in
      and stay_date < expired_row.check_out
      and quantity_reserved > 0;

    get diagnostics updated_inventory_count = row_count;
    if updated_inventory_count <> expected_inventory_count then
      raise exception 'Inventory hold reconciliation failed for reservation %', expired_row.id;
    end if;

    update public.reservations
    set status = 'cancelled', hold_expires_at = null
    where id = expired_row.id;

    insert into public.audit_events (
      actor_user_id, action, target_type, target_id, metadata
    )
    values (
      null,
      'reservation_hold_expired',
      'reservation',
      expired_row.id::text,
      jsonb_build_object('released_inventory_days', updated_inventory_count)
    );

    released_count := released_count + 1;
  end loop;

  return released_count;
end;
$fn$;

revoke all on function public.create_reservation(uuid, uuid, uuid, date, date, smallint, uuid, smallint, text) from public, anon, authenticated;
grant execute on function public.create_reservation(uuid, uuid, uuid, date, date, smallint, uuid, smallint, text) to authenticated;

revoke all on function public.expire_reservation_holds() from public, anon, authenticated;
grant execute on function public.expire_reservation_holds() to service_role;

create or replace function public.accept_administrator_invitation()
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_user_id uuid;
  v_email text;
  invitation_row public.administrator_invitations%rowtype;
begin
  v_user_id := (select auth.uid());
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select lower(trim(u.email))
    into v_email
  from auth.users u
  where u.id = v_user_id
    and u.email_confirmed_at is not null;

  if not found or v_email is null then
    raise exception 'A verified email address is required';
  end if;

  select * into invitation_row
  from public.administrator_invitations ai
  where ai.email_normalized = v_email
    and ai.accepted_at is null
    and ai.accepted_user_id is null
    and ai.revoked_at is null
    and ai.expires_at > now()
  for update;

  if not found then
    return false;
  end if;

  update public.administrator_invitations
  set accepted_user_id = v_user_id,
      accepted_at = now()
  where id = invitation_row.id;

  insert into public.user_roles (user_id, role, granted_by)
  values (v_user_id, 'administrator', invitation_row.invited_by)
  on conflict (user_id, role) do nothing;

  insert into public.audit_events (
    actor_user_id, action, target_type, target_id, metadata
  )
  values (
    v_user_id,
    'administrator_invitation_accepted',
    'administrator_invitation',
    invitation_row.id::text,
    jsonb_build_object('invited_by', invitation_row.invited_by)
  );

  return true;
end;
$fn$;

create or replace function public.current_user_is_administrator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select private.has_role('administrator');
$fn$;

create or replace function public.current_user_has_admin_aal2()
returns boolean
language sql
stable
security definer
set search_path = ''
as $fn$
  select private.has_admin_aal2();
$fn$;

revoke all on function public.accept_administrator_invitation() from public, anon, authenticated;
grant execute on function public.accept_administrator_invitation() to authenticated;
revoke all on function public.current_user_is_administrator() from public, anon, authenticated;
grant execute on function public.current_user_is_administrator() to authenticated;
revoke all on function public.current_user_has_admin_aal2() from public, anon, authenticated;
grant execute on function public.current_user_has_admin_aal2() to authenticated;

create or replace function public.submit_property_for_review(p_property_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  property_row public.properties%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  select * into property_row
  from public.properties
  where id = p_property_id
  for update;

  if not found then
    raise exception 'Property not found';
  end if;

  if not private.is_verified_user() then
    raise exception 'A verified email address is required';
  end if;

  if not private.can_manage_property_settings(p_property_id) then
    raise exception 'Property owner or manager access required';
  end if;

  if property_row.status not in ('draft', 'rejected') then
    raise exception 'Property is not eligible for submission';
  end if;

  if not exists (
    select 1
    from public.room_types rt
    join public.rate_plans rp on rp.room_type_id = rt.id and rp.property_id = rt.property_id
    join public.nightly_rates nr on nr.rate_plan_id = rp.id
    join public.inventory_days inv on inv.room_type_id = rt.id and inv.stay_date = nr.stay_date
    where rt.property_id = p_property_id
      and rt.is_active
      and rp.is_active
      and nr.stay_date >= current_date
      and inv.quantity_total > inv.quantity_reserved
  ) then
    raise exception 'Add an active room type, rate plan, nightly rate and available inventory before submission';
  end if;

  update public.properties
  set status = 'pending_review',
      is_published = false,
      reviewed_at = null,
      reviewed_by = null,
      verification_note = null
  where id = p_property_id;

  insert into public.audit_events (
    actor_user_id, action, target_type, target_id, metadata
  )
  values (
    (select auth.uid()),
    'property_submitted_for_review',
    'property',
    p_property_id::text,
    jsonb_build_object('organization_id', property_row.organization_id)
  );

  return true;
end;
$fn$;

create or replace function public.review_property_listing(
  p_property_id uuid,
  p_decision text,
  p_decision_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  property_row public.properties%rowtype;
  next_status public.property_status;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if not private.has_admin_aal2() then
    raise exception 'Administrator MFA (AAL2) is required';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;

  select * into property_row
  from public.properties
  where id = p_property_id
  for update;

  if not found then
    raise exception 'Property not found';
  end if;

  if property_row.status <> 'pending_review' then
    raise exception 'Property is not awaiting review';
  end if;

  if p_decision = 'approved' and not exists (
    select 1
    from public.room_types rt
    join public.rate_plans rp on rp.room_type_id = rt.id and rp.property_id = rt.property_id
    join public.nightly_rates nr on nr.rate_plan_id = rp.id
    join public.inventory_days inv on inv.room_type_id = rt.id and inv.stay_date = nr.stay_date
    where rt.property_id = p_property_id
      and rt.is_active
      and rp.is_active
      and nr.stay_date >= current_date
      and inv.quantity_total > inv.quantity_reserved
  ) then
    raise exception 'A bookable room, rate and available inventory are required for approval';
  end if;

  next_status := case when p_decision = 'approved' then 'active'::public.property_status else 'rejected'::public.property_status end;

  update public.properties
  set status = next_status,
      is_published = (p_decision = 'approved'),
      reviewed_at = now(),
      reviewed_by = (select auth.uid()),
      verification_note = left(nullif(trim(coalesce(p_decision_note, '')), ''), 2000)
  where id = p_property_id;

  insert into public.audit_events (
    actor_user_id, action, target_type, target_id, metadata
  )
  values (
    (select auth.uid()),
    case when p_decision = 'approved' then 'property_listing_approved' else 'property_listing_rejected' end,
    'property',
    p_property_id::text,
    jsonb_build_object('decision_note', left(coalesce(p_decision_note, ''), 2000))
  );

  return true;
end;
$fn$;

revoke all on function public.submit_property_for_review(uuid) from public, anon, authenticated;
grant execute on function public.submit_property_for_review(uuid) to authenticated;
revoke all on function public.review_property_listing(uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_property_listing(uuid, text, text) to authenticated;

create or replace function public.search_available_properties(
  p_check_in date,
  p_check_out date,
  p_adults smallint,
  p_children smallint default 0,
  p_city text default null
)
returns table (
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
  currency char(3),
  total_amount numeric,
  available_rooms integer
)
language plpgsql
stable
security definer
set search_path = ''
as $fn$
declare
  v_nights integer;
begin
  if p_check_in is null or p_check_out is null
     or p_check_in < current_date or p_check_out <= p_check_in then
    raise exception 'Invalid stay dates';
  end if;

  if p_adults is null or p_adults < 1 or p_children is null or p_children < 0 then
    raise exception 'Invalid guest count';
  end if;

  v_nights := p_check_out - p_check_in;
  if v_nights > 180 or p_adults > 20 or p_children > 20 then
    raise exception 'Stay length or guest count exceeds the search limits';
  end if;
  if length(coalesce(p_city, '')) > 120 then
    raise exception 'Destination query is too long';
  end if;

  return query
  with stay_dates as (
    select d::date as stay_date
    from generate_series(
      p_check_in::timestamp,
      (p_check_out - 1)::timestamp,
      interval '1 day'
    ) as dates(d)
  ),
  matching_nights as (
    select
      p.id as property_id,
      p.name as property_name,
      p.slug,
      p.property_type,
      p.city,
      p.province,
      p.description,
      rt.id as room_type_id,
      rt.name as room_type_name,
      rp.id as rate_plan_id,
      rp.name as rate_plan_name,
      rp.currency,
      nr.stay_date,
      nr.amount,
      inv.quantity_total - inv.quantity_reserved as available_rooms,
      inv.closed_to_arrival,
      inv.min_nights,
      inv.max_nights
    from public.properties p
    join public.room_types rt on rt.property_id = p.id and rt.is_active
    join public.rate_plans rp on rp.property_id = p.id and rp.room_type_id = rt.id and rp.is_active
    join stay_dates sd on true
    join public.nightly_rates nr on nr.rate_plan_id = rp.id and nr.stay_date = sd.stay_date
    join public.inventory_days inv on inv.room_type_id = rt.id and inv.stay_date = sd.stay_date
    where p.status = 'active'
      and p.is_published
      and rt.max_adults >= p_adults
      and rt.max_children >= p_children
      and (nullif(trim(coalesce(p_city, '')), '') is null or p.city ilike '%' || trim(p_city) || '%' or coalesce(p.province, '') ilike '%' || trim(p_city) || '%' or p.name ilike '%' || trim(p_city) || '%')
      and not exists (
        select 1
        from public.inventory_days departure_day
        where departure_day.room_type_id = rt.id
          and departure_day.stay_date = p_check_out
          and departure_day.closed_to_departure
      )
  )
  select
    mn.property_id,
    mn.property_name,
    mn.slug,
    mn.property_type,
    mn.city,
    mn.province,
    mn.description,
    mn.room_type_id,
    mn.room_type_name,
    mn.rate_plan_id,
    mn.rate_plan_name,
    mn.currency,
    sum(mn.amount)::numeric as total_amount,
    min(mn.available_rooms)::integer as available_rooms
  from matching_nights mn
  group by
    mn.property_id, mn.property_name, mn.slug, mn.property_type, mn.city, mn.province,
    mn.description, mn.room_type_id, mn.room_type_name, mn.rate_plan_id, mn.rate_plan_name, mn.currency
  having count(distinct mn.stay_date) = v_nights
    and min(mn.available_rooms) > 0
    and not bool_or(mn.closed_to_arrival and mn.stay_date = p_check_in)
    and max(case when mn.stay_date = p_check_in then mn.min_nights end) <= v_nights
    and (
      max(case when mn.stay_date = p_check_in then mn.max_nights end) is null
      or max(case when mn.stay_date = p_check_in then mn.max_nights end) >= v_nights
    )
  order by total_amount asc, mn.property_name asc
  limit 100;
end;
$fn$;

revoke all on function public.search_available_properties(date, date, smallint, smallint, text) from public, anon, authenticated;
grant execute on function public.search_available_properties(date, date, smallint, smallint, text) to anon, authenticated;


create or replace function public.upsert_property_calendar(
  p_rate_plan_id uuid,
  p_start_date date,
  p_end_date date,
  p_quantity_total integer,
  p_nightly_amount numeric
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  v_property_id uuid;
  v_room_type_id uuid;
  v_days integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if not private.is_verified_user() then
    raise exception 'Verified email is required';
  end if;

  if p_start_date is null
     or p_end_date is null
     or p_start_date < current_date
     or p_end_date < p_start_date
     or p_end_date - p_start_date + 1 > 180 then
    raise exception 'Invalid availability date range';
  end if;

  if p_quantity_total is null or p_quantity_total < 0 or p_quantity_total > 1000
     or p_nightly_amount is null or p_nightly_amount <= 0
     or p_nightly_amount > 9999999999.99 then
    raise exception 'Invalid inventory quantity or nightly rate';
  end if;

  select rp.property_id, rp.room_type_id
    into v_property_id, v_room_type_id
  from public.rate_plans rp
  join public.properties p on p.id = rp.property_id
  where rp.id = p_rate_plan_id
    and rp.is_active
    and p.status in ('draft', 'rejected', 'active')
    and exists (
      select 1 from public.room_types rt
      where rt.id = rp.room_type_id and rt.is_active
    );

  if not found then
    raise exception 'Rate plan is not available for editing';
  end if;

  if not private.can_manage_property_settings(v_property_id) then
    raise exception 'Property manager access is required';
  end if;

  v_days := p_end_date - p_start_date + 1;

  insert into public.inventory_days (
    room_type_id, stay_date, quantity_total,
    closed_to_arrival, closed_to_departure, min_nights
  )
  select
    v_room_type_id, d::date, p_quantity_total,
    false, false, 1
  from pg_catalog.generate_series(
    p_start_date::timestamp,
    p_end_date::timestamp,
    interval '1 day'
  ) as dates(d)
  on conflict (room_type_id, stay_date)
  do update set
    quantity_total = excluded.quantity_total,
    closed_to_arrival = false,
    closed_to_departure = false,
    min_nights = 1,
    max_nights = null;

  insert into public.nightly_rates (rate_plan_id, stay_date, amount)
  select p_rate_plan_id, d::date, p_nightly_amount
  from pg_catalog.generate_series(
    p_start_date::timestamp,
    p_end_date::timestamp,
    interval '1 day'
  ) as dates(d)
  on conflict (rate_plan_id, stay_date)
  do update set amount = excluded.amount;

  return v_days;
end;
$fn$;

revoke all on function public.upsert_property_calendar(uuid, date, date, integer, numeric) from public, anon, authenticated;
grant execute on function public.upsert_property_calendar(uuid, date, date, integer, numeric) to authenticated;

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
  for select to authenticated using (id = (select auth.uid()) or private.has_admin_aal2());
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy partner_applications_read_own_or_admin on public.partner_applications
  for select to authenticated
  using (user_id = (select auth.uid()) or private.has_admin_aal2());
create policy partner_applications_submit_own on public.partner_applications
  for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'submitted' and private.is_verified_user());

create policy organizations_read_member_or_admin on public.organizations
  for select to authenticated
  using (private.is_org_member(id) or private.has_admin_aal2());
create policy memberships_read_self_or_admin on public.organization_memberships
  for select to authenticated
  using (user_id = (select auth.uid()) or private.has_admin_aal2());

create policy properties_read_published on public.properties
  for select to anon, authenticated
  using ((status = 'active' and is_published = true) or private.can_manage_property(id) or private.has_admin_aal2());
create policy properties_insert_for_org on public.properties
  for insert to authenticated
  with check (private.is_verified_user() and (private.is_org_member(organization_id, 'owner') or private.is_org_member(organization_id, 'manager')));
create policy properties_update_for_org on public.properties
  for update to authenticated
  using (private.can_manage_property_settings(id) and private.is_verified_user() and status in ('draft', 'rejected'))
  with check (private.can_manage_property_settings(id) and private.is_verified_user() and status in ('draft', 'rejected'));

create policy room_types_read_published_or_partner on public.room_types
  for select to anon, authenticated
  using (
    exists (select 1 from public.properties p where p.id = property_id and p.status = 'active' and p.is_published)
    or private.can_manage_property(property_id)
    or private.has_admin_aal2()
  );
create policy room_types_insert_for_partner on public.room_types
  for insert to authenticated
  with check (
    private.can_manage_property_settings(property_id)
    and private.is_verified_user()
    and exists (select 1 from public.properties p where p.id = property_id and p.status in ('draft', 'rejected'))
  );
create policy room_types_update_for_partner on public.room_types
  for update to authenticated
  using (
    private.can_manage_property_settings(property_id)
    and private.is_verified_user()
    and exists (select 1 from public.properties p where p.id = property_id and p.status in ('draft', 'rejected'))
  )
  with check (
    private.can_manage_property_settings(property_id)
    and private.is_verified_user()
    and exists (select 1 from public.properties p where p.id = property_id and p.status in ('draft', 'rejected'))
  );

create policy inventory_manage_for_partner on public.inventory_days
  for all to authenticated
  using (
    private.is_verified_user()
    and (exists (select 1 from public.room_types rt where rt.id = room_type_id and private.can_manage_property_settings(rt.property_id))
    or private.has_admin_aal2())
  )
  with check (
    private.is_verified_user()
    and (exists (select 1 from public.room_types rt where rt.id = room_type_id and private.can_manage_property_settings(rt.property_id))
    or private.has_admin_aal2())
  );

create policy rate_plans_read_published_or_partner on public.rate_plans
  for select to anon, authenticated
  using (
    exists (select 1 from public.properties p where p.id = property_id and p.status = 'active' and p.is_published)
    or private.can_manage_property(property_id)
    or private.has_admin_aal2()
  );
create policy rate_plans_insert_for_partner on public.rate_plans
  for insert to authenticated
  with check (
    private.can_manage_property_settings(property_id)
    and private.is_verified_user()
    and exists (select 1 from public.properties p where p.id = property_id and p.status in ('draft', 'rejected'))
  );
create policy rate_plans_update_for_partner on public.rate_plans
  for update to authenticated
  using (
    private.can_manage_property_settings(property_id)
    and private.is_verified_user()
    and exists (select 1 from public.properties p where p.id = property_id and p.status in ('draft', 'rejected'))
  )
  with check (
    private.can_manage_property_settings(property_id)
    and private.is_verified_user()
    and exists (select 1 from public.properties p where p.id = property_id and p.status in ('draft', 'rejected'))
  );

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
    or private.has_admin_aal2()
  );
create policy nightly_rates_insert_for_partner on public.nightly_rates
  for insert to authenticated
  with check (
    exists (select 1 from public.rate_plans rp where rp.id = rate_plan_id and private.can_manage_property_settings(rp.property_id) and private.is_verified_user())
  );
create policy nightly_rates_update_for_partner on public.nightly_rates
  for update to authenticated
  using (
    exists (select 1 from public.rate_plans rp where rp.id = rate_plan_id and private.can_manage_property_settings(rp.property_id) and private.is_verified_user())
  )
  with check (
    exists (select 1 from public.rate_plans rp where rp.id = rate_plan_id and private.can_manage_property_settings(rp.property_id) and private.is_verified_user())
  );

create policy reservations_read_guest_partner_admin on public.reservations
  for select to authenticated
  using (
    guest_id = (select auth.uid())
    or private.has_admin_aal2()
    or private.can_manage_property(property_id)
  );

create policy payments_read_guest_or_admin on public.payment_records
  for select to authenticated
  using (guest_id = (select auth.uid()) or private.has_admin_aal2());

-- Remove Supabase default public-schema table privileges, then grant only the required columns.
-- No client-side role assignment, partner approval, reservation creation, payment mutation,
-- audit insertion, deletes, inventory reservation-count changes or privileged status changes.
revoke all on all tables in schema public from anon, authenticated;
revoke all on schema private from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
grant execute on function private.has_role(public.app_role) to anon, authenticated;
grant execute on function private.has_admin_aal2() to anon, authenticated;
grant execute on function private.is_verified_user() to anon, authenticated;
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
grant update (name, slug, description, property_type, email, phone, website, country_code, province, city, address_line_1, address_line_2, postal_code, latitude, longitude)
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

-- The Supabase service_role bypasses RLS and is reserved for trusted server-side workflows.
-- Grant it the data-plane privileges required by Edge Functions and administrative jobs.
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter default privileges in schema public
  grant all privileges on tables to service_role;
alter default privileges in schema public
  grant all privileges on sequences to service_role;
alter default privileges in schema public
  grant execute on functions to service_role;
