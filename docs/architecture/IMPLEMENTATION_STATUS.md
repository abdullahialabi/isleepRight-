# iSleepRight Access-Control Implementation Status

**Working branch:** `review/umo-access-control`  
**Production:** unchanged  
**Status:** architecture documented; runtime authentication and authorization are not yet implemented.

## Confirmed deployment architecture

- Cloudflare serves the existing Vite/React frontend.
- Supabase Auth is the sole identity and session system.
- Supabase Postgres stores application profiles, role assignments, partner applications, invitations and audit events.
- RLS is required on every table exposed through the Supabase Data API.
- Privileged operations must run in trusted server-side code (for example, Supabase Edge Functions), never in browser code.
- No Cloudflare D1 authentication or parallel password/session system is to be introduced.

## Confirmed project reference

The verified Supabase account mapping identifies **Isleepright.com** under the external-client organisation associated with `aanu.theraswift@gmail.com`. Its project reference is:

`ummydvrqtyuqcnbgclrq`

The project is currently **INACTIVE (paused)** on the Free tier. Project metadata is readable, but database operations are unavailable while it is paused. Do not unpause, restore or upgrade the project without explicit approval because restoration or plan changes may have cost or account implications. No database, Auth, Edge Function, billing or production changes have been made.

## Required implementation sequence

1. Obtain explicit approval to restore/unpause project `ummydvrqtyuqcnbgclrq` under the external-client Supabase organisation, then inspect its existing schema and security configuration.
2. Inspect the existing database, migrations, Auth settings, RLS policies, Storage buckets and Edge Functions. Do not assume the project is empty.
3. Create a migration using the Supabase CLI after inspecting the existing schema. The migration must:
   - create an application profile for each new Auth user;
   - assign exactly the `guest` role by trusted database-side provisioning, regardless of browser input or user-editable metadata;
   - prevent clients from inserting, updating or deleting role assignments;
   - create partner applications as separate reviewable records;
   - ensure a pending or rejected application never grants partner access;
   - record approval decisions and privileged actions in an audit trail;
   - enforce row ownership and approved partner/administrator permissions with RLS.
4. Implement partner approval and administrator invitations as trusted, authenticated server-side operations. Verify administrator MFA/AAL2 for sensitive operations.
5. Add the Supabase client to the React application using only the publishable key and public project URL. Keep secret/service-role keys out of Vite variables and browser bundles.
6. Implement sign-up, email confirmation, sign-in, recovery, sign-out, partner application and status screens.
7. Add automated tests for browser-supplied role escalation, user-metadata tampering, cross-user reads/writes, partner organisation isolation, pending partner access, unauthorised approval and MFA-gated administrator actions.
8. Verify the database policies and Supabase security advisors before staging deployment. Production deployment requires a separate release review.

## Current verified repository state

- The current main application is a Vite/React product preview.
- The current booking and payment journey is illustrative; it does not create live bookings or payments.
- No Supabase client dependency or verified Supabase Auth integration is present on the production branch.
- No secure partner or administrator authorization flow has been verified.
- The authentication architecture document describes the intended design; it is not evidence of a deployed security implementation.

## Release gate

Do not enable public registration, accept real partner documents, expose operational partner/admin workspaces or deploy authentication to production until the database schema, RLS policies, Auth settings and trusted privileged workflows have been implemented and tested against the correct iSleepRight Supabase project.
