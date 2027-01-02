# New Project Bootstrap
Version: 1.0.0
Use with ../ENGINEERING_STANDARD.md.

## 1. Project identity and isolation
Before implementation, record:
- product name, owner and purpose;
- repository and deployment target;
- environment names and domains;
- dedicated database/project and region;
- authentication provider and callback URLs;
- secret owner and secret storage;
- storage buckets and retention;
- billing owner and account;
- data classification and compliance constraints;
- external integrations and data processors.

Never reuse another project's production credentials, database, storage bucket, billing account or customer data by convenience.

## 2. Architecture decisions
Create:
- `docs/architecture/OVERVIEW.md`
- `docs/architecture/decisions/0001-platform-baseline.md`
- `docs/runbooks/DEPLOYMENT.md`
- `docs/runbooks/INCIDENT-RESPONSE.md`

Document frontend, backend, database, auth, tenancy, storage, background jobs, integrations, deployment and trust boundaries.

## 3. Foundation checklist
- [ ] Authentication and session lifecycle
- [ ] User profile and account lifecycle
- [ ] Organisation/tenant model, if applicable
- [ ] Roles and permissions
- [ ] Server-side authorization
- [ ] RLS / tenant isolation tests, if using Postgres/Supabase
- [ ] Private storage and upload validation
- [ ] Audit event model
- [ ] Input validation and consistent error handling
- [ ] Rate limiting and abuse controls for sensitive endpoints
- [ ] Unit, integration, security and end-to-end test harness
- [ ] CI build and test pipeline
- [ ] Controlled deployment pipeline
- [ ] Structured logs, health checks and alerts
- [ ] Backup, restore and incident runbooks

## 4. Build sequence
1. Establish repository, environments and secret boundaries.
2. Build and test auth and identity.
3. Build tenant model and authorization before tenant-scoped product features.
4. Add storage and audit infrastructure.
5. Add API conventions and validation.
6. Add CI, security tests and deployment gates.
7. Implement product-specific workflows.
8. Run acceptance tests and controlled production release.

## 5. Reuse policy
Prefer, in order:
1. A maintained, versioned shared package with tests and clear compatibility.
2. A project bootstrap template for repeatable scaffolding.
3. A documented reference implementation with explicit adaptation steps.

Do not copy-paste large folders or share runtime databases between products. Avoid a single central service becoming a dependency for every product unless the business explicitly needs that operational coupling.

## 6. Project acceptance record
At project start, complete:
- Standard version adopted:
- Shared package/template versions:
- Project-specific deviations and ADRs:
- Security owner:
- Production approver:
- Backup/restore verification:
- Release verification evidence:
