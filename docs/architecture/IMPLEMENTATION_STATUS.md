# iSleepRight Access-Control Implementation Status

**Working branch:** `review/umo-access-control`  
**Production:** unchanged  
**Status:** architecture documented; initial database migration and privilege tests drafted in this branch; runtime authentication and authorization are not yet implemented.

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

The branch now includes a guest account interface for email/password registration, sign-in, password-reset requests and password updates from a recovery link. It also includes an authenticated partner application form that submits only the applicant's own business details and reads their application status through RLS. The Supabase browser client uses only the public URL and publishable key, reads the current Auth session, and includes sign-out. The `.env.example` file documents the two public variables; no real credentials are committed.

The account and partner application UI are not operational until the database migration is applied after staging validation, the correct Supabase Auth settings are verified, and frontend environment variables are configured. Partner approval UI, administrator invitation/MFA and live booking/payment flows remain future implementation milestones.

## Prepared database work (not applied)

The branch now contains `supabase/migrations/20261229000100_initial_marketplace_foundation.sql` and a pgTAP privilege test at `supabase/tests/20261229000100_marketplace_security.test.sql`. The migration drafts profiles, server-managed roles, partner applications, administrator invitations, organisations/memberships, properties, room types, daily inventory, rate plans, nightly rates, reservations, payment records and audit events. It enables RLS and limits client grants so guests cannot assign roles, partners cannot approve/publish properties or alter reserved inventory, and clients cannot directly mutate reservation/payment state. Partner application decisions use a narrowly scoped database function that requires an administrator role and AAL2. Guest reservation creation uses a database function that locks each inventory night, validates availability and nightly rates, calculates the total on the server, and creates a 15-minute payment hold. A separate service-role-only function releases expired holds with inventory reconciliation checks.

This SQL has **not** been applied to the live Supabase project. It still requires execution against a disposable/staging database, full policy tests, and review of the exact property/partner approval workflow before application to the project. The expiry function also needs a trusted scheduler, and a payment provider/webhook flow must be completed before reservation holds can be confirmed or the marketplace can accept money.

## Required implementation sequence

1. Inspect and record the existing Supabase Auth settings: enabled providers, email confirmation, SMTP/delivery, redirect allowlists, rate limits/CAPTCHA and MFA policy.
2. Reconfirm the database baseline immediately before applying any migration.
3. Validate the prepared migration and pgTAP tests on a disposable/staging database; review the data model and RLS policies before applying them to the project.
4. Implement partner approval and administrator invitations as trusted, authenticated server-side operations. Verify administrator MFA/AAL2 for sensitive operations.
5. Add the Supabase client to the React application using only the publishable key and public project URL. Keep secret/service-role keys out of Vite variables and browser bundles.
6. Implement sign-up, email confirmation, sign-in, recovery, sign-out, partner application and status screens.
7. Add automated tests for browser-supplied role escalation, user-metadata tampering, cross-user reads/writes, partner organisation isolation, pending partner access, unauthorised approval and MFA-gated administrator actions.
8. Verify database policies and Supabase security issues/advisors before staging deployment. Production deployment requires a separate release review.

## Current verified repository state

- The current main application is a Vite/React product preview.
- The current booking and payment journey is illustrative; it does not create live bookings or payments.
- No Supabase client dependency or verified Supabase Auth integration is present on the production branch.
- No secure partner or administrator authorization flow has been verified.
- The authentication architecture document describes the intended design; it is not evidence of a deployed security implementation.

## Release gate

Do not enable public registration, accept real partner documents, expose operational partner/admin workspaces or deploy authentication to production until the database schema, RLS policies, Auth settings and trusted privileged workflows have been implemented and tested against the correct iSleepRight Supabase project.
