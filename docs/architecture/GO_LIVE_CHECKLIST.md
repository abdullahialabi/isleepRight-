# iSleepRight production completion checklist

The frontend and database foundation are deployed. This checklist records the remaining gates before public booking and payment acceptance.

## 1. Production deployment

- [x] Merge the marketplace foundation to `main`.
- [x] Build and deploy the Cloudflare Worker.
- [x] Connect the frontend to the dedicated iSleepRight Supabase project.
- [x] Apply the marketplace, reservation-hold, payment-state and service-role grants migrations.
- [x] Confirm RLS is enabled on all 15 public application tables.
- [x] Install the one-minute reservation-hold expiry job.
- [x] Deploy `invite-administrator` and `payment-gateway` Edge Functions with JWT verification.
- [x] Confirm mock payments are disabled in production.
- [x] Run the 8-assertion payment lifecycle pgTAP test in a rollback transaction against production.

## 2. Supabase Auth setup — still required

In the correct Supabase project (`ummydvrqtyuqcnbgclrq)):

- [ ] Set Site URL to `https://isleepright.abdulmercury.workers.dev`.
- [ ] Add the exact production origin and required callback paths to the redirect allowlist.
- [ ] Verify guest email-code sign-in and registration; verify invitation-only administrator password sign-in with TOTP MFA.
- [ ] Configure production SMTP and test guest one-time-code, administrator recovery and invitation email delivery. Ensure the Magic Link template displays `{{ .Token }}`.
- [ ] Enable TOTP MFA.
- [ ] Configure CAPTCHA and appropriate rate limits for sign-up, sign-in and password recovery.

## 3. Bootstrap the first administrator

- [ ] Confirm the intended administrator's exact email address.
- [ ] Create and verify that Auth account.
- [ ] Follow [BOOTSTRAP_FIRST_ADMIN.md](./BOOTSTRAP_FIRST_ADMIN.md) to grant the initial administrator role out-of-band.
- [ ] Enrol and verify TOTP MFA.
- [ ] Confirm AAL2-gated administrator review and invitation workflows.

## 4. Add verified marketplace inventory

- [ ] Onboard real accommodation providers.
- [ ] Add accurate property identity, location, contact details, house rules and photographs.
- [ ] Configure room types, rate plans, nightly prices and availability.
- [ ] Review and publish each property before it appears in public search.
- [ ] Do not present illustrative homepage cards as verified listings.

## 5. Real payments — not yet enabled

- [ ] Select the payment provider (e.g. Paystack).
- [ ] Implement server-side checkout initialization using the server-calculated reservation amount and currency.
- [ ] Implement a separate webhook endpoint with raw-body signature verification.
- [ ] Process duplicate, delayed, out-of-order and late-after-expiry events idempotently.
- [ ] Implement provider reconciliation and real refund execution.
- [ ] Store provider secrets only as Supabase Edge Function secrets.
- [ ] Test success, failure, abandoned checkout, expiry, cancellation, refund success and refund failure in staging.
- [ ] Keep the production mock gateway disabled.

See [PAYMENT_LIFECYCLE.md](./PAYMENT_LIFECYCLE.md). No Paystack credentials are currently configured, and the production system cannot collect or refund money.

## 6. Operational readiness

- [ ] Verify the end-to-end guest sign-up, partner approval, property publication and live search journey.
- [ ] Test concurrent booking attempts for the final available room.
- [ ] Configure production logs, alerts, backup review and incident response.
- [ ] Review outstanding foreign-key index recommendations as real inventory and reservation volume grows.
- [ ] Obtain separate approval before enabling real payments or representing the marketplace as open for public bookings.
