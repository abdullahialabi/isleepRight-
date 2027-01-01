-- iSleepRight payment lifecycle: idempotent payment events, cancellation and refunds.
-- Payment provider calls remain in trusted Edge Functions; clients cannot mutate payment state.

create table public.payment_webhook_events (
  id bigint generated always as identity primary key,
  provider text not null,
  provider_event_id text not null,
  provider_reference text not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (provider, provider_event_id)
);

create index payment_webhook_events_reference_idx
  on public.payment_webhook_events(provider, provider_reference);

-- A reservation may have only one active or successful payment attempt at a time.
-- Failed/cancelled attempts remain in the audit trail and do not block a retry.
create unique index payment_records_one_active_attempt_per_reservation
  on public.payment_records(reservation_id)
  where status in ('created', 'pending', 'authorized', 'paid', 'partially_refunded');

alter table public.payment_records
  add column refund_reference text unique,
  add column refund_requested_at timestamptz;

alter table public.payment_webhook_events enable row level security;
revoke all on public.payment_webhook_events from public, anon, authenticated;
revoke all on public.payment_records from anon, authenticated;
grant select on public.payment_records to authenticated;

create or replace function public.cancel_unpaid_reservation(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  reservation_row public.reservations%rowtype;
  expected_days integer;
  released_days integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  select * into reservation_row
  from public.reservations
  where id = p_reservation_id
    and guest_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'Reservation not found';
  end if;

  if reservation_row.status = 'cancelled' then
    return true;
  end if;

  if reservation_row.status <> 'awaiting_payment'
     or reservation_row.hold_expires_at is null then
    raise exception 'Only an unpaid reservation hold can be cancelled directly';
  end if;

  expected_days := reservation_row.check_out - reservation_row.check_in;

  update public.inventory_days
  set quantity_reserved = quantity_reserved - 1
  where room_type_id = reservation_row.room_type_id
    and stay_date >= reservation_row.check_in
    and stay_date < reservation_row.check_out
    and quantity_reserved > 0;

  get diagnostics released_days = row_count;
  if released_days <> expected_days then
    raise exception 'Inventory release reconciliation failed';
  end if;

  update public.reservations
  set status = 'cancelled', hold_expires_at = null
  where id = p_reservation_id;

  insert into public.audit_events(actor_user_id, action, target_type, target_id, metadata)
  values ((select auth.uid()), 'reservation_hold_cancelled', 'reservation',
    p_reservation_id::text, jsonb_build_object('released_inventory_days', released_days));

  return true;
end;
$fn$;

revoke all on function public.cancel_unpaid_reservation(uuid) from public, anon, authenticated;
grant execute on function public.cancel_unpaid_reservation(uuid) to authenticated;

create or replace function public.apply_payment_event(
  p_provider text,
  p_provider_event_id text,
  p_provider_reference text,
  p_event_type text,
  p_payload jsonb default '{}'::jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  payment_row public.payment_records%rowtype;
  reservation_row public.reservations%rowtype;
  expected_days integer;
  released_days integer;
begin
  if coalesce(trim(p_provider), '') = ''
     or coalesce(trim(p_provider_event_id), '') = ''
     or coalesce(trim(p_provider_reference), '') = ''
     or p_event_type not in ('payment.succeeded', 'payment.failed', 'refund.succeeded', 'refund.failed') then
    raise exception 'Invalid payment event';
  end if;

  insert into public.payment_webhook_events(
    provider, provider_event_id, provider_reference, event_type, payload
  ) values (
    p_provider, p_provider_event_id, p_provider_reference, p_event_type,
    coalesce(p_payload, '{}'::jsonb)
  ) on conflict (provider, provider_event_id) do nothing;

  if not found then
    return 'duplicate';
  end if;

  select * into payment_row
  from public.payment_records
  where provider = p_provider
    and (provider_reference = p_provider_reference or refund_reference = p_provider_reference)
  for update;

  if not found then
    raise exception 'Payment reference not found';
  end if;

  if p_event_type in ('payment.succeeded', 'payment.failed')
     and payment_row.provider_reference is distinct from p_provider_reference then
    raise exception 'Payment provider reference mismatch';
  end if;
  if p_event_type in ('refund.succeeded', 'refund.failed')
     and payment_row.refund_reference is distinct from p_provider_reference then
    raise exception 'Refund provider reference mismatch';
  end if;

  select * into reservation_row
  from public.reservations
  where id = payment_row.reservation_id
  for update;

  if p_event_type = 'payment.succeeded' then
    if payment_row.status in ('paid', 'partially_refunded', 'refunded') then return 'already_paid'; end if;
    update public.payment_records set status = 'paid', paid_at = now()
      where id = payment_row.id;

    if reservation_row.status = 'awaiting_payment'
       and reservation_row.hold_expires_at > now() then
      update public.reservations
      set status = 'confirmed', hold_expires_at = null
      where id = reservation_row.id;
      insert into public.audit_events(actor_user_id, action, target_type, target_id, metadata)
      values (null, 'reservation_payment_confirmed', 'reservation', reservation_row.id::text,
        jsonb_build_object('payment_id', payment_row.id, 'provider', p_provider));
      return 'confirmed';
    end if;

    insert into public.audit_events(actor_user_id, action, target_type, target_id, metadata)
    values (null, 'payment_received_after_hold_unavailable', 'reservation', reservation_row.id::text,
      jsonb_build_object('payment_id', payment_row.id, 'requires_reconciliation', true));
    return 'requires_reconciliation';
  elsif p_event_type = 'payment.failed' then
    if payment_row.status = 'paid' then return 'already_paid'; end if;
    update public.payment_records set status = 'failed' where id = payment_row.id;
    if reservation_row.status = 'awaiting_payment' then
      expected_days := reservation_row.check_out - reservation_row.check_in;
      update public.inventory_days
      set quantity_reserved = quantity_reserved - 1
      where room_type_id = reservation_row.room_type_id
        and stay_date >= reservation_row.check_in
        and stay_date < reservation_row.check_out
        and quantity_reserved > 0;
      get diagnostics released_days = row_count;
      if released_days <> expected_days then
        raise exception 'Inventory release reconciliation failed';
      end if;
      update public.reservations set status = 'cancelled', hold_expires_at = null
        where id = reservation_row.id;
    end if;
    insert into public.audit_events(actor_user_id, action, target_type, target_id, metadata)
    values (null, 'reservation_payment_failed', 'reservation', reservation_row.id::text,
      jsonb_build_object('payment_id', payment_row.id));
    return 'failed';
  elsif p_event_type = 'refund.succeeded' then
    if payment_row.status = 'refunded' then return 'already_refunded'; end if;
    if reservation_row.status <> 'confirmed' then
      raise exception 'Only a confirmed reservation can be refunded';
    end if;
    expected_days := reservation_row.check_out - reservation_row.check_in;
    update public.inventory_days
    set quantity_reserved = quantity_reserved - 1
    where room_type_id = reservation_row.room_type_id
      and stay_date >= reservation_row.check_in
      and stay_date < reservation_row.check_out
      and quantity_reserved > 0;
    get diagnostics released_days = row_count;
    if released_days <> expected_days then
      raise exception 'Refund inventory release reconciliation failed';
    end if;
    update public.payment_records set status = 'refunded', refunded_at = now()
      where id = payment_row.id;
    update public.reservations set status = 'refunded', hold_expires_at = null
      where id = reservation_row.id;
    insert into public.audit_events(actor_user_id, action, target_type, target_id, metadata)
    values (null, 'reservation_refunded', 'reservation', reservation_row.id::text,
      jsonb_build_object('payment_id', payment_row.id, 'released_inventory_days', released_days));
    return 'refunded';
  else
    insert into public.audit_events(actor_user_id, action, target_type, target_id, metadata)
    values (null, 'reservation_refund_failed', 'reservation', reservation_row.id::text,
      jsonb_build_object('payment_id', payment_row.id));
    return 'refund_failed';
  end if;
end;
$fn$;

revoke all on function public.apply_payment_event(text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_payment_event(text, text, text, text, jsonb) to service_role;
