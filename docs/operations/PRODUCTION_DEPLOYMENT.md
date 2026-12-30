# iSleepRight production deployment

## Deployment ownership

GitHub repository `abdullahialabi/isleepRight-` is the source of truth.

- Frontend: `.github/workflows/build.yml` builds Vite and deploys the Worker using Wrangler to Cloudflare.
- Database and backend: `.github/workflows/supabase-production.yml` applies versioned SQL migrations and deploys the two tracked Supabase Edge Functions.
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
- Do not use `functions deploy --prune`; this pipeline deploys only the two named functions and cannot delete other functions.
- This pipeline intentionally does not push Auth/project configuration or alter Supabase secrets. Those settings remain separately controlled until explicitly reviewed.
- A green frontend build does not prove custom domains, SMTP, Paystack, or guest/admin end-to-end journeys are configured. Verify those independently.

## Current production target

- Supabase project: `ummydvrqtyuqcnbgclrq`
- Supabase region: `eu-west-1`
- Cloudflare Worker: `isleepright`
- Frontend production URL: `https://isleepright.com`
- Guest portal: `https://app.isleepright.com`
- Admin portal: `https://admin.isleepright.com`
