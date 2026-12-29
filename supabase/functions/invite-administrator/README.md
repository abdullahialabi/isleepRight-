# invite-administrator Edge Function

Deploy this function only after the first administrator has been bootstrapped and Auth MFA has been enabled in the correct iSleepRight Supabase project.

## Required server-side environment

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` or `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server-side secret only
- `ALLOWED_ORIGINS` — comma-separated exact HTTPS origins, for example the approved iSleepRight production and staging origins

Never put the service-role key in `.env`, `.env.example`, Vite variables, browser code or GitHub source.

## Behaviour

1. Requires a valid Supabase user JWT.
2. Calls `current_user_has_admin_aal2`; only an existing administrator with AAL2 can continue.
3. Creates or refreshes a 48-hour invitation record.
4. Sends the Auth invitation email.
5. Revokes the invitation record if email delivery fails.
6. The invited user must verify the invited email and accept the invitation through `accept_administrator_invitation`.
7. Administrator role does not bypass MFA. All administrator read policies and privileged actions require AAL2.

The function is source code only until deployed. SMTP, Auth redirect allowlists and the `ALLOWED_ORIGINS` value must be configured before use.
