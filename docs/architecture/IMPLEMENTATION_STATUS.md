# iSleepRight Access-Control Implementation Status

**Working branch:** `review/umo-access-control`  
**Production:** unchanged  
**Status:** repository implementation prepared; production Auth, database, Storage and payment services remain unconfigured.

## Confirmed deployment architecture

- Cloudflare serves the existing Vite/React frontend.
- Supabase Auth is the intended identity and session system.
- Supabase Postgres will store application profiles, role assignments, partner applications, invitations and audit events.
- RLS is required on every table exposed through the Supabase Data API.
- Privileged operations must run in trusted server-side code (for example, Supabase Edge Functions), never in browser code.
- No Cloudflare D1 authentication or parallel password/session system is to be introduced.

## Confirmed project reference and live database inspection

The verified Supabase account mapping identifies **Isleepright.com** under the external-client organisation associated with `aanu.theraswift@gmail.com`. Its project reference is:

`ummydvrqtyuqcnbgclrq`

The project is **ACTIVE_HEALTHY** on the Free tier in `eu-west-1`. The earlier paused/inactive status recorded in this document was incorrect.

Read-only inspection on 2026-12-29 established:

- No application tables exist in the `public` schema.
- The Supabase migration history is empty.
- No Supabase Edge Functions are deployed.
- No Storage buckets exist.
- No RLS policies exist on `public` or `storage` objects.
- The Auth system schema is present; `auth.users` currently contains zero user rows.

The connector does not expose the project's complete Auth provider, email/SMTP, redirect allowlist, CAPTCHA or MFA configuration. The currently open browser dashboard is signed into a different organisation context, so it is not safe to infer iSleepRight's settings from that page. Those settings must be inspected in the correct Supabase organisation before public authentication is implemented. No database, Auth, Storage, Edge Function, billing or production changes have been made.

## Prepared application work

The branch now includes a guest account interface for email/password registration, sign-in, password-reset requests and password updates from a recovery link, plus a read-only My Bookings page scoped to the signed-in guest. It also includes live availability search through a public, server-side search RPC; an authenticated partner application form; a partner property workspace for draft listings, room types, rate plans, nightly rates and inventory; an AAL2-protected administrator workspace for partner and property review; an administrator invitation Edge Function; invitation acceptance; and an administrator TOTP enrollment/challenge/verification flow. The Supabase browser client uses only the public URL and publishable key, reads the current Auth session, and includes sign-out. The `.env.example` file documents the two public variables; no real credentials are committed.

These flows are repository implementations only. They are not operational until the database migration is applied after staging validation, the correct Supabase Auth settings are verified, frontend environment variables are configured, the invitation Edge Function is deployed with its server-side secrets and origin allowlist, and an initial administrator is bootstrapped securely. The hold-expiry scheduler migration is prepared but not applied to the live project. The branch now includes guest reservation creation from live search, stable idempotency keys, unpaid-hold cancellation, a server-side payment event ledger, idempotent payment confirmation/failure/refund transitions, and a mock-only payment gateway Edge Function. The mock gateway is deliberately blocked in production. A real provider adapter, signed provider webhook verification, provider reconciliation and real refund execution remain outstanding; partner inventory and production configuration are also required.

## Prepared database work (not applied)

The branch now contains `supabase/migrations/20261229000100_initial_marketplace_foundation.sql` and a pgTAP privilege test at `supabase/tests/20261229000100_marketplace_security.test.sql`. The migration drafts profiles, server-managed roles, partner applications, administrator invitations, organisations/memberships, properties, room types, daily inventory, rate plans, nightly rates, reservations, payment records and audit events. It enables RLS and limits client grants so guests cannot assign roles, partners cannot approve/publish properties or alter reserved inventory, and clients cannot directly mutate reservation/payment state. Partner application decisions use a narrowly scoped database function that requires an administrator role and AAL2. Property owners/managers can submit listings only after configuring at least one active room, rate plan, nightly rate and available inventory. Administrators approve or reject listings through an AAL2-gated function; approved listings are published, while active listing details cannot be edited directly without review. Guest availability search exposes only approved properties and matching room/rate options, while inventory remains inaccessible through direct anonymous table reads. A partner calendar RPC writes inventory and nightly rates atomically, is restricted to verified owners/managers, preserves reserved counts, and supports availability/price updates after publication while room and rate-plan structure remains locked. Guest reservation creation is prepared as a database function that locks each inventory night, validates availability and nightly rates, calculates the total on the server, uses a guest-scoped idempotency key to prevent duplicate holds on retries, and creates a 15-minute payment hold; the guest UI does not yet create reservations or accept payment. A separate service-role-only function releases expired holds with inventory reconciliation checks, and a versioned `pg_cron` migration schedules that function every minute. The scheduler is repository code only and has not been applied to the live project.

This SQL has **not** been applied to the live Supabase project. It still requires execution against a disposable/staging database, full policy tests, and review of the exact property/partner approval workflow before application to the project. The expiry scheduler is now prepared in `supabase/migrations/20261229000101_reservation_hold_scheduler.sql`; it still requires local CI verification and later application to the project. A payment provider/webhook flow must be completed before reservation holds can be confirmed or the marketplace can accept money. The live search and booking RPCs are repository code only until the reviewed migration is applied and real partner inventory is entered. Property photos/documents and room-type changes for already-published listings still need a controlled review workflow.

## Required implementation sequence

1. Inspect and record the existing Supabase Auth settings: enabled providers, email confirmation, SMTP/delivery, redirect allowlists, rate limits/CAPTCHA and MFA policy.
2. Reconfirm the database baseline immediately before applying any migration.
3. Validate the prepared migration and pgTAP tests on a disposable/staging database; review the data model and RLS policies before applying them to the project.
4. Bootstrap the first administrator through a controlled, documented out-of-band process; deploy the administrator invitation Edge Function with server-side secrets and an explicit origin allowlist.
5. Configure Auth email confirmation, SMTP/delivery, redirects, CAPTCHA/rate limits and MFA policy in the correct Supabase project.
6. Deploy the hold-expiry scheduler and complete payment-provider/webhook handling before enabling live reservations.
7. Connect verified property inventory and live guest booking screens; run concurrency, payment reconciliation, refunds, cancellation and recovery tests.
8. Verify database policies and Supabase security issues/advisors before staging deployment. Production deployment requires a separate release review.

## Current verified repository state

- The current main application is a Vite/React product preview.
- The live verified-property search can now create a real database reservation hold from the guest checkout screen. Payment simulation is available only when the dedicated non-production mock gateway is explicitly enabled; no real payments can be taken by this branch.
- No Supabase client dependency or verified Supabase Auth integration is present on the production branch.
- No secure partner or administrator authorization flow has been verified.
- The authentication architecture document describes the intended design; it is not evidence of a deployed security implementation.

## Release gate

Do not enable public registration, accept real partner documents, expose operational partner/admin workspaces or deploy authentication to production until the database schema, RLS policies, Auth settings and trusted privileged workflows have been implemented and tested against the correct iSleepRight Supabase project.
