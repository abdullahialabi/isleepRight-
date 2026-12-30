-- Persist the Paystack checkout URL so retries return the same active session.
-- The URL is only returned to the authenticated guest who owns the reservation.
alter table public.payment_records
  add column if not exists checkout_url text;

comment on column public.payment_records.checkout_url is
  'Provider-hosted checkout URL for the active payment attempt; never a secret key.';
