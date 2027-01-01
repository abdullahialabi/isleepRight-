# Patient onboarding and app subdomain setup

## Required Supabase Auth settings

Project: `ummydvrqtyuqcnbgclrq` (iSleepRight, eu-west-1).

1. In **Authentication → Settings**, enable email confirmations. In **Authentication → URL Configuration**, add `https://app.isleepright.com/**` to the redirect URL allow list. Keep the public site and administrator URLs already configured.
2. In **Authentication → Email Templates → Magic Link**, configure the email to show the one-time code using `{{ .Token }}`. Include a confirmation link using `{{ .ConfirmationURL }}` as a fallback. The guest OTP flow uses this template for both existing-user sign-in and new-user registration. Keep the **Confirm signup** template configured for legacy confirmation links. Suggested body:

   ```html
   <h2>Verify your iSleepRight email</h2>
   <p>Your verification code is: <strong>{{ .Token }}</strong></p>
   <p>Enter this code in the iSleepRight sign-up screen.</p>
   <p><a href="{{ .ConfirmationURL }}">Verify my email</a></p>
   ```

3. Confirm SMTP is configured and test delivery to a real mailbox. The guest browser flow is passwordless: existing guests request a code with `signInWithOtp({ shouldCreateUser: false })`; new guests complete their profile and request a code with `signInWithOtp({ shouldCreateUser: true, data })`. Both flows verify with `verifyOtp({ type: 'email' })` and redirect verified guests to `https://app.isleepright.com/`. Configure the **Magic Link** email template to display `{{ .Token }}` as the six-digit code; keep a confirmation URL fallback for clients that support links. Existing password-based administrator sign-in and administrator TOTP MFA remain separate.

## Cloudflare hostname

Attach `app.isleepright.com` as a Custom Domain to the existing `isleepright` Worker (same Worker serving the SPA). Cloudflare must provision DNS and TLS. Do not alter MX, SPF, DKIM or DMARC records.

## Privacy and access

The new date-of-birth, address and emergency-contact fields are stored on `public.profiles`, which has row-level security policies limiting profile reads and updates to the signed-in owner (and the protected administrator read path). Do not expose these fields in public listing queries or guest-facing search RPCs. Email remains in Supabase Auth.


## Guest email-code onboarding

- Existing guests enter their email address and request a one-time code with account creation disabled. If Supabase reports that no user exists, the interface recommends guest registration.
- New guests provide first name, last name, date of birth, email, cell phone, residential address, emergency-contact name and emergency-contact phone. The browser passes these values as signup metadata; the trusted auth-user trigger copies them into the RLS-protected `public.profiles` row and assigns only the `guest` role.
- Both existing and new guests verify the six-digit email code with Supabase Auth before the app opens the guest home.
- Supabase Auth email delivery must be configured and tested. The Magic Link template must include `{{ .Token }}`; the confirmation URL may remain as a fallback. Never store verification codes in the application database or logs.
- First and last names are stored separately in `public.profiles.first_name` and `public.profiles.last_name`; the existing `display_name` remains populated for compatibility.
- The public website's WhatsApp help link reads `VITE_WHATSAPP_SUPPORT_NUMBER` (international digits only, including country code). Configure the official support number in the Cloudflare Pages/Workers build environment before release.
