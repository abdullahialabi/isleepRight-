# First administrator bootstrap

This is a one-time, out-of-band operation. Do not expose it through the public application or run it until the iSleepRight Supabase project and migration have been verified.

## Preconditions

1. Confirm the Supabase dashboard is the correct iSleepRight project: `ummydvrqtyuqcnbgclrq`.
2. Confirm the intended administrator has an Auth account and a verified email address.
3. Enable the TOTP MFA provider in Supabase Auth.
4. Confirm the user can sign in and enrol an authenticator.
5. Open the Supabase SQL Editor as a project owner.

## Grant the first administrator role

Replace the placeholder with the exact email address of the approved initial administrator, then run:

```sql
begin;

do $bootstrap$
declare
  v_admin_id uuid;
begin
  select id into v_admin_id
  from auth.users
  where lower(email) = lower('INITIAL_ADMIN_EMAIL')
    and email_confirmed_at is not null;

  if v_admin_id is null then
    raise exception 'No verified Auth user matches INITIAL_ADMIN_EMAIL';
  end if;

  insert into public.user_roles (user_id, role, granted_by)
  values (v_admin_id, 'administrator'::public.app_role, v_admin_id)
  on conflict (user_id, role) do nothing;

  insert into public.audit_events (actor_user_id, action, target_type, target_id, metadata)
  values (
    v_admin_id,
    'initial_administrator_bootstrapped',
    'user',
    v_admin_id::text,
    jsonb_build_object('method', 'controlled_out_of_band_bootstrap')
  );
end;
$bootstrap$;

commit;
```

Verify that exactly the intended account has the administrator role. Do not grant the role to an email address that is not already verified.

## After bootstrap

- Sign in through the iSleepRight account page.
- Enrol and verify TOTP MFA.
- Confirm `current_user_has_admin_aal2` returns true for the administrator.
- Send further administrator invitations only from the protected administrator workspace.
- Remove or revoke access promptly when an administrator leaves.

Never add the service-role key to the browser, Vite environment variables or source control.
