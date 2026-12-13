-- 002_rpc_and_rate_limit.sql
-- Atomic stamp cooldown, redemption reset, and serverless-safe rate limiting

create table if not exists public.rate_limits (
  key text primary key,
  count integer not null default 1,
  window_start timestamptz not null default now()
);

alter table public.rate_limits enable row level security;
-- No public policies on rate_limits; accessed only via service role / security-definer RPC.

create or replace function public.check_rate_limit(
  p_key text,
  p_max_requests integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.rate_limits%rowtype;
  v_elapsed integer;
begin
  insert into public.rate_limits (key, count, window_start)
  values (p_key, 1, v_now)
  on conflict (key) do update
    set
      count = case
        when public.rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now then 1
        else public.rate_limits.count + 1
      end,
      window_start = case
        when public.rate_limits.window_start + make_interval(secs => p_window_seconds) <= v_now then v_now
        else public.rate_limits.window_start
      end
  returning * into v_row;

  v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_row.window_start)))::integer);

  if v_row.count > p_max_requests then
    return query select
      false,
      0,
      greatest(1, p_window_seconds - v_elapsed);
  else
    return query select
      true,
      greatest(0, p_max_requests - v_row.count),
      0;
  end if;
end;
$$;

-- Atomic stamp increment with ownership check, max-stamp check, and double-scan cooldown
create or replace function public.record_shop_stamp(
  p_card_id uuid,
  p_owner_id uuid,
  p_cooldown_seconds integer default 180
)
returns table (
  status text,
  stamp_count integer,
  stamps_required integer,
  completed_count integer,
  cooldown_remaining_seconds integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card public.cards%rowtype;
  v_shop public.shops%rowtype;
  v_now timestamptz := now();
  v_seconds_since_last integer;
begin
  select * into v_card
  from public.cards
  where id = p_card_id
  for update;

  if not found then
    return query select 'not_found'::text, 0, 5, 0, 0;
    return;
  end if;

  select * into v_shop
  from public.shops
  where id = v_card.shop_id;

  if not found or v_shop.owner_id <> p_owner_id then
    return query select 'forbidden'::text, v_card.stamp_count, coalesce(v_shop.stamps_required, 5), v_card.completed_count, 0;
    return;
  end if;

  if v_card.stamp_count >= v_shop.stamps_required then
    return query select 'already_full'::text, v_card.stamp_count, v_shop.stamps_required, v_card.completed_count, 0;
    return;
  end if;

  if v_card.last_stamp_at is not null then
    v_seconds_since_last := floor(extract(epoch from (v_now - v_card.last_stamp_at)))::integer;
    if v_seconds_since_last < p_cooldown_seconds then
      return query select
        'cooldown'::text,
        v_card.stamp_count,
        v_shop.stamps_required,
        v_card.completed_count,
        greatest(1, p_cooldown_seconds - v_seconds_since_last);
      return;
    end if;
  end if;

  update public.cards
  set
    stamp_count = public.cards.stamp_count + 1,
    last_stamp_at = v_now
  where id = v_card.id
  returning * into v_card;

  insert into public.stamp_events (card_id, added_at, added_by)
  values (v_card.id, v_now, p_owner_id);

  return query select
    'stamped'::text,
    v_card.stamp_count,
    v_shop.stamps_required,
    v_card.completed_count,
    0;
end;
$$;

-- Atomic reward redemption and card reset
create or replace function public.redeem_and_reset_card(
  p_card_id uuid,
  p_owner_id uuid
)
returns table (
  status text,
  stamp_count integer,
  stamps_required integer,
  completed_count integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card public.cards%rowtype;
  v_shop public.shops%rowtype;
begin
  select * into v_card
  from public.cards
  where id = p_card_id
  for update;

  if not found then
    return query select 'not_found'::text, 0, 5, 0;
    return;
  end if;

  select * into v_shop
  from public.shops
  where id = v_card.shop_id;

  if not found or v_shop.owner_id <> p_owner_id then
    return query select 'forbidden'::text, v_card.stamp_count, coalesce(v_shop.stamps_required, 5), v_card.completed_count;
    return;
  end if;

  if v_card.stamp_count < v_shop.stamps_required then
    return query select 'not_ready'::text, v_card.stamp_count, v_shop.stamps_required, v_card.completed_count;
    return;
  end if;

  insert into public.redemptions (card_id, redeemed_at)
  values (v_card.id, now());

  update public.cards
  set
    stamp_count = 0,
    completed_count = public.cards.completed_count + 1
  where id = v_card.id
  returning * into v_card;

  return query select
    'reset'::text,
    v_card.stamp_count,
    v_shop.stamps_required,
    v_card.completed_count;
end;
$$;
