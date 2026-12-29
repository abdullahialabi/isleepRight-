# iSleepRight

Updated iSleepRight website prototype: navy and gold visual direction, refined responsive homepage, guest booking experience, and provider/admin prototype screens.

## Architecture

- **Supabase Auth + Postgres/RLS** are the single source of truth for identity, application data and authorization.
- **Cloudflare** hosts the frontend and may run trusted server-side endpoints and integrations.
- **Cloudflare D1 is not used** for application identity or core application data.
- Privileged Supabase keys must remain server-side and must never be bundled into the browser.

See [the architecture decision](docs/ARCHITECTURE_DECISION_SUPABASE.md) for security invariants, verified backend state and the implementation sequence.

## Current product status

The current frontend is a product prototype. Listings, prices, ratings and booking confirmation states are illustrative and are not connected to live property inventory, availability, reservations or payments. Provider and administrator screens are also prototypes.

The connected Supabase project has been inspected read-only. It has no application schema or migrations yet. Auth dashboard settings remain unverified; public registration and real customer data collection must not be enabled until that review and the access-control tests are complete.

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
