# iSleepRight Authentication & Access Control

## Status
Architecture baseline for the first authentication release. This document is not evidence that authentication is implemented or enabled in production.

## Product access model

| Role | Account creation | Initial status | Access |
|---|---|---|---|
| Guest | Public self-registration | Active after verified email | Guest profile, saved stays, own bookings |
| Property partner | Public application / invitation | Pending review until approved | Own partner workspace only after approval |
| Administrator | Invitation only | No public registration | Explicitly assigned administrative permissions; MFA required |

Public registration must never accept a role supplied by the browser. New public sign-ups receive the guest role. A partner application is a separate reviewable record; partner privileges are granted only after an authorised approval action. Administrator access is invitation-only.

## Proposed deployment architecture

- Keep the existing Vite/React frontend hosted on Cloudflare.
- Use Supabase Auth for identity, password handling, email confirmation, password recovery, session issuance and MFA. Do not build a parallel password or session system.
- Use the Supabase Postgres database for application profiles, role assignments, partner applications, invitations and audit events.
- Enable Row Level Security (RLS) on every table exposed through the Supabase Data API. Policies must enforce ownership and role/approval requirements, not merely check that a user is signed in.
- Use a narrowly scoped, security-definer Postgres function or a Supabase Edge Function for privileged workflows such as partner approval, administrator invitations and role grants. Every operation must verify the caller and required MFA assurance server-side. Keep the Supabase secret/service-role key exclusively in trusted server-side secrets; never expose it in Vite/browser code.
- The browser may use only the Supabase publishable key. A publishable key is not a substitute for RLS.
- Use Supabase Auth's email templates and configured SMTP delivery for confirmation, invitation and recovery messages. Configure allowed redirect URLs to the actual iSleepRight domains.
- Use Supabase Auth's session handling. Do not create a second D1 session store or custom password hashing system.
- Require Supabase Auth TOTP MFA for administrators. Sensitive administrative operations must require an elevated MFA assurance level (AAL2), verified server-side.
- Do not treat frontend route hiding as authorization. Every database operation must be protected by RLS, and every privileged Edge Function must validate the caller and permission before acting.

## Core data model

Supabase Auth owns identity records in the `auth.users` schema. Application tables reference `auth.users.id`; do not duplicate passwords or authentication tokens in application tables.

### public.profiles
- id (UUID primary key, references auth.users.id)
- display_name
- phone (optional; collect only when needed)
- account_status (active, suspended, disabled)
- created_at, updated_at

### public.user_roles
- user_id (references auth.users.id)
- role (guest, partner, administrator)
- granted_by (nullable for system-created guest role)
- granted_at
- unique(user_id, role)

Role grants are server-controlled. Do not use client-editable `user_metadata` as an authorization source. Role changes must be performed by a trusted Edge Function or other controlled administrative process. RLS policies should consult a protected role table or trusted server-managed claims.

### public.partner_applications
- id
- user_id (references auth.users.id)
- application_status (draft, submitted, under_review, approved, rejected, suspended)
- submitted_at, reviewed_at, reviewed_by, decision_note
- property and organisation details needed for review

A partner's application status does not itself grant partner privileges. Approval must trigger a trusted role grant and be recorded in the audit trail.

### public.administrator_invitations
- id
- email_normalized
- invited_by
- expires_at
- accepted_user_id, accepted_at, revoked_at
- invitation expiry and creation timestamps

Create invitations and grant administrator privileges only through a trusted server-side workflow. Never expose a public admin-registration endpoint.

### public.audit_events
- id
- actor_user_id
- action, target_type, target_id
- created_at
- minimal metadata

Restrict writes to trusted server-side workflows where appropriate. Never store passwords, access tokens, service-role keys, payment credentials or sensitive document contents.

## Initial user journeys

1. Guest: enter email -> receive a one-time email code -> verify -> access own guest account and bookings. If no account exists, complete the guest profile (first name, last name, date of birth, email, phone, address and emergency contact), verify the email code, then enter the guest home.
2. Partner: register / apply -> confirm email -> submit property application -> pending review -> admin review -> approved partner role -> access only their organisation's workspace and records.
3. Administrator: invitation -> accept and verify email -> enrol TOTP MFA -> sign in with MFA -> access permitted admin functions at AAL2.
4. Recovery: request password reset -> Supabase Auth sends recovery email -> user completes reset -> review/revoke sessions as appropriate.
5. Sign out: use Supabase Auth sign-out and clear the client session.

## Security requirements

- Enable email confirmation for public registration.
- Configure Supabase Auth redirect allowlists narrowly for production and staging domains.
- Configure SMTP before public launch; verify deliverability and email templates.
- Enable CAPTCHA protection and review Supabase Auth rate limits for sign-up, sign-in and recovery.
- Enable RLS on every public-schema table exposed through the Data API. Review SELECT, INSERT, UPDATE and DELETE policies separately.
- An authenticated role alone is not authorization. Policies must check ownership, organisation membership, approval state and role as appropriate.
- For UPDATE policies, use both `USING` and `WITH CHECK` so users cannot reassign ownership fields.
- Do not rely on `user_metadata` / `raw_user_meta_data` for permissions; users can edit it. If JWT claims are used for authorization, keep them in server-managed app metadata and account for token refresh before changes take effect.
- Never expose a Supabase secret/service-role key in frontend source, Vite environment variables or client bundles.
- Ensure Edge Functions validate the caller's JWT and required MFA assurance level before privileged actions.
- Scope partner data by organisation/property membership; changing a record ID must never allow access to another partner's data.
- Keep guest bookings private to their owner, with only the minimum authorised partner/admin access needed to fulfil them.
- Add security headers and a restrictive Content Security Policy compatible with the actual site.
- Log security events without secrets or unnecessary personal data.
- Review POPIA privacy notices, retention, access and deletion processes before collecting real identity or property documents.

## Frontend changes required

- Add guest email-code sign-in and registration, email verification and Account pages using the Supabase client SDK. Keep invitation-only administrator password sign-in, recovery and TOTP MFA separate.
- Implemented: guest email-code sign-in and registration, Supabase session observation, partner application submission/status, partner property/room/rate/inventory workspace, AAL2-gated partner/property review UI, administrator password sign-in and MFA enrollment/challenge, and an administrator invitation Edge Function source.
- The admin invitation Edge Function requires `ALLOWED_ORIGINS`, `SUPABASE_URL`, a publishable/anon key and `SUPABASE_SERVICE_ROLE_KEY` in its server environment. Do not place the service-role key in Vite variables.
- Bootstrap the first administrator through a controlled out-of-band procedure; all subsequent administrator invitations require an existing administrator at AAL2.
- Frontend state is for presentation only; RLS and server-side functions remain the enforcement boundary.
- Use the publishable key only in the browser; all privileged actions go through protected database functions or Edge Functions.

## Release plan

### Phase 0 — foundation (this PR)
The role model, architecture, initial SQL migration, RLS privilege/isolation tests, guest account UI, partner application UI, MFA-gated administrator review UI and invitation Edge Function source are prepared. No production database, Auth configuration or deployment is switched on.

### Phase 1 — inspect and prepare the existing Supabase project
Inspect Auth settings in the correct iSleepRight Supabase organisation, validate the migration and RLS tests on a disposable/staging database, then apply the reviewed migration to the project. Preserve existing data. Confirm redirect URLs, email confirmation, SMTP, CAPTCHA, MFA and rate limits.

### Phase 2 — database and Auth foundation
Create only the missing application tables and migrations. Add profile creation on signup, guest role assignment, partner application records and tested RLS policies. Integrate Supabase Auth registration, login, confirmation, recovery and logout.

### Phase 3 — partner and administrator access
The branch includes partner review through `review_partner_application`, invitation-only administrator onboarding through the `invite-administrator` Edge Function, invitation acceptance, and TOTP MFA setup. Validate these flows in staging, bootstrap the first administrator securely, and deploy the function with its required secrets and origin allowlist. Require AAL2 for sensitive admin actions and verify audit events.

### Phase 4 — frontend integration
Implement the user journeys and remove misleading preview access. Add automated tests for role boundaries, ownership isolation, unverified users, pending partners and MFA-gated admin actions.

### Phase 5 — production hardening
Configure production SMTP, redirect allowlists, CAPTCHA, secrets, backups, monitoring and privacy controls. Test on staging before enabling production registration.

## Acceptance criteria

- A guest cannot create or grant a partner/admin role by changing client input or user metadata.
- Unverified users cannot access protected account functions.
- Pending partners cannot enter the partner workspace.
- Administrators cannot be created through public registration and cannot use sensitive admin functions without MFA/AAL2.
- RLS prevents users from reading or mutating another user's records.
- Partner data is isolated by organisation/property membership.
- Password recovery and logout use Supabase Auth flows.
- All exposed public tables have RLS enabled and tested policies.
- No Supabase secret/service-role key or real user credentials are committed to the repository.

## Important deployment note

The current Cloudflare Worker deployment serves the frontend. Supabase is the authentication and database backend. Do not add Cloudflare D1 for authentication unless the architecture is deliberately reconsidered. Adding login forms to React without Supabase Auth integration and tested RLS policies does not create secure authentication.
