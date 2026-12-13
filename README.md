# ShopCard — Digital Loyalty Card PWA for Indian Shops

A production-ready, 100% free-tier **Digital Loyalty Card Progressive Web App (PWA)** built for small shop owners in India (kirana stores, boutiques, bakeries, cafés, salons, and more). No paid WhatsApp Business API or SMS fees required.

---

## Features

- **Customer Digital Loyalty Card (`/s/<shop-slug>` & `/c/<qr-token>`)**
  - Fast 15-second registration with Name, Email, and Indian `+91` Mobile validation + explicit notification consent.
  - Visual 5-stamp connected progress bar with ticks and gift milestone, remaining-purchase counter, and personal unguessable QR code.
  - Per-card PWA manifest (`/api/manifest/<token>`) + Service Worker (`/sw.js`) so saving to the Home Screen opens directly to the customer's card and works **offline** at the shop counter.
  - Clear iPhone Safari instructions explaining that Web Push on iOS requires **Share → Add to Home Screen** first.
  - Email magic link recovery (`/recover`) and one-click unsubscribe (`/unsubscribe`).
- **Shop Owner Dashboard (`/owner/login` & `/owner/dashboard`)**
  - Passwordless Email Magic Link authentication + Supabase Row Level Security (each owner sees only their own shop & customers).
  - Printable Counter QR Poster (`/s/<shop-slug>`) + Shop Logo upload (PNG/JPG/WebP to Supabase Storage).
  - Live Phone Camera QR Scanner (`html5-qrcode`) + manual card-code fallback + **3-minute double-scan cooldown** + atomic stamp & redemption RPCs.
  - Searchable, sortable customer table with **CSV export** (UTF-8 BOM + spreadsheet formula-injection sanitization).
  - **Announcements** with ready-made templates (*New Arrivals, Dasara, Diwali, Deepavali, Sankranti, Custom*) + daily free email cap warning banner.
  - **Free WhatsApp Broadcast**: Copies message to clipboard & opens the owner's saved WhatsApp Group/Channel link, or opens `https://wa.me/?text=...` to share to any chat.
- **Automated Notifications & Cron**
  - Instant Web Push on every stamp (`"Thanks! You now have 3/5 stamps."`) and instant Push + Email when reward unlocks.
  - Daily 10:00 AM IST (`30 4 * * *` UTC) Vercel Cron for customers with `1–4` stamps, skipping anyone already notified that IST day, auto-removing `404`/`410` push subscriptions, and supporting **weekly** (default) or **daily** email reminder cadence to protect free email quotas.
- **Bilingual & Responsive**
  - Full **English + Telugu (`తెలుగు`)** UI and notification/email templates.
  - Light & Dark mode, mobile-first layout.

---

## Tech Stack (All Free Tier)

- **Framework**: Next.js 16 (App Router), React 19, Tailwind CSS v4
- **Database & Auth**: Supabase (Postgres, Auth Magic Links, Storage, Row Level Security)
- **Hosting & Cron**: Vercel + Vercel Cron
- **QR**: `qrcode` (generation) + `html5-qrcode` (camera scanning)
- **Web Push**: `web-push` + custom Service Worker (`public/sw.js`)
- **Email**: Swappable `sendEmail()` helper supporting **Resend** (100/day free) and **Brevo** (300/day free)

---

## Step-by-Step Setup Guide

### 1. Install Dependencies

```bash
npm install
cp .env.example .env.local
```

### 2. Supabase Setup (Free Tier)

1. Create a free project at [supabase.com](https://supabase.com).
2. In **Project Settings → API**, copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-only!)
3. Open **SQL Editor** in Supabase and run the migration files in order:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_rpc_and_rate_limit.sql`
4. In **Authentication → URL Configuration**:
   - Set **Site URL** to `https://your-domain.vercel.app` (or `http://localhost:3000` for local dev).
   - Add Redirect URLs:
     - `http://localhost:3000/auth/callback`
     - `https://your-domain.vercel.app/auth/callback`
5. *(Recommended for production)* In **Authentication → SMTP Settings**, configure custom SMTP with your Resend or Brevo SMTP credentials so owner login magic links are not limited by Supabase's default 2-emails/hour built-in mailer.

### 3. Generate Web Push VAPID Keys

Run:

```bash
npx web-push generate-vapid-keys
```

Copy the output into `.env.local`:

```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=your_generated_public_key
VAPID_PRIVATE_KEY=your_generated_private_key
VAPID_SUBJECT=mailto:your-email@example.com
```

### 4. Email Provider Setup (Resend or Brevo Free Tier)

Our `src/lib/email/sendEmail.ts` helper supports swapping providers with one environment variable (`EMAIL_PROVIDER`):

- **Option A: Resend** (100 emails/day free)
  1. Create a free account at [resend.com](https://resend.com) and verify your domain (or test with your verified address).
  2. Set:
     ```env
     EMAIL_PROVIDER=resend
     RESEND_API_KEY=re_xxxxxxxxx
     EMAIL_FROM="Your Shop <noreply@yourdomain.com>"
     DAILY_EMAIL_CAP=100
     ```
- **Option B: Brevo** (300 emails/day free)
  1. Create a free account at [brevo.com](https://www.brevo.com) and verify a sender email/domain.
  2. Generate an API key under **SMTP & API → API Keys**.
  3. Set:
     ```env
     EMAIL_PROVIDER=brevo
     BREVO_API_KEY=xkeysib-xxxxxxxxx
     EMAIL_FROM="Your Shop <noreply@yourdomain.com>"
     DAILY_EMAIL_CAP=300
     ```
- **Option C: Local Testing (`console`)**: Set `EMAIL_PROVIDER=console` to log emails in the server terminal without sending real mail.

### 5. Secrets for Cron & Customer Magic Links

Generate two random 32+ character secrets (e.g., `openssl rand -hex 32`):

```env
CRON_SECRET=your_random_cron_secret
CUSTOMER_MAGIC_SECRET=your_random_magic_secret
```

### 6. Run Locally

```bash
npm run dev
```

Visit `http://localhost:3000`.

### 7. Optional: Load Seed Data

1. Sign in once at `http://localhost:3000/owner/login` (or create a user in Supabase Auth → Users).
2. Run `supabase/seed.sql` in the Supabase SQL Editor.
3. Visit `/s/sri-sai-coffee` or inspect the seeded customer cards (`/c/seed_qr_ananya_1001_demo`, `/c/seed_qr_kiran_1002_demo`, `/c/seed_qr_lakshmi_1003_demo`).

### 8. Deploy to Vercel + Enable 10:00 AM IST Cron

1. Push the repository to GitHub/GitLab and import it in [vercel.com](https://vercel.com).
2. Add all environment variables from `.env.example` in **Vercel → Project Settings → Environment Variables** (`NEXT_PUBLIC_APP_URL` set to your `https://...vercel.app` URL).
3. `vercel.json` automatically schedules:
   ```json
   {
     "crons": [
       {
         "path": "/api/cron/daily-reminders",
         "schedule": "30 4 * * *"
       }
     ]
   }
   ```
   `30 4 * * *` UTC equals **10:00 AM IST** (`UTC+5:30`). Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is set in your Vercel environment variables.

---

## Project Structure

```
public/
  manifest.webmanifest       # Root PWA manifest
  sw.js                      # Service worker (offline card cache + web push)
  icons/                     # 192, 512, maskable, and Apple touch icons
supabase/
  migrations/
    001_initial_schema.sql   # Tables, constraints, indexes, RLS, storage bucket
    002_rpc_and_rate_limit.sql # Atomic stamp cooldown, reset RPC, rate limiter
  seed.sql                   # Sample shop, customers, cards, stamps, redemptions
src/
  app/
    page.tsx                 # Landing page
    s/[slug]/page.tsx        # Customer shop registration
    c/[token]/page.tsx       # Customer digital loyalty card + QR + push + settings
    recover/page.tsx         # Reopen card via email magic link
    unsubscribe/page.tsx     # One-click email/push opt-out
    owner/login/page.tsx     # Owner passwordless login
    owner/dashboard/page.tsx # Owner dashboard
    api/...                  # Hardened API routes & Vercel cron
  components/                # UI components (customer, owner, shared)
  i18n/                      # English & Telugu translations
  lib/                       # Supabase clients, validation, QR, push, email, CSV, IST time
  types/                     # TypeScript database & view types
tests/                       # Automated Vitest suite across Phases 1–3
```

---

## End-to-End Verification & Test Checklist

Run the automated suite anytime:

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

Manual verification checklist on your live/staging deployment:

- [ ] **Owner Onboarding**: Sign in at `/owner/login` via magic link, create shop (`name`, `slug`, `reward_text`, upload logo, WhatsApp group link), copy `/s/<slug>` and preview the Counter QR Poster.
- [ ] **Customer Registration**: Open `/s/<slug>` in an incognito/mobile browser, verify invalid phone is rejected, enter valid `+91` mobile + email + check notification consent, submit, confirm redirect to `/c/<qr-token>` with 0/5 stamps.
- [ ] **Install PWA & Enable Push**:
  - On Android Chrome: tap **Add to Home Screen** and **Enable Notifications**.
  - On iPhone Safari: follow on-screen instructions (**Share → Add to Home Screen**), open from Home Screen, then tap **Enable Notifications**.
- [ ] **Offline Card Test**: Turn on Airplane Mode while on `/c/<qr-token>`, reload — confirm card and QR remain visible with offline notice.
- [ ] **Owner Scan & Cooldown**: In `/owner/dashboard`, tap **Scan Customer QR**, scan the customer QR, verify preview shows customer name and `0/5`, tap **Confirm +1 Stamp**. Confirm customer gets instant push `"Thanks! You now have 1/5 stamps."` Immediately scan again and confirm the 3-minute double-scan cooldown blocks the duplicate scan.
- [ ] **Reach 5 Stamps & Reset**: Scan until card reaches `5/5`, verify `"Free item unlocked: <reward>"` banner appears and customer receives both Web Push and Email. Tap **Redeem & Reset Card to 0**, verify `stamp_count` returns to `0`, `completed_count` increments by `1`, and `Rewards Redeemed` stat increases.
- [ ] **Festival Announcement & Cap Warning**: Open **Announcements** tab, select **Diwali** or **Sankranti**, verify reach count and cap warning behavior, send announcement, and confirm opted-in customers receive Web Push + Email.
- [ ] **WhatsApp Share**: Open **WhatsApp** tab, verify clipboard copy + saved group link launch on **Send to WhatsApp** and `https://wa.me/?text=...` on **Share via WhatsApp**.
- [ ] **Daily Reminder Cron**: Trigger manually with:
  ```bash
  curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://your-domain.vercel.app/api/cron/daily-reminders
  ```
  Verify customers with `1–4` stamps receive reminders, re-running the same day skips already-notified customers, and `404`/`410` push subscriptions are pruned.
- [ ] **Unsubscribe & Recovery**: Click the **Unsubscribe** link in any email footer to verify `email_enabled = false`; toggle settings on `/c/<qr-token>`; test `/recover` magic link email.
- [ ] **CSV Export & Telugu & Dark Mode**: Export customer CSV and verify `+91` phones and Telugu characters open cleanly; switch language to `తెలుగు` and theme to Dark mode across pages.
# Izzat-Collection
