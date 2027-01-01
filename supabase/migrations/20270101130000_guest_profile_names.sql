-- Persist guest first and last names as structured profile fields.
alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text;

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_date_of_birth date;
  v_first_name text;
  v_last_name text;
begin
  begin
    v_date_of_birth := nullif(trim(coalesce(new.raw_user_meta_data ->> 'date_of_birth', '')), '')::date;
  exception
    when invalid_datetime_format or datetime_field_overflow then
      v_date_of_birth := null;
  end;

  v_first_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'first_name', '')), '');
  v_last_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'last_name', '')), '');

  insert into public.profiles (
    id,
    display_name,
    first_name,
    last_name,
    phone,
    date_of_birth,
    address,
    emergency_contact_name,
    emergency_contact_phone
  )
  values (
    new.id,
    coalesce(
      nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
      nullif(concat_ws(' ', v_first_name, v_last_name), '')
    ),
    v_first_name,
    v_last_name,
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
