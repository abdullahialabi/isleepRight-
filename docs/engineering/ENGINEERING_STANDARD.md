# Engineering Standard
Version: 1.0.0
Status: Adopted baseline
Owner: Engineering

## Purpose
Establish one repeatable standard for building, securing, testing, deploying and operating software across independent products and client projects.

The standard is reusable; each product remains independently deployable and independently governed.

## Non-negotiable architecture principles
1. **Separate product boundaries.** Each project has its own production database, auth configuration, credentials, storage, billing, domains, deployment resources and customer data unless a documented architecture decision explicitly says otherwise.
2. **Reuse capabilities, not whole applications.** Share reviewed libraries, templates, workflows and reference implementations. Do not copy an unrelated product's business logic or database schema.
3. **Tenant isolation is enforced server-side.** Never trust a tenant, role, owner or permission supplied only by the browser. Enforce authorization in database policies and trusted server code.
4. **Secure by default.** Least privilege, private storage by default, validated inputs, secret management, rate limits for sensitive flows, and auditable privileged actions.
5. **Explicit lifecycle and ownership.** Every important record has a clear owner, lifecycle, allowed transitions and deletion/retention policy.
6. **Test before promotion.** Build, static checks, unit/integration tests, migration checks and security checks must pass before production deployment.
7. **Observable operations.** Structured logs, actionable errors, health checks, deployment traceability and alerts for critical failures.
8. **Small, reversible changes.** Identify the constraint, verify it, make the smallest safe change, test it, then proceed. Use migrations and rollback plans for production changes.
9. **Document decisions.** Record material architecture choices, assumptions, risks and trade-offs in ADRs.
10. **Human approval gates.** Require explicit approval before production data destruction, cross-tenant boundary changes, credential rotation, payment movement, external communications, or irreversible deployment actions.

## Standard capability modules
These are candidates for versioned shared packages or templates. They must be independently tested and documented before reuse.

| Capability | Shared standard | Project-specific boundary |
|---|---|---|
| Authentication | Session lifecycle, callback handling, secure cookie defaults, MFA patterns | Provider config, domains, users, secrets |
| Identity and access | Role/permission model, policy test patterns | Actual roles and business permissions |
| Tenancy | Tenant resolution and isolation patterns, RLS test harness | Tenant schema and customer data |
| Storage | Private-by-default upload/download patterns, MIME/size validation | Buckets, paths, retention, customer files |
| Audit | Event schema and append-only audit patterns | Business events and retention obligations |
| API | Validation, error envelopes, idempotency and pagination patterns | Product endpoints and workflows |
| Testing | Unit, integration, RLS, migration and end-to-end test templates | Product acceptance scenarios |
| CI/CD | Build/test/deploy workflow templates, environment promotion gates | Project secrets, deployment targets |
| Observability | Structured logging, health checks, alert conventions | Project dashboards and thresholds |

## Required project structure
Adapt to the chosen framework, but preserve clear boundaries:
- `src/` or equivalent application code
- `supabase/migrations/` or equivalent versioned database migrations
- `tests/unit/`, `tests/integration/`, `tests/security/`, `tests/e2e/`
- `docs/architecture/` including architecture overview and ADRs
- `docs/runbooks/` for deployment, incident response and recovery
- `scripts/` for repeatable maintenance tasks
- `.github/workflows/` or equivalent CI/CD definitions

## Definition of done
A feature is not complete merely because code was written or a build passed. It is complete only when:
- requirements and acceptance criteria are traceable;
- authorization and tenant boundaries are tested;
- migrations are safe, ordered and reproducible;
- relevant unit and integration tests pass;
- critical user journeys have end-to-end coverage or a recorded manual verification;
- logs and error states are useful;
- documentation and operational runbooks are updated;
- deployment is confirmed, and post-deployment smoke checks pass.

Report status precisely as: **implemented**, **checks passed**, **merged**, **deployed**, and **end-to-end verified**. These are distinct states.

## Change and release process
1. Clarify expected behaviour and constraints.
2. Inspect the current implementation before changing it.
3. Record risks and affected boundaries.
4. Make a focused branch and a small change.
5. Run the relevant tests and security checks.
6. Review the diff and migration/rollback plan.
7. Merge only after required checks pass.
8. Deploy through the project's approved pipeline.
9. Run smoke tests and record evidence.
10. Close the loop with the requester.

## Security release gates
- No secrets in source control, logs, prompts or client bundles.
- No service-role credentials in browser code.
- RLS enabled and verified on every exposed tenant-scoped table.
- Policies tested for owner, member, unrelated tenant and anonymous access.
- Storage policies align with record-level authorization.
- Security-definer functions have deliberate grants, safe search paths and reviewed call surfaces.
- Privileged operations are server-side and audited.
- Dependency and static security checks run in CI.
- Production migrations are reviewed for locks, backfills, data loss and rollback limitations.

## Versioning
Use semantic versioning for shared modules and this standard:
- MAJOR: breaking security, API or architecture contract changes.
- MINOR: backward-compatible capability additions.
- PATCH: compatible corrections and documentation fixes.

Every consumer project records the standard/package version it adopts and upgrades deliberately.
