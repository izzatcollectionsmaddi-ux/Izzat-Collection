-- supabase/seed.sql
-- Sample seed data for Shop Virtual Loyalty Card
-- Prerequisite: Create an owner account in Supabase Auth (or run npm run create-owner)
-- so an owner row exists in auth.users.

do $$
declare
  v_owner_id uuid;
  v_shop_id uuid;
  v_cust1 uuid;
  v_cust2 uuid;
  v_cust3 uuid;
  v_cust4 uuid;
  v_card1 uuid;
  v_card2 uuid;
  v_card3 uuid;
  v_card4 uuid;
begin
  select id into v_owner_id
  from auth.users
  order by created_at asc
  limit 1;

  if v_owner_id is null then
    raise notice 'No user found in auth.users. Create an owner in Supabase Auth or run scripts/create-owner.ts first, then re-run seed.sql.';
    return;
  end if;

  insert into public.shops (
    owner_id,
    name,
    slug,
    reward_text,
    stamps_required,
    whatsapp_link,
    reminder_email_frequency,
    daily_email_cap,
    default_language,
    allow_self_registration
  )
  values (
    v_owner_id,
    'Sri Sai Filter Coffee & Tiffins',
    'sri-sai-coffee',
    'Free Special Filter Coffee & Masala Vada',
    5,
    'https://chat.whatsapp.com/DemoShopChannelLink',
    'weekly',
    100,
    'en',
    false
  )
  on conflict (slug) do update
    set name = excluded.name
  returning id into v_shop_id;

  -- Customer 1: 1 stamp (eligible for daily reminder: "4 purchases remaining")
  insert into public.customers (
    shop_id, name, email, phone, push_enabled, email_enabled, unsubscribe_token, preferred_language
  ) values (
    v_shop_id, 'Ananya Reddy', 'ananya.reddy@example.com', '+919876543210', false, true, 'seed_unsub_ananya_1001', 'en'
  )
  on conflict (shop_id, email) do update set name = excluded.name
  returning id into v_cust1;

  insert into public.cards (customer_id, shop_id, stamp_count, qr_token, completed_count, last_stamp_at)
  values (v_cust1, v_shop_id, 1, 'seed_qr_ananya_1001_demo', 0, now() - interval '2 days')
  on conflict (customer_id, shop_id) do update set stamp_count = excluded.stamp_count
  returning id into v_card1;

  -- Customer 2: 4 stamps (1 purchase left)
  insert into public.customers (
    shop_id, name, email, phone, push_enabled, email_enabled, unsubscribe_token, preferred_language
  ) values (
    v_shop_id, 'Kiran Kumar', 'kiran.kumar@example.com', '+919123456789', false, true, 'seed_unsub_kiran_1002', 'en'
  )
  on conflict (shop_id, email) do update set name = excluded.name
  returning id into v_cust2;

  insert into public.cards (customer_id, shop_id, stamp_count, qr_token, completed_count, last_stamp_at)
  values (v_cust2, v_shop_id, 4, 'seed_qr_kiran_1002_demo', 2, now() - interval '1 day')
  on conflict (customer_id, shop_id) do update set stamp_count = excluded.stamp_count
  returning id into v_card2;

  -- Customer 3: 5 stamps (Reward unlocked! Ready to test Reset button)
  insert into public.customers (
    shop_id, name, email, phone, push_enabled, email_enabled, unsubscribe_token, preferred_language
  ) values (
    v_shop_id, 'Lakshmi Devi', 'lakshmi.devi@example.com', '+919988776655', false, true, 'seed_unsub_lakshmi_1003', 'en'
  )
  on conflict (shop_id, email) do update set name = excluded.name
  returning id into v_cust3;

  insert into public.cards (customer_id, shop_id, stamp_count, qr_token, completed_count, last_stamp_at)
  values (v_cust3, v_shop_id, 5, 'seed_qr_lakshmi_1003_demo', 1, now() - interval '4 hours')
  on conflict (customer_id, shop_id) do update set stamp_count = excluded.stamp_count
  returning id into v_card3;

  -- Customer 4: 0 stamps, opted out of email
  insert into public.customers (
    shop_id, name, email, phone, push_enabled, email_enabled, unsubscribe_token, preferred_language
  ) values (
    v_shop_id, 'Vikram Sharma', 'vikram.sharma@example.com', '+919000011111', false, false, 'seed_unsub_vikram_1004', 'en'
  )
  on conflict (shop_id, email) do update set name = excluded.name
  returning id into v_cust4;

  insert into public.cards (customer_id, shop_id, stamp_count, qr_token, completed_count, last_stamp_at)
  values (v_cust4, v_shop_id, 0, 'seed_qr_vikram_1004_demo', 0, null)
  on conflict (customer_id, shop_id) do update set stamp_count = excluded.stamp_count
  returning id into v_card4;

  -- Sample stamp events & redemption history
  insert into public.stamp_events (card_id, added_at, added_by)
  values
    (v_card1, now() - interval '2 days', v_owner_id),
    (v_card2, now() - interval '1 day', v_owner_id),
    (v_card3, now() - interval '4 hours', v_owner_id);

  insert into public.redemptions (card_id, redeemed_at)
  values
    (v_card2, now() - interval '14 days'),
    (v_card2, now() - interval '7 days'),
    (v_card3, now() - interval '10 days');

  insert into public.announcements (shop_id, title, message, push_sent, email_sent, push_sent_count, email_sent_count)
  values (
    v_shop_id,
    'Happy Sankranti from Sri Sai Filter Coffee & Tiffins!',
    'Visit us this festive weekend for special hot Pongal & Filter Coffee and earn a loyalty stamp on every order.',
    true,
    true,
    0,
    3
  );
end $$;
