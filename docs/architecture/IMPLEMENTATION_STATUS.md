# iSleepRight Access-Control Implementation Status

**Working branch:** `review/umo-access-control`  
**Production:** unchanged  
**Status:** architecture documented; runtime authentication and authorization are not yet implemented.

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

The connector does not expose the project's complete Auth provider, email/SMTP, redirect allowlist, CAPTCHA or MFA configuration. Those settings must be inspected in the Supabase dashboard before public authentication is implemented. No database, Auth, Storage, Edge Function, billing or production changes have been made.

## Required implementation sequence

1. Inspect and record the existing Supabase Auth settings: enabled providers, email confirmation, SMTP/delivery, redirect allowlists, rate limits/CAPTCHA and MFA policy.
2. Reconfirm the database baseline immediately before writing migrations. The current read-only inspection found no application schema, migration history, Storage buckets or Edge Functions.
3. Design the initial schema and migration for:
   - an application profile for each new Auth user;
   - trusted assignment of exactly the `guest` role at signup, regardless of browser input or user-editable metadata;
   - client restrictions preventing role-assignment inserts, updates or deletes;
   - partner applications as separate reviewable records;
   - no partner privileges while an application is pending or rejected;
   - an audit trail for approval decisions and privileged actions;
   - row ownership and approved partner/administrator permissions enforced by RLS.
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
