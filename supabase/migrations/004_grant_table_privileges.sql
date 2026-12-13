-- 004_grant_table_privileges.sql
-- Grants table, sequence, and function privileges to Supabase API roles
-- (fixes 42501 "permission denied for table shops" when service_role queries tables).

grant usage on schema public to postgres, anon, authenticated, service_role;

grant all privileges on table
  public.shops,
  public.customers,
  public.cards,
  public.stamp_events,
  public.redemptions,
  public.announcements,
  public.notification_log,
  public.rate_limits
to postgres, service_role;

grant select, insert, update, delete on table
  public.shops,
  public.customers,
  public.cards,
  public.stamp_events,
  public.redemptions,
  public.announcements,
  public.notification_log
to authenticated;

grant usage, select on all sequences in schema public to postgres, authenticated, service_role;

grant execute on function
  public.check_rate_limit(text, integer, integer),
  public.record_shop_stamp(uuid, uuid, integer),
  public.redeem_and_reset_card(uuid, uuid)
to postgres, service_role, authenticated;
