# iSleepRight

Updated iSleepRight website prototype: navy and gold visual direction, responsive homepage, guest booking experience, and provider/admin preview screens.

> **Release status:** this repository currently contains a product preview. Authentication, authorization, live inventory, bookings and payments are not yet verified as operational. Do not treat preview screens as secure workspaces.

## Architecture

- Cloudflare hosts the existing Vite/React frontend.
- Supabase Auth owns identity, password handling, email confirmation, recovery, sessions and MFA.
- Supabase Postgres stores application data and role assignments.
- RLS enforces row-level ownership and role/approval boundaries.
- Public sign-ups receive only the `guest` role. Partner applications are separate reviewable records. Partner privileges are granted only by an authorized approval action. Administrator access is invitation-only.
- Never accept browser-supplied roles or use user-editable metadata for authorization.
- Never expose Supabase secret/service-role keys in frontend code.
- Do not introduce Cloudflare D1 for authentication.

See [Authentication & Access Control](docs/architecture/AUTHENTICATION.md) and [Implementation Status](docs/architecture/IMPLEMENTATION_STATUS.md).

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The production build is generated in `dist/` for Cloudflare's static asset deployment.
