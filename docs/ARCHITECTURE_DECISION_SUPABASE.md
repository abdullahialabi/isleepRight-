# Architecture decision: Supabase is the application identity and data platform

**Status:** Accepted for implementation planning  
**Date:** 2026-12-29  
**Scope:** iSleepRight application architecture

## Decision

iSleepRight uses **Supabase Auth and Supabase Postgres** as the single source of truth for application identity, sessions, application data, and row-level authorization.

Cloudflare remains the frontend hosting and edge/server-side execution platform. Cloudflare Workers may host trusted application endpoints and integrations when needed. **Cloudflare D1 is not an application database or authentication store for iSleepRight.**

The browser may use the Supabase publishable key and the Supabase client with user-scoped sessions. It must never receive the Supabase secret/service-role key or any other privileged server credential.

## Why

The connected Supabase project `Isleepright.com` (project ref `ummydvrqtyuqcnbgclrq`) is the verified backend project for this product. Maintaining parallel identity or application databases in D1 and Supabase would create conflicting ownership, authorization, migration and audit boundaries.

A single identity and data authority gives us one place to enforce:
- guest access to their own profile and reservations;
- property-partner access only to properties and reservations they are authorized to manage;
- invitation-only administrator access with explicit privileged roles;
- server-only handling of payment provider secrets, webhooks and privileged operations.

## Identity and authorization invariants

1. Supabase Auth owns user identity, credential verification, sessions and recovery.
2. The browser never supplies a trusted role. Roles and partner approval state are assigned only by trusted server-side/admin workflows.
3. Public registration, if enabled after the Auth review, creates a guest identity only.
4. Partner applications do not grant partner permissions until an authorized approval workflow records approval.
5. Administrator accounts are invitation-only. Privileged role assignment is never self-service.
6. Postgres Row Level Security is the enforcement boundary for user-accessible data. Application UI checks are not authorization.
7. The Supabase secret/service-role key is restricted to trusted server-side execution and is never embedded in Vite client bundles.
8. Payment confirmation, refunds, payouts, partner approval and other privileged state transitions must be verified server-side and audited.
9. Cloudflare D1 must not duplicate Supabase Auth users, sessions, profiles, properties, reservations or authorization state.

## Deployment responsibilities

| Layer | Responsibility |
|---|---|
| Vite/React frontend | Guest, partner and admin interfaces; no trusted authorization decisions |
| Cloudflare static hosting | Deliver the compiled frontend |
| Cloudflare Workers (when required) | Trusted server-side endpoints, provider integrations, webhook verification and scheduled tasks |
| Supabase Auth | Identity, sessions, email verification and recovery |
| Supabase Postgres + RLS | Application records, relationships, access control and durable state |
| Supabase Storage (when enabled) | Private property/verification documents with scoped access policies |

The current `wrangler.toml` configures static assets only. Do not assume that a Worker API, D1 binding, secrets, or server-side runtime is already deployed.

## Verified backend baseline

Read-only inspection on 2026-12-29 found:
- Supabase project status: active and healthy;
- no application tables in `public`;
- no migration history;
- no deployed Edge Functions;
- no Storage buckets;
- no policies in `public` or `storage`;
- no Auth users.

The connector does not expose the full Auth dashboard configuration. Email provider/SMTP, allowed redirect URLs, confirmation settings, CAPTCHA, MFA and provider toggles remain unverified and must be checked in the Supabase dashboard before real registration is enabled.

## Implementation sequence

1. Complete the Auth dashboard configuration review.
2. Agree the domain model and lifecycle for guests, partner applications, properties, room types, inventory, rates and reservations.
3. Write versioned SQL migrations in the repository; review them before applying.
4. Implement RLS policies and automated positive/negative authorization tests.
5. Configure private Storage buckets and scoped policies only when the document workflow is ready.
6. Implement trusted server-side endpoints for privileged workflows and payment/webhook integrations.
7. Connect the UI to real data behind feature flags or a staging environment.
8. Run security, booking concurrency, payment reconciliation and recovery tests before any production release.

## Supersession

Any earlier iSleepRight proposal that assigns authentication or core application persistence to Cloudflare D1 is superseded by this decision. It must not be used as an implementation specification.
