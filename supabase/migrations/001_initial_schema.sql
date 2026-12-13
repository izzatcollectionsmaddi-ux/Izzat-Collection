-- 001_initial_schema.sql
-- Shop Virtual Loyalty Card (PWA) - Core Schema & Row Level Security

create extension if not exists "pgcrypto";

-- 1. Shops
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  logo_url text,
  reward_text text not null check (char_length(trim(reward_text)) >= 2),
  stamps_required integer not null default 5 check (stamps_required >= 1 and stamps_required <= 20),
  whatsapp_link text,
  reminder_email_frequency text not null default 'weekly' check (reminder_email_frequency in ('daily', 'weekly')),
  daily_email_cap integer not null default 100 check (daily_email_cap >= 1 and daily_email_cap <= 10000),
  default_language text not null default 'en' check (default_language in ('en', 'te')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Customers
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1),
  email text not null,
  phone text not null,
  push_subscription jsonb,
  push_enabled boolean not null default false,
  email_enabled boolean not null default false,
  unsubscribe_token text not null unique,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'te')),
  created_at timestamptz not null default now(),
  constraint customers_shop_email_unique unique (shop_id, email)
);

-- 3. Cards
create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  stamp_count integer not null default 0 check (stamp_count >= 0),
  qr_token text not null unique,
  completed_count integer not null default 0 check (completed_count >= 0),
  last_stamp_at timestamptz,
  created_at timestamptz not null default now(),
  constraint cards_customer_shop_unique unique (customer_id, shop_id)
);

-- 4. Stamp Events
create table if not exists public.stamp_events (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  added_at timestamptz not null default now(),
  added_by uuid references auth.users(id) on delete set null
);

-- 5. Redemptions
create table if not exists public.redemptions (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards(id) on delete cascade,
  redeemed_at timestamptz not null default now()
);

-- 6. Announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 1),
  message text not null check (char_length(trim(message)) >= 1),
  created_at timestamptz not null default now(),
  push_sent boolean not null default false,
  email_sent boolean not null default false,
  push_sent_count integer not null default 0,
  email_sent_count integer not null default 0
);

-- 7. Notification Log
create table if not exists public.notification_log (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  type text not null check (type in ('reminder', 'stamp_added', 'reward_unlocked', 'announcement')),
  channel text not null check (channel in ('push', 'email')),
  status text not null check (status in ('sent', 'failed', 'skipped', 'expired')),
  error_message text,
  sent_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_shops_owner_id on public.shops (owner_id);
create index if not exists idx_customers_shop_id on public.customers (shop_id);
create index if not exists idx_customers_email_lower on public.customers (lower(email));
create unique index if not exists idx_customers_shop_email_lower_unique on public.customers (shop_id, lower(email));
create index if not exists idx_cards_shop_id on public.cards (shop_id);
create index if not exists idx_cards_customer_id on public.cards (customer_id);
create index if not exists idx_cards_stamp_count on public.cards (stamp_count);
create index if not exists idx_stamp_events_card_id on public.stamp_events (card_id, added_at desc);
create index if not exists idx_redemptions_card_id on public.redemptions (card_id, redeemed_at desc);
create index if not exists idx_announcements_shop_id on public.announcements (shop_id, created_at desc);
create index if not exists idx_notification_log_customer_sent on public.notification_log (customer_id, sent_at desc);
create index if not exists idx_notification_log_channel_status_sent on public.notification_log (channel, status, sent_at desc);

-- Updated_at trigger for shops
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_shops_updated_at on public.shops;
create trigger trg_shops_updated_at
  before update on public.shops
  for each row
  execute function public.set_updated_at();

-- Enable Row Level Security on all tables
alter table public.shops enable row level security;
alter table public.customers enable row level security;
alter table public.cards enable row level security;
alter table public.stamp_events enable row level security;
alter table public.redemptions enable row level security;
alter table public.announcements enable row level security;
alter table public.notification_log enable row level security;

-- RLS Policies: Each owner sees and manages only their own shop's data.
-- Public customer registration, card lookup, and cron jobs run through hardened server routes
-- using SUPABASE_SERVICE_ROLE_KEY after token verification & rate limiting.

drop policy if exists "owners_select_own_shops" on public.shops;
create policy "owners_select_own_shops"
  on public.shops for select
  using (owner_id = auth.uid());

drop policy if exists "owners_insert_own_shops" on public.shops;
create policy "owners_insert_own_shops"
  on public.shops for insert
  with check (owner_id = auth.uid());

drop policy if exists "owners_update_own_shops" on public.shops;
create policy "owners_update_own_shops"
  on public.shops for update
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "owners_delete_own_shops" on public.shops;
create policy "owners_delete_own_shops"
  on public.shops for delete
  using (owner_id = auth.uid());

drop policy if exists "owners_all_own_customers" on public.customers;
create policy "owners_all_own_customers"
  on public.customers for all
  using (
    exists (
      select 1 from public.shops s
      where s.id = customers.shop_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.shops s
      where s.id = customers.shop_id and s.owner_id = auth.uid()
    )
  );

drop policy if exists "owners_all_own_cards" on public.cards;
create policy "owners_all_own_cards"
  on public.cards for all
  using (
    exists (
      select 1 from public.shops s
      where s.id = cards.shop_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.shops s
      where s.id = cards.shop_id and s.owner_id = auth.uid()
    )
  );

drop policy if exists "owners_all_own_stamp_events" on public.stamp_events;
create policy "owners_all_own_stamp_events"
  on public.stamp_events for all
  using (
    exists (
      select 1 from public.cards c
      join public.shops s on s.id = c.shop_id
      where c.id = stamp_events.card_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.cards c
      join public.shops s on s.id = c.shop_id
      where c.id = stamp_events.card_id and s.owner_id = auth.uid()
    )
  );

drop policy if exists "owners_all_own_redemptions" on public.redemptions;
create policy "owners_all_own_redemptions"
  on public.redemptions for all
  using (
    exists (
      select 1 from public.cards c
      join public.shops s on s.id = c.shop_id
      where c.id = redemptions.card_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.cards c
      join public.shops s on s.id = c.shop_id
      where c.id = redemptions.card_id and s.owner_id = auth.uid()
    )
  );

drop policy if exists "owners_all_own_announcements" on public.announcements;
create policy "owners_all_own_announcements"
  on public.announcements for all
  using (
    exists (
      select 1 from public.shops s
      where s.id = announcements.shop_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.shops s
      where s.id = announcements.shop_id and s.owner_id = auth.uid()
    )
  );

drop policy if exists "owners_all_own_notification_log" on public.notification_log;
create policy "owners_all_own_notification_log"
  on public.notification_log for all
  using (
    exists (
      select 1 from public.customers cu
      join public.shops s on s.id = cu.shop_id
      where cu.id = notification_log.customer_id and s.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.customers cu
      join public.shops s on s.id = cu.shop_id
      where cu.id = notification_log.customer_id and s.owner_id = auth.uid()
    )
  );

-- Storage bucket for shop logos (public read, owner-scoped writes)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop-logos',
  'shop-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public_read_shop_logos" on storage.objects;
create policy "public_read_shop_logos"
  on storage.objects for select
  using (bucket_id = 'shop-logos');

drop policy if exists "owner_upload_shop_logos" on storage.objects;
create policy "owner_upload_shop_logos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owner_update_shop_logos" on storage.objects;
create policy "owner_update_shop_logos"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owner_delete_shop_logos" on storage.objects;
create policy "owner_delete_shop_logos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'shop-logos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
