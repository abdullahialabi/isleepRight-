# Patient onboarding and app subdomain setup

## Required Supabase Auth settings

Project: `ummydvrqtyuqcnbgclrq` (iSleepRight, eu-west-1).

1. In **Authentication → Settings**, enable email confirmations. In **Authentication → URL Configuration**, add `https://app.isleepright.com/**` to the redirect URL allow list. Keep the public site and administrator URLs already configured.
2. In **Authentication → Email Templates → Confirm signup**, configure the email to show the one-time code using `{{ .Token }}`. Include a confirmation link using `{{ .ConfirmationURL }}` as a fallback. Suggested body:

   ```html
   <h2>Verify your iSleepRight email</h2>
   <p>Your verification code is: <strong>{{ .Token }}</strong></p>
   <p>Enter this code in the iSleepRight sign-up screen.</p>
   <p><a href="{{ .ConfirmationURL }}">Verify my email</a></p>
   ```

3. Confirm SMTP is configured and test delivery to a real mailbox. The browser flow uses Supabase `verifyOtp({ type: 'signup' })` and redirects verified users to `https://app.isleepright.com`.

## Cloudflare hostname

Attach `app.isleepright.com` as a Custom Domain to the existing `isleepright` Worker (same Worker serving the SPA). Cloudflare must provision DNS and TLS. Do not alter MX, SPF, DKIM or DMARC records.

## Privacy and access

The new date-of-birth, address and emergency-contact fields are stored on `public.profiles`, which has row-level security policies limiting profile reads and updates to the signed-in owner (and the protected administrator read path). Do not expose these fields in public listing queries or guest-facing search RPCs. Email remains in Supabase Auth.
