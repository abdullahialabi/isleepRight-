# iSleepRight Authentication & Access Control

## Status
Architecture baseline for the first authentication release. This document is not evidence that authentication is implemented or enabled in production.

## Product access model

| Role | Account creation | Initial status | Access |
|---|---|---|---|
| Guest | Public self-registration | Active after verified email | Guest profile, saved stays, own bookings |
| Property partner | Application / invitation | Pending review until approved | Own partner workspace only after approval |
| Administrator | Invitation only | Disabled until invited and enrolled | Explicitly assigned administrative permissions |

Public registration must never accept a role supplied by the browser. The server assigns `guest` to public registrations. Partner access is granted only by an authorised review action. Administrator access is invitation-only and must never be self-selected.

## Proposed deployment architecture

- Keep the existing Vite/React static frontend served by the current Cloudflare Worker.
- Extend the Worker with server-side API routes; do not put authentication secrets in browser code.
- Use Cloudflare D1 for application profiles, partner applications, invitations, sessions metadata and audit events.
- Use a reputable transactional email provider for verification and recovery messages. Provider credentials stay in Worker secrets.
- Use opaque, cryptographically random session tokens in Secure, HttpOnly, SameSite cookies. Store only a hash of each token in D1. Rotate tokens after authentication and privilege changes.
- Passwords must be hashed server-side with a password-hashing algorithm designed for passwords (prefer Argon2id where supported; otherwise use an appropriately configured PBKDF2 implementation). Never store or log plaintext passwords.
- Require TOTP MFA for administrators; recovery codes must be one-time and stored hashed.
- Do not treat frontend route hiding as authorization. Every API endpoint and every record access must enforce authentication, role, approval status and ownership server-side.

## Core data model

### users
- id (opaque UUID, primary key; aligned to verified identity)
- email_normalized (unique)
- password_hash
- email_verified_at
- account_status (active, suspended, disabled)
- created_at, updated_at

### user_roles
- user_id
- role (guest, partner, administrator)
- granted_by (nullable for system-created guest role)
- granted_at
- unique(user_id, role)

Role grants are server-controlled. Do not use client-editable profile metadata as an authorization source.

### sessions
- id
- user_id
- token_hash (unique)
- created_at, expires_at, last_seen_at
- revoked_at
- user_agent_summary (optional; avoid collecting unnecessary data)

### email_verification_tokens / password_reset_tokens
- user_id, token_hash, expires_at, consumed_at
- Tokens are single-use, short-lived and never returned in logs.

### partner_applications
- id, user_id, application_status (draft, submitted, under_review, approved, rejected)
- submitted_at, reviewed_at, reviewed_by, decision_note
- Partner role is granted only when an authorised reviewer approves the application.

### administrator_invitations
- email_normalized, token_hash, expires_at, consumed_at, invited_by
- Invitation acceptance requires verified email and mandatory MFA enrolment.

### audit_events
- id, actor_user_id, action, target_type, target_id, created_at, metadata_minimal
- Append-only to application roles; never store passwords, tokens, payment credentials or sensitive document contents.

## Initial user journeys

1. Guest: register -> verify email -> sign in -> access own guest account.
2. Partner: register / apply -> verify email -> submit property application -> pending review -> admin review -> approved partner access.
3. Administrator: invitation -> verify email -> set password -> enrol TOTP MFA -> access admin console.
4. Recovery: request reset -> generic response regardless of account existence -> single-use expiring link -> change password -> revoke existing sessions.
5. Sign out: revoke current session; provide a revoke-all-sessions action for account security.

## Security requirements

- Rate-limit registration, login, verification resend, password reset and invitation acceptance by IP and account identifier.
- Use generic login and reset responses to reduce account enumeration.
- Validate and normalize email addresses server-side.
- Enforce password length and breached-password protections where available; do not impose arbitrary composition rules.
- Set cookie flags: Secure, HttpOnly, SameSite=Lax or stricter, Path=/; do not expose session tokens to JavaScript.
- Add CSRF protection to state-changing cookie-authenticated requests (Origin checks plus CSRF token where needed).
- Validate inputs and use parameterized SQL.
- Apply least privilege to D1 access and never expose database credentials or privileged API keys in Vite variables.
- Add security headers and a restrictive Content Security Policy compatible with the actual site.
- Do not accept partner/admin role claims from request bodies, query strings, local storage or user-editable metadata.
- Keep guest, partner and administrator records tenant/owner-scoped. A signed-in user must not be able to access another user's records by changing an ID.
- Log security events without secrets or unnecessary personal data.

## Frontend changes required

- Add dedicated Register, Sign in, Verify email, Forgot password, Reset password and Account pages.
- Add partner application status and approved partner workspace entry.
- Replace the current public `provider` and `admin` preview navigation with authenticated entry points. Keep previews clearly labelled and inaccessible as operational workspaces until authorization exists.
- Add a central auth state provider that reads session state from the server; frontend state is for presentation only.
- Add server-authorized guards for every protected API and data operation.

## Release plan

### Phase 0 — foundation (this PR)
Document the role model, security boundaries, data model and release sequence. No production auth is switched on.

### Phase 1 — backend foundation
Implement Worker API routing, D1 migrations, registration, password hashing, email verification, login, logout, session rotation and rate limiting. Add automated tests before enabling public registration.

### Phase 2 — partner and administrator access
Implement partner applications/review, invitation-only admin creation, mandatory TOTP MFA, recovery codes, role grants and audit events.

### Phase 3 — frontend integration
Implement the user journeys and remove misleading preview access. Add end-to-end tests for role boundaries and ownership isolation.

### Phase 4 — production hardening
Configure production email, secrets, backups, monitoring, security headers, abuse controls and incident/recovery procedures. Test on a staging hostname before enabling production.

## Acceptance criteria

- A guest cannot create or grant a partner/admin role by changing client input.
- Unverified users cannot access protected account functions.
- Pending partners cannot enter the partner workspace.
- Administrators cannot be created through public registration and cannot use admin functions without MFA.
- Users cannot read or mutate another user's records.
- Logout and password reset revoke sessions according to the session policy.
- Rate limits and generic responses protect sensitive authentication endpoints.
- Automated tests cover authentication, authorization, session expiry, CSRF and IDOR/ownership cases.
- No production secrets or real user credentials are committed to the repository.

## Important deployment note

The current `wrangler.toml` configures static assets only. Adding authentication requires a Worker server entry point, D1 database binding/migrations, production secrets and an email delivery integration. Do not assume that adding login forms to React creates secure authentication.
