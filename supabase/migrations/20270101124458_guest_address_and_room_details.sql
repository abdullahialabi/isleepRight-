-- UMO guest listing privacy and room-detail projection.
-- Exact property addresses remain private until the signed-in guest has a paid,
-- confirmed reservation. Public room details expose only aggregated sellable bed data.

create or replace function private.get_public_property_location_impl(p_property_id uuid)
returns table(
  suburb text,
  city text,
  province text,
  address_line_1 text,
  address_line_2 text,
  postal_code text,
  latitude numeric,
  longitude numeric,
  hide_exact_address boolean
)
language sql
stable
security definer
set search_path = ''
as $fn$
  select
    p.suburb,
    p.city,
    p.province,
    null::text,
    null::text,
    null::text,
    null::numeric,
    null::numeric,
    true
  from public.properties p
  where p.id = p_property_id
    and p.status = 'active'
    and p.is_published;
$fn$;

revoke all on function private.get_public_property_location_impl(uuid) from public;
grant execute on function private.get_public_property_location_impl(uuid) to anon, authenticated;

create or replace function public.get_confirmed_reservation_property_location(p_reservation_id uuid)
returns table(
  property_name text,
  address_line_1 text,
  address_line_2 text,
  suburb text,
  city text,
  province text,
  postal_code text,
  latitude numeric,
  longitude numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $fn$
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  return query
  select
    p.name,
    p.address_line_1,
    p.address_line_2,
    p.suburb,
    p.city,
    p.province,
    p.postal_code,
    p.latitude,
    p.longitude
  from public.reservations r
  join public.properties p on p.id = r.property_id
  where r.id = p_reservation_id
    and r.guest_id = (select auth.uid())
    and r.status in ('confirmed', 'completed')
    and exists (
      select 1
      from public.payment_records pr
      where pr.reservation_id = r.id
        and pr.guest_id = r.guest_id
        and pr.status = 'paid'
    );
end;
$fn$;

revoke all on function public.get_confirmed_reservation_property_location(uuid) from public, anon, authenticated;
grant execute on function public.get_confirmed_reservation_property_location(uuid) to authenticated;

create or replace function public.get_public_room_details(p_room_type_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $fn$
declare
  result jsonb;
begin
  if p_room_type_id is null then
    raise exception 'Room type is required';
  end if;

  select jsonb_build_object(
    'id', rt.id,
    'name', rt.name,
    'description', rt.description,
    'room_kind', rt.room_kind,
    'room_area_m2', rt.room_area_m2,
    'max_adults', rt.max_adults,
    'max_children', rt.max_children,
    'bathroom_type', rt.bathroom_type,
    'pricing_unit', rt.pricing_unit,
    'gender_policy', rt.gender_policy,
    'locker_arrangements', rt.locker_arrangements,
    'accessibility_notes', rt.accessibility_notes,
    'active_unit_count', (
      select count(*)::integer
      from public.room_units u
      where u.room_type_id = rt.id
        and u.operational_status = 'active'
    ),
    'beds', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'bed_type', grouped.bed_type,
            'bunk_level', grouped.bunk_level,
            'quantity', grouped.quantity,
            'length_cm', grouped.length_cm,
            'width_cm', grouped.width_cm
          )
          order by grouped.bed_type, grouped.bunk_level
        ),
        '[]'::jsonb
      )
      from (
        select
          b.bed_type,
          b.bunk_level,
          count(*)::integer as quantity,
          min(b.length_cm) as length_cm,
          min(b.width_cm) as width_cm
        from public.room_units u
        join public.beds b on b.room_unit_id = u.id
        where u.room_type_id = rt.id
          and u.operational_status = 'active'
          and b.is_sellable
        group by b.bed_type, b.bunk_level
      ) grouped
    )
  )
  into result
  from public.room_types rt
  join public.properties p on p.id = rt.property_id
  where rt.id = p_room_type_id
    and rt.is_active
    and p.status = 'active'
    and p.is_published;

  return result;
end;
$fn$;

revoke all on function public.get_public_room_details(uuid) from public;
grant execute on function public.get_public_room_details(uuid) to anon, authenticated;
