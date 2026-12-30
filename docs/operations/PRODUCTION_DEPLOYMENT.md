# iSleepRight production deployment

## Deployment ownership

GitHub repository `abdullahialabi/isleepRight-` is the source of truth.

- Frontend: `.github/workflows/build.yml` builds Vite and deploys the Worker using Wrangler to Cloudflare.
- Database and backend: `.github/workflows/supabase-production.yml` applies versioned SQL migrations and deploys the three tracked Supabase Edge Functions.
- Pull-request validation: `database-tests.yml` runs the local database/pgTAP suite; `edge-functions.yml` type-checks the functions.
- Production backend deployments use the GitHub Environment named `production`. Configure required reviewers on that environment so a human approves each production database/function deployment. Do not remove this gate for convenience.

## One-time GitHub setup

Open the repository Settings.

### 1. Create the production environment

Go to **Settings → Environments → New environment**, name it exactly `production`.

Configure **Required reviewers** and add the project owner/maintainer. Enable **Prevent self-review** if available. The workflow waits at this environment gate before it can access production secrets or change Supabase.

### 2. Add environment secrets

Under **Settings → Environments → production → Environment secrets**, add:

- `SUPABASE_ACCESS_TOKEN`: a Supabase personal access token with access to the Blue Eagle Corp organization/project.
- `SUPABASE_DB_URL`: the iSleepRight production Postgres connection URI, obtained from Supabase Dashboard → Connect → Session pooler (or direct connection if the runner can reach it). It must target project `ummydvrqtyuqcnbgclrq`. Include the database password in this secret only; never commit it.

The workflow checks that the URI contains the expected project host before it runs migrations.

### 3. Existing Cloudflare credentials

The frontend workflow already completed a production deployment successfully on the Guest Login merge commit. Its existing repository secrets are:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Do not replace them unless the Cloudflare deployment workflow reports an authentication error. The token should have only the Worker deployment permissions needed for this account.

## Current launch-readiness audit

The live backend has the following verified foundations:

- Partner applications are reviewed by an administrator before an organisation and owner membership are created.
- Property drafts must be submitted for review; publication is performed by the administrator review RPC and requires AAL2.
- Guests create reservations through the server-side reservation RPC, which locks inventory rows and creates a 15-minute hold.
- A scheduled database job expires unpaid holds and releases reserved inventory.
- Payment state changes are restricted to the trusted service role and are idempotent by provider event ID.

The following items remain launch blockers or require operational setup:

- Paystack checkout, server-side transaction verification and a signed webhook receiver are implemented in the repository. They remain inactive until `PAYSTACK_SECRET_KEY` and `PAYSTACK_WEBHOOK_SECRET` are configured as Supabase Edge Function secrets, the webhook URL is registered in Paystack, and test transactions pass end to end. Production mock payments remain disabled.
- The webhook endpoint is `https://ummydvrqtyuqcnbgclrq.supabase.co/functions/v1/paystack-webhook`. It requires no user JWT because it authenticates requests using Paystack's webhook signature; do not remove signature verification.
- Configure Supabase Edge Function secrets `PAYSTACK_SECRET_KEY` and `PAYSTACK_WEBHOOK_SECRET` using the matching Paystack mode. Never put either secret in GitHub source, browser code, or chat. Test mode keys/secrets must be used for sandbox tests before switching to live credentials.
- Marketplace vendor settlement is not yet implemented. Before accepting paid bookings, onboard and verify each property's settlement account, define the platform commission and fee bearer, and implement provider-supported subaccount/split settlement or an explicitly controlled payout ledger. Do not represent payment collection as automatic property-owner settlement.
- The currently discussed UMO Paystack merchant account is Nigerian. Its default transaction currency is NGN; USD requires explicit activation. It cannot be used to charge ZAR merely because the customer is in South Africa. The Paystack function defaults `PAYSTACK_ALLOWED_CURRENCIES` to `NGN`; add `USD` only after confirming USD is enabled for that merchant. ZAR reservations must remain unavailable through this Nigerian account until iSleepRight has a South African payment provider or a separately approved, transparent currency-conversion design.
- A separate South African Paystack merchant account could support ZAR and Paystack subaccount splits, but only if the merchant entity qualifies in South Africa and the account is activated. Paystack's South African integration supports subaccounts for marketplace partner settlements. The current Nigerian credentials must not be reused for ZAR. If a South African merchant account is approved, configure its own credentials and set `PAYSTACK_ALLOWED_CURRENCIES=ZAR`; do not mix credentials or settlement accounts across countries.
- Supabase SMTP delivery and email confirmation must be tested with real mailboxes.
- Enable leaked-password protection in Supabase Auth before public launch.
- Configure the GitHub `production` environment, its required reviewer, and the `SUPABASE_ACCESS_TOKEN` / `SUPABASE_DB_URL` environment secrets before relying on automatic backend deployments.
- Verify the custom domains and guest, owner and administrator journeys independently; a successful Worker deployment does not prove those journeys are configured.

Administrator invitations support both new email addresses and existing iSleepRight guest accounts. For an existing account, the invitation is recorded without attempting to create a duplicate Auth user; the recipient must sign in with that account, after which the application accepts the matching verified invitation and requires MFA.

## Normal change process

1. Make changes on a feature branch and open a pull request.
2. Pull requests run the Vite build, database tests (when Supabase files change), and Edge Function type checks (when function files change).
3. Merge the reviewed pull request to `main`.
4. Frontend changes automatically deploy to Cloudflare.
5. Changes under `supabase/migrations/**` or `supabase/functions/**` start the Supabase production workflow. Changes to `supabase/config.toml` are intentionally not auto-pushed because they can change project-wide Auth/API behavior; review and deploy those settings separately. A required reviewer approves the `production` environment before migrations or functions are deployed.
6. Inspect the workflow run for the migration list and deployment result.

## Safety boundaries

- Never commit `.env`, database passwords, Supabase access tokens, service-role/secret API keys, or payment credentials.
- Browser configuration may contain only the Supabase project URL and publishable key.
- Database migrations must be additive/backward-compatible where possible. Destructive changes, access-control changes, payment changes, or tenant-boundary changes require explicit review.
- Do not use `functions deploy --prune`; this pipeline deploys only the three named functions and cannot delete other functions.
- This pipeline intentionally does not push Auth/project configuration or alter Supabase secrets. Those settings remain separately controlled until explicitly reviewed.
- A green frontend build does not prove custom domains, SMTP, Paystack, or guest/admin end-to-end journeys are configured. Verify those independently.

## Current production target

- Supabase project: `ummydvrqtyuqcnbgclrq`
- Supabase region: `eu-west-1`
- Cloudflare Worker: `isleepright`
- Frontend production URL: `https://isleepright.com`
- Guest portal: `https://app.isleepright.com`
- Admin portal: `https://admin.isleepright.com`
