# iSleepRight Production Implementation Status

**Production frontend:** https://isleepright.abdulmercury.workers.dev  
**Cloudflare Worker:** `isleepright`  
**Production Supabase project:** `ummydvrqtyuqcnbgclrq` (Isleepright.com, `eu-west-1`)  
**Release state:** frontend deployed; database foundation applied; payment collection intentionally disabled.

## Deployed architecture

- Cloudflare Workers serves the Vite/React frontend.
- Supabase Auth owns identity, sessions, email verification and recovery.
- Supabase Postgres is the source of truth for profiles, roles, partner applications, organisations, properties, availability, reservations and payment state.
- Row Level Security is enabled on all 15 public application tables.
- Trusted server-side Edge Functions use the Supabase service role; browser code uses only the public publishable key.
- Cloudflare D1 is not used for application identity or core application data.

## Production database

The following migrations are applied to the verified Isleepright.com project:

1. `initial_marketplace_foundation`
2. `reservation_hold_scheduler`
3. `payment_lifecycle`
4. `service_role_data_access`

The service-role correction was required because the production project did not automatically grant the trusted server role table privileges. The corrective migration grants the service role access to the public data plane and sets matching default privileges for future public tables, sequences and functions. Browser roles remain restricted by explicit grants and RLS.

The `isleepright-expire-reservation-holds` pg_cron job is installed and scheduled every minute.

Production was initially empty. The payment lifecycle pgTAP test was run against the production schema inside a transaction: all 8 assertions passed, and the transaction rolled back. Reservations, payment records and organisations remain at zero rows. No test bookings or invented properties were left in production.

## Deployed Edge Functions

- `payment-gateway` — deployed with JWT verification. It is a mock-only adapter and is deliberately disabled in production. It cannot collect or refund real money.
- `invite-administrator` — deployed with JWT verification and an AAL2 administrator check.
- Both functions allow the production Worker origin and can be extended with additional exact HTTPS origins through `ALLOWED_ORIGINS`.

## Guest and partner capabilities

- Email/password sign-up, sign-in, recovery and sign-out UI.
- Guest booking history.
- Public availability search for published properties.
- Partner application and partner workspace.
- Draft property, room type, rate plan, nightly rate and inventory workflows.
- AAL2-gated property/partner review and administrator invitation.
- Atomic 15-minute reservation holds, guest-scoped idempotency, unpaid-hold cancellation and inventory release.
- Payment event ledger with idempotent success/failure/refund state transitions.

## Remaining operational setup

1. In the Supabase Auth URL Configuration, set the Site URL to `https://isleepright.abdulmercury.workers.dev` and add that exact origin (and its required callback paths) to the redirect allowlist.
2. Verify email/password sign-in, production SMTP delivery, email confirmation and password recovery.
3. Enable TOTP MFA and bootstrap the first administrator for the intended verified email using [BOOTSTRAP_FIRST_ADMIN.md](./BOOTSTRAP_FIRST_ADMIN.md). The project currently has no Auth users; do not grant the role to an unverified or unintended account.
4. Add real accommodation providers, property content, room types, rates, inventory and photographs. Homepage preview cards are illustrative and must not be represented as verified inventory.
5. Implement a real payment provider adapter (e.g. Paystack), server-side checkout initialization, raw-body webhook signature verification, provider reconciliation and real refunds. Add provider credentials only as Supabase Edge Function secrets. No payment keys are configured.
6. Complete end-to-end sign-up, partner approval, property publication, live search, hold/cancel and payment tests before accepting public bookings.

## Security advisor notes

The Supabase security advisor reports informational RLS-enabled/no-policy findings for `administrator_invitations`, `audit_events`, `payment_webhook_events` and `user_roles`. These tables intentionally have no browser policies and are not directly accessible to anon/authenticated clients. It also reports SECURITY DEFINER RPCs exposed to the specific roles required by their workflows; the functions enforce their own authentication, ownership, role and/or AAL2 checks. Performance advisor findings include unindexed foreign keys; review and add indexes as production data volume grows.

## CI status

The production frontend build and Cloudflare deployment succeeded. Edge Function type checks succeeded. The marketplace, RLS, reservation-hold and property-review pgTAP suites passed in earlier CI runs. Some later GitHub database-test jobs stalled during local Supabase startup; the corrected payment lifecycle suite was independently executed against production in a rollback transaction and passed all 8 assertions.

## Payment boundary

The production payment function refuses mock mode unless the environment is explicitly `development`, `staging` or `test` and both mock flags are enabled. No production payment provider is connected. Do not accept real bookings or money until a provider integration and its verified webhook path are complete.
