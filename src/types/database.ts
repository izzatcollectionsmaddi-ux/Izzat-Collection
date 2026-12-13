export type LanguageCode = "en";

export type ReminderEmailFrequency = "daily" | "weekly";

export type NotificationType =
  | "reminder"
  | "stamp_added"
  | "reward_unlocked"
  | "announcement";

export type NotificationChannel = "push" | "email";

export type NotificationStatus = "sent" | "failed" | "skipped" | "expired";

export interface PushSubscriptionJSON {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface Shop {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  reward_text: string;
  stamps_required: number;
  whatsapp_link: string | null;
  reminder_email_frequency: ReminderEmailFrequency;
  daily_email_cap: number;
  default_language: string;
  allow_self_registration: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicShop {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  reward_text: string;
  stamps_required: number;
  whatsapp_link: string | null;
  default_language: string;
  allow_self_registration: boolean;
}

export interface Customer {
  id: string;
  shop_id: string;
  name: string;
  email: string;
  phone: string;
  push_subscription: PushSubscriptionJSON | null;
  push_enabled: boolean;
  email_enabled: boolean;
  unsubscribe_token: string;
  preferred_language: string;
  created_at: string;
}

export interface Card {
  id: string;
  customer_id: string;
  shop_id: string;
  stamp_count: number;
  qr_token: string;
  completed_count: number;
  last_stamp_at: string | null;
  created_at: string;
}

export interface StampEvent {
  id: string;
  card_id: string;
  added_at: string;
  added_by: string | null;
}

export interface Redemption {
  id: string;
  card_id: string;
  redeemed_at: string;
}

export interface Announcement {
  id: string;
  shop_id: string;
  title: string;
  message: string;
  created_at: string;
  push_sent: boolean;
  email_sent: boolean;
  push_sent_count: number;
  email_sent_count: number;
}

export interface NotificationLog {
  id: string;
  customer_id: string;
  type: NotificationType;
  channel: NotificationChannel;
  status: NotificationStatus;
  error_message: string | null;
  sent_at: string;
}

export interface CustomerCardView {
  card: {
    id: string;
    stamp_count: number;
    qr_token: string;
    completed_count: number;
    last_stamp_at: string | null;
  };
  customer: {
    id: string;
    name: string;
    email: string;
    phone: string;
    push_enabled: boolean;
    email_enabled: boolean;
    has_push_subscription: boolean;
    unsubscribe_token: string;
    preferred_language: string;
  };
  shop: PublicShop;
}

export interface OwnerCustomerRow {
  customer_id: string;
  card_id: string;
  name: string;
  email: string;
  phone: string;
  stamp_count: number;
  completed_count: number;
  last_stamp_at: string | null;
  created_at: string;
  push_enabled: boolean;
  email_enabled: boolean;
  has_push_subscription: boolean;
  qr_token: string;
}

export interface OwnerDashboardStats {
  total_customers: number;
  stamps_today: number;
  rewards_redeemed: number;
  push_subscribers: number;
  email_subscribers: number;
  emails_sent_today: number;
  daily_email_cap: number;
}
