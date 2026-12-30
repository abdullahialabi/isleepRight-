# iSleepRight

iSleepRight is a South Africa-first accommodation marketplace.

> **Production status:** The frontend is deployed at [https://isleepright.abdulmercury.workers.dev](https://isleepright.abdulmercury.workers.dev), and the dedicated Supabase production database is initialized. Guest accounts, partner workflows, live availability, reservation holds and cancellation are implemented. Real payment collection is **not enabled**. The first administrator and production Auth redirect configuration still need to be completed. Illustrative homepage cards are not verified accommodation listings.


## Public and administrator domains

The intended public domain is `https://isleepright.com`; `www.isleepright.com` redirects to it. The administrator entry point is `https://admin.isleepright.com`, separated from the guest platform. Administrator authorization remains enforced by Supabase role and AAL2 checks, not by the hostname.

Custom-domain activation depends on the Cloudflare zone being Active and verified. See [the custom-domain cutover runbook](docs/operations/CUSTOM_DOMAIN_CUTOVER.md) before changing DNS. Preserve existing mail records during the website cutover.

## Architecture

- Supabase Auth owns identity, sessions, email verification and recovery.
- Supabase Postgres stores application data; Row Level Security (RLS) enforces access boundaries.
- Cloudflare Workers serves the frontend.
- Supabase Edge Functions handle privileged server-side workflows.
- Cloudflare D1 is not used for application identity or core application data.
- Public sign-ups receive guest access only. Partner applications do not grant privileges until approved. Administrator access is invitation-only and requires MFA.
- Never trust browser-supplied roles or user-editable metadata for authorization.
- Never expose Supabase secret/service-role credentials in frontend code.

## Production services

- Frontend: https://isleepright.abdulmercury.workers.dev
- Supabase project: `ummydvrqtyuqcnbgclrq` (Isleepright.com, eu-west-1)
- Edge Functions: `payment-gateway` and `invite-administrator`
- Database: marketplace schema, RLS, service-role grants and reservation hold expiry scheduler applied.

## Remaining before public bookings

1. Set the Supabase Auth Site URL and redirect allowlist to the production Worker URL.
2. Configure production email delivery and enable TOTP MFA.
3. Bootstrap the first administrator for the intended verified email using [the controlled procedure](docs/architecture/BOOTSTRAP_FIRST_ADMIN.md).
4. Add real accommodation providers, room types, rates, inventory and verified property content.
5. Implement and configure a real payment provider (e.g. Paystack) with signed webhooks, reconciliation and refunds. The production mock gateway is disabled and no real payments can be taken.

See [the architecture decision](docs/architecture/ARCHITECTURE_DECISION_SUPABASE.md), [Authentication & Access Control](docs/architecture/AUTHENTICATION.md), [Implementation Status](docs/architecture/IMPLEMENTATION_STATUS.md), [the go-live checklist](docs/architecture/GO_LIVE_CHECKLIST.md), and [payment lifecycle](docs/architecture/PAYMENT_LIFECYCLE.md).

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
