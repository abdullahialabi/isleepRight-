-- Extend the private guest profile with the details collected during registration.
alter table public.profiles
  add column if not exists date_of_birth date,
  add column if not exists address text,
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_phone text;

alter table public.profiles
  drop constraint if exists profiles_date_of_birth_valid;

alter table public.profiles
  add constraint profiles_date_of_birth_valid
  check (
    date_of_birth is null
    or (date_of_birth <= current_date and date_of_birth > (current_date - interval '120 years')::date)
  );

-- Auth metadata is copied into the RLS-protected profile row at account creation.
-- The public signup flow never accepts or writes a role; all new users remain guests.
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_date_of_birth date;
begin
  begin
    v_date_of_birth := nullif(trim(coalesce(new.raw_user_meta_data ->> 'date_of_birth', '')), '')::date;
  exception
    when invalid_datetime_format or datetime_field_overflow then
      v_date_of_birth := null;
  end;

  insert into public.profiles (
    id,
    display_name,
    phone,
    date_of_birth,
    address,
    emergency_contact_name,
    emergency_contact_phone
  )
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    v_date_of_birth,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'address', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'emergency_contact_name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'emergency_contact_phone', '')), '')
  );

  insert into public.user_roles (user_id, role)
  values (new.id, 'guest');

  return new;
end;
$function$;
