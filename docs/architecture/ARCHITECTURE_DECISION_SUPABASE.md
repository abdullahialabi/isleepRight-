# iSleepRight architecture decision: one identity and data authority

**Status:** accepted for implementation planning  
**Date:** 2026-12-29

## Decision

Supabase Auth and Supabase Postgres are the single source of truth for application identity, sessions, application data and row-level authorization.

Cloudflare hosts the Vite/React frontend and may run trusted server-side endpoints, integrations and webhooks. Cloudflare D1 is not an application database or authentication store for iSleepRight.

## Why

The verified backend is the Supabase project `Isleepright.com` (`ummydvrqtyuqcnbgclrq`). Parallel identity or application databases would create conflicting ownership, authorization, migration and audit boundaries.

## Security invariants

1. Supabase Auth owns identity, credential verification, sessions and recovery.
2. Browser-supplied roles and user-editable metadata are never authorization sources.
3. Public registration, when enabled, creates guest accounts only.
4. Partner applications grant no partner permissions until an authorized approval workflow.
5. Administrator access is invitation-only and requires MFA.
6. Postgres RLS is the enforcement boundary for user-accessible data.
7. Supabase secret/service-role credentials remain exclusively server-side.
8. Payment confirmation, refunds, payouts, partner approval and other privileged transitions are server-verified and audited.
9. D1 must not duplicate Auth users, sessions, profiles, properties, reservations or authorization state.

## Responsibilities

| Layer | Responsibility |
|---|---|
| Vite/React | Guest, partner and admin interfaces; no trusted authorization decisions |
| Cloudflare static hosting | Deliver the compiled frontend |
| Cloudflare Workers, when required | Trusted endpoints, provider integrations, webhook verification and scheduled tasks |
| Supabase Auth | Identity, sessions, email verification, recovery and MFA |
| Supabase Postgres + RLS | Application records, relationships, access control and durable state |
| Supabase Storage, when enabled | Private property/verification documents with scoped policies |

The current `wrangler.toml` configures static assets only. No Worker API, D1 binding, secrets or server-side runtime is assumed to exist.

## Verified backend baseline

Read-only inspection on 2026-12-29 confirmed that the project is active and healthy, with no application tables, migration history, deployed Edge Functions, Storage buckets, RLS policies or Auth users. The connected Supabase tools do not expose the complete Auth dashboard configuration. Email provider/SMTP, redirect allowlists, confirmation settings, CAPTCHA, MFA and provider toggles remain unverified.

## Implementation sequence

1. Inspect Auth dashboard settings.
2. Confirm the guest, partner, property, inventory, reservation and payment lifecycles.
3. Write versioned SQL migrations in the repository and review them before applying.
4. Implement and test RLS policies.
5. Configure private Storage only when document workflows are ready.
6. Implement trusted server-side workflows and payment/webhook integrations.
7. Connect the UI behind staging or feature flags.
8. Run security, booking-concurrency, payment-reconciliation and recovery tests before production release.

Any earlier proposal assigning authentication or core application persistence to Cloudflare D1 is superseded.
