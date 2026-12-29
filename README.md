# iSleepRight

iSleepRight is a South Africa-first accommodation marketplace prototype.

> **Release status:** the current frontend is a product preview. Authentication, authorization, live inventory, reservations and payments are not yet operational. Do not treat preview screens as secure workspaces or verified accommodation listings.

## Architecture

- Supabase Auth owns identity, sessions, email verification and recovery.
- Supabase Postgres stores application data; Row Level Security (RLS) enforces access boundaries.
- Cloudflare hosts the frontend and may run trusted server-side endpoints and integrations.
- Cloudflare D1 is not used for application identity or core application data.
- Public sign-ups receive guest access only. Partner applications do not grant privileges until approved. Administrator access is invitation-only and requires MFA.
- Never trust browser-supplied roles or user-editable metadata for authorization.
- Never expose Supabase secret/service-role credentials in frontend code.

See [the architecture decision](docs/architecture/ARCHITECTURE_DECISION_SUPABASE.md), [Authentication & Access Control](docs/architecture/AUTHENTICATION.md), and [Implementation Status](docs/architecture/IMPLEMENTATION_STATUS.md).

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

The production build is generated in `dist/` for Cloudflare static hosting.
