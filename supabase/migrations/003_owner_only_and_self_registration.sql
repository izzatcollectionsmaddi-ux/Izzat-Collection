-- 003_owner_only_and_self_registration.sql
-- Adds optional self-registration toggle (default OFF) and unique shop+phone enforcement.

alter table public.shops
  add column if not exists allow_self_registration boolean not null default false;

create unique index if not exists idx_customers_shop_phone_unique
  on public.customers (shop_id, phone);
