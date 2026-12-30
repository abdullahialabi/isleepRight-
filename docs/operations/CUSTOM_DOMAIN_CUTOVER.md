# iSleepRight custom-domain cutover

## Target hostnames

- Public marketplace: `https://isleepright.com`
- Canonical public hostname: `https://isleepright.com`
- `https://www.isleepright.com`: redirects to the canonical root hostname.
- Administrator portal: `https://admin.isleepright.com`

Do not use `admin.isleep.com`: it is a different domain. The project domain is `isleepright.com`.

## Application behavior

The public application remains the guest experience. The administrator hostname opens the invitation-only administrator sign-in screen and then the protected admin workspace. The admin workspace verifies the administrator role and AAL2 with Supabase RPCs; hostname routing is not an authorization control.

The public footer does not expose an administrator link. The admin hostname does not offer public guest registration.

## Cloudflare prerequisites and activation

The Cloudflare zone must first be **Active** and ownership/delegation verified. The last known zone state was pending ownership verification, so do not assume custom hostnames are live.

Once the zone is Active, attach these custom domains to the existing Worker named `isleepright` in Cloudflare Workers & Pages → `isleepright` → Settings → Domains & Routes:

1. `isleepright.com`
2. `www.isleepright.com`
3. `admin.isleepright.com`

Cloudflare should provision the corresponding DNS routing and TLS certificates. Verify each hostname over HTTPS after activation. The application redirects `www` to the root domain and detects the admin hostname to show the admin-only entry experience.

**DNS safety:** before changing nameservers or records, preserve all existing mail-related MX, SPF, DKIM, DMARC and mail-host records. The previous zone snapshot had the root A record pointing at legacy hosting IP `196.41.127.148`; reconcile that website record with the Worker custom domain only after the Cloudflare zone is Active. Do not delete or replace mail records as part of the website cutover.

## Supabase Auth configuration

After the domains resolve and HTTPS is valid, set Supabase Authentication → URL Configuration:

- Site URL: `https://isleepright.com`
- Redirect allowlist entries:
  - `https://isleepright.com/**`
  - `https://www.isleepright.com/**`
  - `https://admin.isleepright.com/**`
  - Temporary Worker URL `https://isleepright.abdulmercury.workers.dev/**` while it remains in use for testing.

Verify email confirmation and password-recovery flows from both the public and admin hostnames. Keep administrator invitations and MFA requirements enabled.

## Release verification

- Public root and www redirect load the guest experience.
- Admin hostname opens admin sign-in, has no guest sign-up link, and does not expose guest navigation.
- A guest account is denied access to the admin workspace.
- An administrator without AAL2 is denied the workspace until MFA is verified.
- An administrator with AAL2 can access the review queue and invite workflow.
- On a 320px-wide viewport, Sign in and My Bookings remain visible and usable; sign-in inputs, booking cards, statuses and actions fit without horizontal scrolling.
- Existing Worker URL remains available as a fallback during DNS propagation.
