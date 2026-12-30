# iSleepRight payment lifecycle

## Implemented on the review branch

The guest journey now supports:

1. Search published inventory and rates.
2. Create an atomic, guest-owned 15-minute reservation hold using the database RPC.
3. Keep the idempotency key stable across retries in the checkout session.
4. Create a payment attempt through the authenticated `payment-gateway` Edge Function.
5. Process payment success/failure through a service-role-only database function and an idempotent provider-event ledger.
6. Confirm a reservation only when payment succeeds before the hold expires.
7. Release inventory after payment failure or guest cancellation of an unpaid hold.
8. Process a refundable cancellation event, mark the reservation refunded and release inventory.

The payment event processor also records late successful payments after a hold has expired as requiring reconciliation; it does not silently confirm a room that may have been sold again.

## Mock gateway restrictions

The current Edge Function is a **test adapter only**. It does not collect money and must never be enabled in production. It requires all of:

- `PAYMENT_MODE=mock`
- `ALLOW_MOCK_PAYMENTS=true`
- `APP_ENV` explicitly set to one of `development`, `staging` or `test`
- The Edge Function deployed only to an isolated staging/test Supabase project

The UI labels the test success, failure and refund actions as simulations. Mock refund success is not a real refund.

## Remaining provider integration

No Paystack API key is required to test the database lifecycle. Before accepting real payments, implement and review a provider adapter that:

- Initiates checkout server-side using the reservation's server-calculated amount and currency.
- Stores the provider's authoritative transaction reference.
- Verifies webhook signatures against the raw request body and provider secret.
- Maps verified provider events to `apply_payment_event` with stable provider event IDs.
- Reconciles payment status with the provider API, including late payments and timeouts.
- Initiates refunds with the provider and only releases confirmed inventory after verified refund success.
- Handles duplicate, delayed, out-of-order and contradictory provider events safely.

Keep all provider secrets in Supabase Edge Function secrets. Never expose them in Vite variables, browser code, GitHub source, or chat messages.

## Release gates

- Run local Supabase migrations and the complete pgTAP suite.
- Test concurrent attempts for the final available room.
- Test duplicate checkout requests and duplicate/out-of-order provider events.
- Test payment success before expiry, after expiry, failure, cancellation, refund success and refund failure.
- Confirm the hold-expiry cron job is active in staging.
- Verify correct Supabase project/account and staging domain.
- Do not apply migrations to production, enable a real provider, merge or deploy without explicit release approval.
