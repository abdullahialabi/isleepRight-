-- Release expired reservation holds automatically.
-- The job runs as the migration owner (postgres) and invokes a SECURITY DEFINER
-- function whose execute privilege is not granted to browser roles.

create extension if not exists pg_cron with schema pg_catalog;

grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

select cron.schedule(
  'isleepright-expire-reservation-holds',
  '* * * * *',
  'select public.expire_reservation_holds();'
);
