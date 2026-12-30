# iSleepRight

iSleepRight is a South Africa-first accommodation marketplace prototype.

> **Release status:** `main` remains a product preview. Draft PR #3 prepares Supabase authentication, partner/admin workflows, live availability search, reservation holds and guest reservation history, but those changes are not deployed. The database migration and Auth settings have not been applied to the live project. Real reservation confirmation and payments remain disabled. Do not treat illustrative home-page cards as verified listings.

## Architecture

- Supabase Auth owns identity, sessions, email verification and recovery.
- Supabase Postgres stores application data; Row Level Security (RLS) enforces access boundaries.
- Cloudflare hosts the frontend and may run trusted server-side endpoints and integrations.
- Cloudflare D1 is not used for application identity or core application data.
- Public sign-ups receive guest access only. Partner applications do not grant privileges until approved. Administrator access is invitation-only and requires MFA.
- Never trust browser-supplied roles or user-editable metadata for authorization.
- Never expose Supabase secret/service-role credentials in frontend code.

See [the architecture decision](docs/architecture/ARCHITECTURE_DECISION_SUPABASE.md), [Authentication & Access Control](docs/architecture/AUTHENTICATION.md), [Implementation Status](docs/architecture/IMPLEMENTATION_STATUS.md), the [go-live checklist](docs/architecture/GO_LIVE_CHECKLIST.md), and the [first administrator bootstrap procedure](docs/architecture/BOOTSTRAP_FIRST_ADMIN.md).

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
