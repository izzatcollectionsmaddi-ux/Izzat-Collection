# ShopCard — Owner-Managed Digital Loyalty Card App

A production-ready, 100% free-tier **Digital Loyalty Card web app (PWA)** built for small shop owners in India (kirana stores, boutiques, bakeries, cafés, salons, and more). No paid WhatsApp Business API or SMS fees required.

---

## Key Features

- **Owner-Only App (`/owner/login` & `/owner/dashboard`)**
  - Email + password login via Supabase Auth with per-IP & per-email rate limiting, **Forgot Password** email reset (`/owner/reset-password`), **Change Password**, and **Log Out** in Settings.
  - Unauthenticated access to `/owner/*` automatically redirects to `/owner/login`, protected by Supabase Row Level Security.
  - **Create & Share Customer Cards (`+ New Customer Card`)**: Add customers with Name, Email, and `+91` Phone (duplicate emails and duplicate phone numbers in the same shop are blocked), inspect the instant QR preview, **Send Card by Email**, **Share on WhatsApp** (`https://wa.me/?text=...`), or **Copy Card Link**.
  - Edit customer details or delete customers (with confirmation).
  - **Optional Self-Registration (`/s/<shop-slug>`)**: Off by default. When disabled, `/s/<shop-slug>` shows `"Please ask the shop to create your card."` Owners can turn `"Allow customers to register themselves"` on or off anytime in **Settings**.
  - **Live Camera QR Scanner (`html5-qrcode`)** + manual code fallback + **3-minute double-scan cooldown** + atomic stamp & redemption RPCs.
  - Searchable, sortable customer directory with **CSV export** (UTF-8 BOM + spreadsheet formula-injection protection).
  - **Offers & Announcements** with preset templates (*New Arrivals, Dasara, Diwali, Deepavali, Sankranti, Custom*) + daily free email cap warning.
  - **Free WhatsApp Broadcast**: Copies message to clipboard and opens the owner's saved WhatsApp Group/Channel link, or opens `https://wa.me/?text=...` to share to any chat.
- **Customer Digital Loyalty Card (`/c/<qr-token>`)**
  - Clean coupon-style card showing shop logo, reward text, connected 5-stamp progress tracker, and personal unguessable QR code.
  - Per-card PWA manifest (`/api/manifest/<token>`) + Service Worker (`/sw.js`) so saving to the Home Screen opens directly to the customer's card and works **offline** at the counter.
  - Clear iPhone Safari instructions explaining that Web Push on iOS requires **Share → Add to Home Screen** first.
  - Notification preferences & one-click unsubscribe (`/unsubscribe`).
- **Automated Notifications & Cron**
  - Instant Web Push on every stamp (`"Thanks! You now have 3/5 stamps."`) and instant Push + Email when a free gift is unlocked.
  - Daily 10:00 AM IST (`30 4 * * *` UTC) Vercel Cron for customers with `1–4` stamps, skipping anyone already notified that IST day, auto-removing `404`/`410` push subscriptions, and supporting **weekly** (default) or **daily** email reminder cadence.
- **Responsive English UI**
  - Warm light-first theme with optional Dark mode toggle, built mobile-first.

---

## Tech Stack (All Free Tier)

- **Framework**: Next.js 16 (App Router), React 19, Tailwind CSS v4
- **Database & Auth**: Supabase (Postgres, Email + Password Auth, Storage, Row Level Security)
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
2. In **Project Settings → API**, copy into `.env.local`:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-only!)
3. Open **SQL Editor** in Supabase and run the migration files in order:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_rpc_and_rate_limit.sql`
   3. `supabase/migrations/003_owner_only_and_self_registration.sql`
   4. `supabase/migrations/004_grant_table_privileges.sql`
4. In **Authentication → URL Configuration**:
   - Set **Site URL** to `https://your-domain.vercel.app` (or `http://localhost:3000` for local dev).
   - Add Redirect URLs for password reset links:
     - `http://localhost:3000/auth/callback`
     - `https://your-domain.vercel.app/auth/callback`
5. *(Recommended for production)* In **Authentication → SMTP Settings**, configure custom SMTP with your Resend or Brevo SMTP credentials so password reset emails are not capped by Supabase's built-in mailer.

### 3. Create the Owner Account (Choose Option A or Option B)

Do **not** commit real owner credentials into git or environment templates. Use placeholders or `.env.local` (which is gitignored).

- **Option A — Supabase Dashboard (Manual)**
  1. Go to **Authentication → Users → Add user** in your Supabase dashboard.
  2. Enter `<owner-email>` and a temporary `<owner-password>`.
  3. Tick **Auto Confirm User** and click **Create user**.
  4. Sign in at `/owner/login` and complete your shop details in **Settings**.

- **Option B — Bootstrap Script (`scripts/create-owner.ts`)**
  1. Temporarily set your owner credentials in `.env.local`:
     ```env
     OWNER_EMAIL=<owner-email>
     OWNER_PASSWORD=<temporary-strong-password>
     ```
  2. Run the idempotent script (safe to run more than once):
     ```bash
     npm run create-owner
     ```
     This creates or updates the auto-confirmed owner user via the Supabase Service Role key and creates an initial linked `shops` row if one does not exist yet.
  3. Clear or rotate the temporary credentials in `.env.local` once verified.

> **Important Security Note:** Change the temporary owner password after your first login from **Owner Dashboard → Settings → Change Password** (minimum 8 characters).

### 4. Generate Web Push VAPID Keys

Run:

```bash
npx web-push generate-vapid-keys
```

Copy the output into `.env.local`:

```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<your-generated-public-key>
VAPID_PRIVATE_KEY=<your-generated-private-key>
VAPID_SUBJECT=mailto:<your-email@example.com>
```

### 5. Email Provider Setup (Resend or Brevo Free Tier)

Our `src/lib/email/sendEmail.ts` helper supports swapping providers with `EMAIL_PROVIDER`:

- **Option A: Resend** (100 emails/day free)
  ```env
  EMAIL_PROVIDER=resend
  RESEND_API_KEY=<your-resend-key>
  EMAIL_FROM="Your Shop <noreply@yourdomain.com>"
  DAILY_EMAIL_CAP=100
  ```
- **Option B: Brevo** (300 emails/day free)
  ```env
  EMAIL_PROVIDER=brevo
  BREVO_API_KEY=<your-brevo-key>
  EMAIL_FROM="Your Shop <noreply@yourdomain.com>"
  DAILY_EMAIL_CAP=300
  ```
- **Option C: Local Testing (`console`)**: Set `EMAIL_PROVIDER=console` to log emails in the server terminal without sending real mail.

### 6. Secrets for Cron & Customer Links

Generate two random 32+ character secrets (e.g., `openssl rand -hex 32`):

```env
CRON_SECRET=<random-cron-secret>
CUSTOMER_MAGIC_SECRET=<random-magic-secret>
```

### 7. Run Locally

```bash
npm run dev
```

Visit `http://localhost:3000` (or `http://localhost:3000/owner/login`).

### 8. Optional: Load Seed Data

1. Create an owner user first using Step 3 (Option A or Option B).
2. Run `supabase/seed.sql` in the Supabase SQL Editor (it attaches sample customers and cards to the first user in `auth.users`).
3. Inspect the seeded customer cards (`/c/seed_qr_ananya_1001_demo`, `/c/seed_qr_kiran_1002_demo`, `/c/seed_qr_lakshmi_1003_demo`).

### 9. Deploy to Vercel + Enable 10:00 AM IST Cron

1. Push the repository to GitHub/GitLab and import it in [vercel.com](https://vercel.com).
2. Add the runtime environment variables from `.env.example` in **Vercel → Project Settings → Environment Variables** (set `NEXT_PUBLIC_APP_URL` to your `https://...vercel.app` URL; `OWNER_EMAIL` and `OWNER_PASSWORD` are only needed locally when running `npm run create-owner`).
3. `vercel.json` automatically schedules `/api/cron/daily-reminders` at `30 4 * * *` UTC (**10:00 AM IST**). Vercel sends `Authorization: Bearer <CRON_SECRET>` when `CRON_SECRET` is configured.

---

## Project Structure

```
public/
  manifest.webmanifest                     # Root PWA manifest
  sw.js                                    # Service worker (offline card cache + web push)
  icons/                                   # 192, 512, maskable, and Apple touch icons
scripts/
  create-owner.ts                          # Idempotent CLI to create owner + starter shop
supabase/
  migrations/
    001_initial_schema.sql                 # Tables, constraints, indexes, RLS, storage bucket
    002_rpc_and_rate_limit.sql             # Atomic stamp cooldown, reset RPC, rate limiter
    003_owner_only_and_self_registration.sql # Self-registration switch + per-shop unique phone
    004_grant_table_privileges.sql           # Role grants for service_role & authenticated
  seed.sql                                 # Sample shop, customers, cards, stamps, redemptions
src/
  proxy.ts                                 # Next.js 16 route protection for /owner/*
  app/
    page.tsx                               # Minimal owner entry page
    owner/
      login/page.tsx                       # Email + password owner login & Forgot Password
      reset-password/page.tsx              # Recovery reset password form
      dashboard/page.tsx                   # Protected owner dashboard
    s/[slug]/page.tsx                      # Optional customer self-registration (off by default)
    c/[token]/page.tsx                     # Customer digital loyalty card + QR + push + settings
    unsubscribe/page.tsx                   # One-click email/push opt-out
    api/...                                # Owner, customer card, QR, scan, push, cron APIs
  components/                              # UI components (owner, customer, shared)
  i18n/                                    # English UI copy dictionary
  lib/                                     # Supabase clients, validation, QR, push, email, CSV, IST time
  types/                                   # TypeScript database & view types
tests/                                     # Automated Vitest suite
```

---

## Verification & Test Checklist

Run the automated checks anytime:

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

Manual verification checklist:

- [ ] **Owner-Only Protection**: Visiting `/owner` or `/owner/dashboard` logged out redirects to `/owner/login`. Entering an invalid password shows an inline error and enforces rate limits after repeated attempts.
- [ ] **Owner Setup & Password Change**: Sign in at `/owner/login`, go to **Settings**, update your shop name, reward item, logo, and WhatsApp link, change your initial password under **Change Password**, and verify `"Allow customers to register themselves"` defaults to OFF (so `/s/<slug>` displays `"Please ask the shop to create your card."`).
- [ ] **Owner Creates Customer Card**: On **Customers**, tap **+ New Customer Card**, enter Name, Email, and `+91` Phone, confirm duplicates are blocked with clear errors, and test **Send Card by Email**, **Share on WhatsApp**, and **Copy Card Link** on the success modal.
- [ ] **Customer Card & Offline PWA**: Open `/c/<qr-token>`, verify 0/5 stamps, turn on Web Push notifications (on iPhone: Share → Add to Home Screen first), and verify Airplane Mode reload keeps the card and QR readable.
- [ ] **Owner Scan, Cooldown & Reset**: Scan the customer's QR, confirm 3-minute cooldown prevents immediate double-stamps, reach 5 stamps (`"You earned a FREE <item>!"`), and tap **Give Gift & Reset** to log redemption and return count to `0`.
- [ ] **Offers, WhatsApp & CSV Export**: Send a festival offer email/push, verify **Share on WhatsApp** copies and opens your group or `wa.me`, export customer CSV, and verify Edit Customer / Delete Customer actions.
- [ ] **Daily Reminder Cron**: Trigger `/api/cron/daily-reminders` with `Authorization: Bearer <CRON_SECRET>` and confirm customers with `1–4` stamps are notified once per IST day while expired `404`/`410` push subscriptions are pruned.
