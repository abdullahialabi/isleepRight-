# iSleepRight controlled go-live checklist

This checklist is a release gate. The repository branch is not a production deployment.

## 1. Confirm the correct project

- Confirm the Supabase dashboard is the dedicated iSleepRight project.
- Confirm the project ref is `ummydvrqtyuqcnbgclrq`.
- Confirm the connected Supabase account is the external-client project account, not Theraswift's internal project account.
- Confirm the Cloudflare Worker/static-assets project and production domain belong to iSleepRight.

## 2. Configure Supabase Auth

- Enable email/password sign-in.
- Require email confirmation.
- Configure production SMTP and test delivery.
- Add exact production and staging redirect URLs.
- Enable TOTP MFA.
- Configure CAPTCHA and appropriate rate limits for sign-up, sign-in and password recovery.
- Verify recovery and invitation links return to the correct application origin.

## 3. Apply the database foundation

- Review the migration and all pgTAP tests.
- Take a verified database backup.
- Apply the migration to a staging project first.
- Run the security advisor and confirm RLS is enabled on every application table.
- Run guest isolation, unverified-email, administrator AAL2, property review, search and reservation-hold tests.
- Apply to production only after a separate release approval.

## 4. Configure the frontend

Set only these public variables in the GitHub Actions build environment used for the Cloudflare Worker deployment. Vite embeds them at build time, so configure them as repository/environment secrets or variables for the production build:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Never expose `SUPABASE_SERVICE_ROLE_KEY`, database passwords or provider secrets in Vite variables or browser bundles.

## 5. Bootstrap administrator access

Follow [BOOTSTRAP_FIRST_ADMIN.md](./BOOTSTRAP_FIRST_ADMIN.md). Verify the initial administrator's email and TOTP MFA before using the administrator workspace.

## 6. Deploy the administrator invitation function

Deploy `invite-administrator` only after the database migration and Auth configuration are ready. Configure server-side values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` or `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ALLOWED_ORIGINS` with exact approved HTTPS origins

Test an invitation end-to-end, including expiry, wrong-email rejection and MFA enforcement.

## 7. Complete booking operations

Before accepting reservations or money:

- After applying the migration in staging, verify the pg_cron job `isleepright-expire-reservation-holds` is active and runs every minute.
- Validate the guest checkout, unpaid-hold cancellation and payment-state transition code in staging. The review branch currently has a non-production mock gateway only; it cannot accept real money.
- Select a provider (for example Paystack) and implement server-side checkout initiation, raw-body signature-verified webhooks, provider-event idempotency, reconciliation and real refund execution. See [PAYMENT_LIFECYCLE.md](./PAYMENT_LIFECYCLE.md).
- Verify that payment success confirms a reservation exactly once, including duplicate, delayed and late-after-expiry events.
- Verify that failed, abandoned and expired payments release inventory.
- Test concurrent booking attempts against the same last room.

## 8. Operational release

- Add property photos/documents with controlled storage policies and review.
- Verify partner onboarding, property submission, property approval, live search and booking in staging.
- Configure logs, alerts, backups and incident response.
- Obtain explicit approval before merging to the deployment branch or deploying to production.
