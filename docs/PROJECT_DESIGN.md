# FitBharat (RKS GYM) — Project Design Document

> Version 1.1 · April 2026 · RKS Global

---

## Table of Contents

1. [Product Vision](#1-product-vision)
2. [User Roles & Access Matrix](#2-user-roles--access-matrix)
3. [System Architecture Diagram](#3-system-architecture-diagram)
4. [Database ER Diagram](#4-database-er-diagram)
5. [Complete Database Schema](#5-complete-database-schema)
6. [Module Screenshots & UI Guide](#6-module-screenshots--ui-guide)
7. [Core Business Flows](#7-core-business-flows)
8. [Credit Economy Design](#8-credit-economy-design)
9. [API Design Principles](#9-api-design-principles)
10. [Folder & File Reference](#10-folder--file-reference)

---

## 1. Product Vision

**FitBharat** is India's first credit-based fitness aggregator. It removes the barrier of per-facility memberships by letting users carry a single **Bharat Credit** wallet across any partner gym, yoga studio, or fitness club.

**Core Value Proposition:**
- **Users** — One wallet, hundreds of facilities. Book any slot in seconds.
- **Partners** — Zero chargebacks. Guaranteed credit settlement. Real-time analytics.
- **RKS Global** — Revenue from credit spread + platform subscription.

**Rate:** 1 INR = 1 Bharat Credit

---

## 2. User Roles & Access Matrix

| Feature | USER (Sky Blue) | PARTNER (Orange) | ADMIN (Gray) | MARKETING (Yellow) |
|---------|:-:|:-:|:-:|:-:|
| Discover facilities on map | ✓ | — | — | — |
| Book / cancel slots | ✓ | — | — | — |
| Wallet top-up & ledger | ✓ | — | — | — |
| View own bookings + QR | ✓ | — | — | — |
| Manage own facility | — | ✓ | — | — |
| Create / manage slots | — | ✓ | ✓ | — |
| Check-in via QR scan | — | ✓ | — | — |
| Request payout | — | ✓ | — | — |
| Full facility CRUD | — | — | ✓ | — |
| User role management | — | — | ✓ | — |
| Approve payouts | — | — | ✓ | — |
| Discover gyms via pincode (OSM) | — | — | ✓ | ✓ |
| Lead tracking & invite emails | — | — | ✓ | ✓ |
| Promo code management | — | — | ✓ | ✓ |

**Role Assignment:** Set via Admin panel. Default role for new phone registrations: `USER`.  
**Super Admin:** Phone `9654946353` — cannot be demoted.

---

## 3. System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                         USER'S BROWSER                               │
│                                                                       │
│  React 18 + Vite + TypeScript                                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────────────────┐   │
│  │  User    │ │ Partner  │ │  Admin   │ │   Marketing           │   │
│  │  Module  │ │  Module  │ │  Module  │ │   Module              │   │
│  │ Sky Blue │ │  Orange  │ │   Gray   │ │   Yellow              │   │
│  └──────────┘ └──────────┘ └──────────┘ └───────────┬───────────┘   │
│                                                      │               │
│  React Query (generated hooks) ← Orval ← OpenAPI    │ Direct fetch  │
└─────────────────────┬────────────────────────────────┼──────────────┘
                      │  HTTPS via Replit Reverse Proxy │
                      │  Path: /api/*                   │
                      ▼                                 ▼
┌──────────────────────────────┐    ┌───────────────────────────────────┐
│  API SERVER                  │    │  External OSM Services (free)     │
│  (Express + TypeScript)      │    │                                   │
│                              │    │  ┌─────────────────────────────┐  │
│  ┌──────────┐ ┌───────────┐  │    │  │  Nominatim (OpenStreetMap)  │  │
│  │ session  │ │requireRole│  │    │  │  Pincode → lat/lng geocoding│  │
│  │middleware│ │middleware │  │    │  └─────────────────────────────┘  │
│  └──────────┘ └───────────┘  │    │                                   │
│                              │    │  ┌─────────────────────────────┐  │
│  ┌──────────┐ ┌───────────┐  │    │  │  Overpass API (OSM)         │  │
│  │ email.ts │ │distance.ts│  │    │  │  Query real gyms/yoga/clubs │  │
│  │(Nodemailer│ │(Haversine)│  │    │  │  within 5km of pincode      │  │
│  └──────────┘ └───────────┘  │    │  └─────────────────────────────┘  │
└──────────────────┬───────────┘    └───────────────────────────────────┘
                   │  Drizzle ORM
                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                 PostgreSQL Database (Replit Managed)                  │
│                                                                       │
│  users · sessions · wallets · credit_ledger · facilities             │
│  slots · bookings · payouts · notifications · leads                  │
└──────────────────────────────────────────────────────────────────────┘
                   │
                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                       Email (SMTP)                                    │
│                                                                       │
│  Nodemailer → SMTP Provider (Gmail / custom)                         │
│  → Partner invite emails (to facility contact)                       │
│  → Sales alerts (to sales@rksglobal.co.in)                          │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 4. Database ER Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          FitBharat — Entity Relationship Diagram             │
└─────────────────────────────────────────────────────────────────────────────┘

┌──────────────┐                 ┌───────────────────┐
│    users     │                 │     sessions      │
├──────────────┤                 ├───────────────────┤
│ id (PK, UUID)│◄────────────────│ id (PK, text)     │
│ phone        │  1:N            │ user_id (FK)      │
│ full_name    │                 │ created_at        │
│ role         │                 │ expires_at        │
│ is_super_    │                 └───────────────────┘
│   admin      │
│ created_at   │                 ┌───────────────────┐
└──────┬───────┘                 │     wallets       │
       │                         ├───────────────────┤
       │ 1:1                     │ user_id (PK+FK)   │
       ├────────────────────────►│ balance           │
       │                         │ bonus_balance     │
       │                         │ updated_at        │
       │                         └───────────────────┘
       │
       │ 1:N                     ┌───────────────────┐
       ├────────────────────────►│  credit_ledger    │
       │                         ├───────────────────┤
       │                         │ id (PK, UUID)     │
       │                         │ user_id (FK)      │
       │                         │ amount (signed)   │
       │                         │ type              │
       │                         │ balance_after     │
       │                         │ description       │
       │                         │ created_at        │
       │                         └───────────────────┘
       │
       │ 1:N (owner)             ┌───────────────────┐
       ├────────────────────────►│   facilities      │
       │                         ├───────────────────┤
       │                         │ id (PK, UUID)     │
       │                         │ name              │
       │                         │ type GYM/YOGA/CLUB│
       │                         │ address           │
       │                         │ city              │
       │                         │ latitude          │
       │                         │ longitude         │
       │                         │ base_credit_cost  │
       │                         │ rating            │
       │                         │ amenities []      │
       │                         │ image_url         │
       │                         │ owner_id (FK→user)│
       │                         │ created_at        │
       │                         └────────┬──────────┘
       │                                  │ 1:N
       │                                  ▼
       │                         ┌───────────────────┐
       │                         │      slots        │
       │                         ├───────────────────┤
       │                         │ id (PK, UUID)     │
       │                         │ facility_id (FK)  │
       │                         │ start_time        │
       │                         │ end_time          │
       │                         │ total_capacity    │
       │                         │ current_occupancy │
       │                         │ credit_cost       │
       │                         │ activity_name     │
       │                         │ is_peak_hour      │
       │                         │ created_at        │
       │                         └────────┬──────────┘
       │                                  │ 1:N
       │ 1:N (user)                       ▼
       └──────────────┐         ┌───────────────────┐
                      │         │     bookings      │
                      └────────►├───────────────────┤
                                │ id (PK, UUID)     │
                                │ user_id (FK)      │
                                │ slot_id (FK)      │
                                │ status            │
                                │  BOOKED           │
                                │  ATTENDED         │
                                │  CANCELLED        │
                                │ credits_charged   │
                                │ created_at        │
                                └───────────────────┘

       ┌──────────────┐          ┌───────────────────┐
       │    users     │          │     payouts       │
       │  (PARTNER    │          ├───────────────────┤
       │   role)      │─────────►│ id (PK, UUID)     │
       └──────────────┘ 1:N      │ owner_id (FK)     │
                                 │ amount_credits    │
                                 │ status            │
                                 │  PENDING          │
                                 │  PAID             │
                                 │  FAILED           │
                                 │ reference         │
                                 │ requested_at      │
                                 │ paid_at           │
                                 └───────────────────┘

       ┌──────────────┐          ┌───────────────────┐
       │    users     │          │  notifications    │
       └──────────────┘─────────►├───────────────────┤
                        1:N      │ id (PK, UUID)     │
                                 │ user_id (FK)      │
                                 │ type              │
                                 │ title             │
                                 │ body              │
                                 │ metadata (JSONB)  │
                                 │ read_at           │
                                 │ created_at        │
                                 └───────────────────┘

       ┌────────────────────────────────────────────────────────────────┐
       │                          leads                                  │
       │  (standalone — no FK to users; sourced from OSM or manual)    │
       ├────────────────────────────────────────────────────────────────┤
       │ id (PK, UUID)                                                  │
       │ name                   ← from OSM "name" tag or manual entry  │
       │ type  GYM | YOGA | CLUB ← classified from OSM leisure/sport   │
       │ address                ← from OSM addr:* tags                 │
       │ city                   ← from OSM or Nominatim geocode result │
       │ pincode                ← searched pincode                     │
       │ contact_name           ← manually added by marketing staff    │
       │ contact_email          ← required to send invite email        │
       │ contact_phone          ← from OSM phone tag (if available)    │
       │ status  DISCOVERED → INVITED → REGISTERED                     │
       │ invited_at             ← set when invite email sent           │
       │ registered_at          ← set when partner-register submitted  │
       │ created_by  (name string, not FK)                             │
       │ created_at                                                    │
       └────────────────────────────────────────────────────────────────┘
```

---

## 5. Complete Database Schema

### `users`

```sql
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone         TEXT NOT NULL UNIQUE,
  full_name     TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'USER',
               -- USER | PARTNER | ADMIN | MARKETING
  is_super_admin BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### `sessions`

```sql
CREATE TABLE sessions (
  id         TEXT PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
```

### `wallets`

```sql
CREATE TABLE wallets (
  user_id       UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  balance       INTEGER NOT NULL DEFAULT 0,
  bonus_balance INTEGER NOT NULL DEFAULT 0,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### `credit_ledger`

```sql
CREATE TABLE credit_ledger (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount        INTEGER NOT NULL,      -- positive = credit, negative = debit
  type          TEXT NOT NULL,         -- TOPUP | BOOKING | REFUND | BONUS
  balance_after INTEGER NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### `facilities`

```sql
CREATE TABLE facilities (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name             TEXT NOT NULL,
  type             TEXT NOT NULL,     -- GYM | YOGA | CLUB
  address          TEXT NOT NULL,
  city             TEXT NOT NULL,
  latitude         DOUBLE PRECISION NOT NULL,
  longitude        DOUBLE PRECISION NOT NULL,
  base_credit_cost INTEGER NOT NULL,
  rating           DOUBLE PRECISION NOT NULL DEFAULT 4.5,
  amenities        TEXT[] NOT NULL DEFAULT '{}',
  image_url        TEXT NOT NULL,
  owner_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### `slots`

```sql
CREATE TABLE slots (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id       UUID NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
  start_time        TIMESTAMPTZ NOT NULL,
  end_time          TIMESTAMPTZ NOT NULL,
  total_capacity    INTEGER NOT NULL,
  current_occupancy INTEGER NOT NULL DEFAULT 0,
  credit_cost       INTEGER NOT NULL,
  activity_name     TEXT,
  is_peak_hour      BOOLEAN NOT NULL DEFAULT false,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### `bookings`

```sql
CREATE TABLE bookings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot_id         UUID NOT NULL REFERENCES slots(id) ON DELETE CASCADE,
  status          TEXT NOT NULL DEFAULT 'BOOKED',
                 -- BOOKED | ATTENDED | CANCELLED
  credits_charged INTEGER NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### `payouts`

```sql
CREATE TABLE payouts (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_credits INTEGER NOT NULL,
  status         TEXT NOT NULL DEFAULT 'PENDING',
               -- PENDING | PAID | FAILED
  reference      TEXT,
  requested_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_at        TIMESTAMPTZ
);
```

### `notifications`

```sql
CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
             -- BOOKING_NEW | BOOKING_CANCELLED | PAYOUT_REQUESTED | PAYOUT_PAID
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  metadata   JSONB DEFAULT '{}',
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### `leads`

```sql
CREATE TABLE leads (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL,
  type           TEXT NOT NULL,           -- GYM | YOGA | CLUB
  address        TEXT NOT NULL,
  city           TEXT NOT NULL,
  pincode        TEXT NOT NULL,
  contact_name   TEXT,
  contact_email  TEXT,                    -- required to send invite email
  contact_phone  TEXT,
  status         TEXT NOT NULL DEFAULT 'DISCOVERED',
               -- DISCOVERED | INVITED | REGISTERED
  invited_at     TIMESTAMP,
  registered_at  TIMESTAMP,
  created_by     TEXT,
  created_at     TIMESTAMP NOT NULL DEFAULT now()
);
```

---

## 6. Module Screenshots & UI Guide

### Module A — Login / Authentication (Public)

**Path:** `/login`  
**Accessible to:** Everyone

The entry point for all users. Split-screen layout:
- **Left:** FitBharat orange brand panel with tagline
- **Right:** Phone number input → OTP verification card

```
┌─────────────────┬─────────────────────────────┐
│                 │                             │
│  FitBharat      │  Get Started                │
│                 │  ─────────────────────      │
│  One pass.      │  Phone Number               │
│  Every gym &    │  [ 9876543210        ]      │
│  yoga studio    │                             │
│  in your city.  │  [  Continue →  ]           │
│                 │                             │
│  (orange bg)    │  (white card)               │
└─────────────────┴─────────────────────────────┘
```

---

### Module B — User Module (Sky Blue)

**Roles:** USER  
**Path prefix:** `/` (discover), `/wallet`, `/bookings`

#### B1 — Discover (Home)

Full-screen split: interactive Leaflet map on left, facility list panel on right.

```
┌────────────────────────────┬───────────────────────────────┐
│                            │  USER MODULE                  │
│                            │  Aarav Kumar  •  📞 98765    │
│    [Leaflet Map]           │                               │
│                            │  📍 Discovering near you     │
│    🔵 Gym markers          │  ─────────────────────────── │
│    🟢 Yoga markers         │  [All] [Gyms] [Yoga] [Club]  │
│    🟣 Club markers         │                               │
│                            │  (search bar — if >5 items)  │
│    Clicking marker shows   │  [ 🔍 Search by name…   ]    │
│    facility popup          │                               │
│                            │  [Facility Card 1]           │
│                            │  [Facility Card 2]           │
│                            │  [Facility Card 3]           │
│                            │  ...                         │
└────────────────────────────┴───────────────────────────────┘
```

**Name Search Logic:** The search bar renders only when the facility list contains **more than 5 items** (or when already typing). This keeps the UI clean when local results are sparse.

#### B2 — Wallet

Shows current Bharat Credit balance, bonus credits, top-up button (quick amounts + custom), and full transaction ledger with signed amounts color-coded (green = credit, red = debit).

#### B3 — My Bookings

Timeline of upcoming and past bookings. Each booking shows:
- Facility name + type badge
- Slot time and activity name
- QR code button (for check-in at facility)
- Status badge: BOOKED / ATTENDED / CANCELLED
- Cancel button (for future bookings)

---

### Module C — Partner Module (Orange)

**Roles:** PARTNER  
**Path prefix:** `/partner`

```
┌─────────────────────────────────────────────────────────────┐
│  PARTNER MODULE  │  FitZone Gym  •  Raj Mehta               │
├─────────────────────────────────────────────────────────────┤
│  Dashboard   │  Slots   │  Check-ins   │  Payouts           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  📊 Today's Stats                                           │
│  ┌──────────┐  ┌───────────┐  ┌──────────────┐            │
│  │  12      │  │  8        │  │  240         │            │
│  │ Bookings │  │ Attended  │  │  Credits     │            │
│  └──────────┘  └───────────┘  └──────────────┘            │
│                                                             │
│  📅 Slot Management — create / delete time slots           │
│                                                             │
│  ✅ Check-in Terminal — scan user QR to mark attended      │
│                                                             │
│  💳 Payout History — request INR settlement                │
└─────────────────────────────────────────────────────────────┘
```

---

### Module D — Admin Module (Gray)

**Roles:** ADMIN  
**Path prefix:** `/admin`

```
┌─────────────────────────────────────────────────────────────┐
│  CONTROL TOWER  │  Super Admin                              │
├─────────────────────────────────────────────────────────────┤
│  Overview  │  Facilities  │  Users  │  Payouts              │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Platform KPIs                                              │
│  ┌──────────┐  ┌───────────┐  ┌──────────────┐            │
│  │ Users    │  │ Facilities│  │ Total Credits │            │
│  │  142     │  │   18      │  │   48,200     │            │
│  └──────────┘  └───────────┘  └──────────────┘            │
│                                                             │
│  Facilities CRUD — Add / Edit / Delete with full form      │
│  (name, type GYM/YOGA/CLUB, city, lat/lng, credits, etc.) │
│                                                             │
│  User Management — view all, change roles                  │
│                                                             │
│  Payouts — approve / reject PENDING payout requests        │
└─────────────────────────────────────────────────────────────┘
```

---

### Module E — Marketing Module (Yellow/Amber)

**Roles:** MARKETING, ADMIN  
**Path:** `/marketing`  
**Tabs:** Lead Discovery | Promo Codes

#### E1 — Lead Discovery Tab

The Lead Discovery tab has two stacked sections:

**Section 1 — Discover Facilities Near Pincode** (collapsible yellow card at top)

```
┌─────────────────────────────────────────────────────────────┐
│  🔭 Discover Facilities Near Pincode  [powered by OSM]  ∧  │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  [ 📍 560001    ]  [ All Types ▼ ]  [ 🔍 Search ]         │
│                                                             │
│  Found 8 facilities near 560001                            │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐ │
│  │  Gold's Gym  ·  GYM                  [ Add as Lead ] │ │
│  │  📍 MG Road, Bengaluru               ☎ 080-4123...  │ │
│  │  🌐 goldsgym.in                                      │ │
│  └───────────────────────────────────────────────────────┘ │
│  ┌───────────────────────────────────────────────────────┐ │
│  │  Yoga Tree  ·  YOGA         [ Already tracked ]      │ │
│  │  📍 Indiranagar, Bengaluru                           │ │
│  └───────────────────────────────────────────────────────┘ │
│  ┌───────────────────────────────────────────────────────┐ │
│  │  FitClub HSR  ·  CLUB                [ Add as Lead ] │ │
│  │  📍 HSR Layout, Bengaluru             ☎ 080-2234...  │ │
│  └───────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

**"Add as Lead" dialog** opens with OSM data pre-filled (name, type, address, city, pincode, phone). Staff adds the contact email → Save → lead appears in the tracked list below.

**Section 2 — Your Leads** (existing leads from DB)

```
┌─────────────────────────────────────────────────────────────┐
│  KPI Strip                                                   │
│  [ 24 Total ] [ 18 Discovered ] [ 4 Invited ] [ 2 Reg'd ]  │
│                                                             │
│  Filters: [Pin Code] [Type ▼] [Status ▼]   [+ Add Lead]   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  FitZone Gym · GYM             [ Send Invite ]      │   │
│  │  📍 Andheri West, 400053 · ✉ owner@fitzone.com     │   │
│  │  Status: DISCOVERED                                 │   │
│  └─────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Zen Yoga · YOGA                [ Invited ✓ ]       │   │
│  │  📍 Bandra, 400050                                  │   │
│  │  Status: INVITED                                    │   │
│  └─────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  PowerFit Club · CLUB            [ Registered ✓ ]   │   │
│  │  📍 Koramangala, 560034                             │   │
│  │  Status: REGISTERED                                 │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

#### E2 — Promo Codes Tab

Code generator (prefix, type FLAT/PERCENT, discount, max uses) + full list of all codes with usage progress bars and copy buttons.

---

### Module F — Partner Registration (Public Landing)

**Path:** `/partner-register`  
**Accessible to:** Everyone (no login required)

Orange gradient header, 3-benefit strip, then a two-column registration form.

```
┌─────────────────────────────────────────────────────────────┐
│              Join FitBharat Network                          │
│     Connect your facility to fitness enthusiasts            │
│                                                             │
│  📈 More Customers  💳 Guaranteed Payments  📊 Analytics   │
│                                                             │
│  Partner Registration Form                                  │
│  ┌─────────────────────┐  ┌────────────────────────────┐  │
│  │ Facility Name *     │  │ Facility Type *            │  │
│  └─────────────────────┘  └────────────────────────────┘  │
│  ┌─────────────────────┐  ┌────────────────────────────┐  │
│  │ Owner Name *        │  │ Business Email *           │  │
│  └─────────────────────┘  └────────────────────────────┘  │
│  ...                                                        │
│  [ Submit Registration ]                                    │
└─────────────────────────────────────────────────────────────┘
```

On submit: sales alert email to sales@rksglobal.co.in + success confirmation screen. If accessed via `?ref=<leadId>` from an invite email, the corresponding lead's status is updated to `REGISTERED`.

---

## 7. Core Business Flows

### Flow 1: User Books a Slot

```
User opens app
  → Login (phone + OTP)
  → Discover page loads map (Haversine 5km radius, sorted nearest)
  → User taps facility on map or list
  → Facility detail sheet slides up
  → User selects an available slot
  → Confirmation dialog shows credit cost
  → User confirms → POST /api/bookings
  → credits_charged deducted from wallet
  → credit_ledger entry created (type: BOOKING, negative)
  → Booking created (status: BOOKED)
  → slot.current_occupancy incremented
  → User sees QR code in My Bookings
```

### Flow 2: Partner Check-in

```
User arrives at facility
  → Shows QR code on phone (contains booking ID)
  → Partner scans QR on their device
  → Partner app calls POST /api/bookings/:id/checkin
  → Booking status → ATTENDED
  → Notification sent to user
```

### Flow 3: Partner Requests Payout

```
Partner clicks "Request Payout" in Partner Hub
  → Enters amount in credits
  → POST /api/payouts
  → Payout created (status: PENDING)
  → Admin sees it in Control Tower → Payouts
  → Admin approves → PATCH /api/payouts/:id
  → Payout status → PAID, paidAt set, reference stored
  → Notification sent to partner
```

### Flow 4: OSM Pincode Discovery → Lead → Registered Partner

```
Marketing staff opens Marketing Hub → Lead Discovery tab
  → Enters pincode (e.g. 400001 Mumbai) + selects type
  → Clicks Search
      │
      ▼
  Browser calls Nominatim API
  → Pincode geocoded to lat/lng
      │
      ▼
  Browser calls Overpass API
  → Facilities with matching tags returned
  → Deduplicated by name, OSM data parsed
      │
      ▼
  Results list shown (name, address, phone, website)
  → "Already tracked" badge if name matches existing lead
  → "Add as Lead" button for new discoveries
      │
      ▼
  Staff clicks "Add as Lead"
  → Dialog opens pre-filled with OSM data
  → Staff adds contact email (required for invite)
  → Saves → POST /api/leads → lead status: DISCOVERED
      │
      ▼
  Staff clicks "Send Invite" from leads list
  → POST /api/leads/:id/invite
  → Branded HTML email sent to facility contact
  → Lead status → INVITED, invitedAt set
      │
      ▼
  Facility owner clicks link in email
  → Opens /partner-register?ref=<leadId>
  → Fills out Partner Registration Form
  → Submits → POST /api/partner-register
  → Sales alert email → sales@rksglobal.co.in
  → Lead status → REGISTERED, registeredAt set
      │
      ▼
  RKS team manually:
  → Creates facility in Admin panel
  → Assigns owner role to new user account
  → Facility appears on user discovery map
```

---

## 8. Credit Economy Design

| Action | Effect on Wallet |
|--------|-----------------|
| Top-up (INR → Credits) | +credits (TOPUP ledger entry) |
| Book a slot | −credit_cost (BOOKING ledger entry) |
| Cancel booking (future) | +credit_cost refund (REFUND ledger entry) |
| Bonus credits (promo) | +bonus_balance (BONUS ledger entry) |
| Partner payout (INR) | Settled externally; platform records reference |

**Ledger entry type codes:**

| Type | Description |
|------|-------------|
| `TOPUP` | User purchased credits via payment gateway |
| `BOOKING` | Slot booked (negative amount) |
| `REFUND` | Booking cancelled; credits returned |
| `BONUS` | Promotional / referral credits |

---

## 9. API Design Principles

1. **Contract-first:** All routes are defined in `lib/api-spec/openapi.yaml` before implementation.
2. **Codegen:** React Query hooks and Zod schemas are auto-generated via Orval. Clients never write fetch calls manually.
3. **Role guards:** `requireRole(['ADMIN', 'MARKETING'])` middleware applied at route level — not in business logic.
4. **Proximity search:** Haversine formula in `distance.ts` computes distance server-side. Default radius: 5km. Results sorted nearest-first.
5. **Signed amounts:** `credit_ledger.amount` is always signed (positive = added, negative = deducted). `balance_after` is a snapshot for audit trail.
6. **Graceful degradation:** Email sends fail silently (logged, not thrown) so booking/invite flows are never blocked by SMTP issues.
7. **Client-side OSM calls:** Pincode discovery (Nominatim + Overpass) is called directly from the browser, not proxied through the API server. This keeps the backend simple, avoids rate-limit attribution issues, and costs nothing — both services are free and public. OSM data is read-only; no credentials are needed.

---

## 10. Folder & File Reference

### Key Source Files

| File | Purpose |
|------|---------|
| `artifacts/api-server/src/index.ts` | Express app bootstrap, port binding |
| `artifacts/api-server/src/routes/index.ts` | Mounts all route modules |
| `artifacts/api-server/src/routes/auth.ts` | OTP send/verify, me, logout |
| `artifacts/api-server/src/routes/facilities.ts` | Facility search + CRUD |
| `artifacts/api-server/src/routes/bookings.ts` | Book, cancel, check-in |
| `artifacts/api-server/src/routes/wallet.ts` | Balance, top-up, ledger |
| `artifacts/api-server/src/routes/leads.ts` | Lead CRUD + invite |
| `artifacts/api-server/src/middlewares/session.ts` | Auth middleware + requireRole |
| `artifacts/api-server/src/lib/email.ts` | Nodemailer email service |
| `artifacts/api-server/src/lib/distance.ts` | Haversine distance function |
| `artifacts/fitbharat/src/App.tsx` | React Router route tree |
| `artifacts/fitbharat/src/pages/home.tsx` | User Discover module |
| `artifacts/fitbharat/src/pages/wallet.tsx` | Wallet module |
| `artifacts/fitbharat/src/pages/partner.tsx` | Partner Hub |
| `artifacts/fitbharat/src/pages/admin.tsx` | Control Tower (Admin) |
| `artifacts/fitbharat/src/pages/marketing.tsx` | Marketing Hub (OSM discovery + leads + promos) |
| `artifacts/fitbharat/src/pages/partner-register.tsx` | Public partner registration |
| `lib/api-spec/openapi.yaml` | Full OpenAPI 3.0 spec |
| `lib/api-client-react/src/generated/api.ts` | Generated React Query hooks |
| `lib/api-client-react/src/generated/api.schemas.ts` | Generated Zod schemas |
| `lib/db/src/schema/index.ts` | Drizzle schema barrel export |
| `docs/DEVELOPER_GUIDE.md` | Developer & deployment guide |
| `docs/PROJECT_DESIGN.md` | This document |

### OSM-Related Functions (in `marketing.tsx`)

| Function | Purpose |
|----------|---------|
| `geocodePincode(pincode)` | Nominatim: pincode → `{lat, lon, city}` |
| `buildOverpassQuery(lat, lon, type, radius)` | Generates Overpass QL query string |
| `classifyOsmElement(element)` | Maps OSM tags to GYM / YOGA / CLUB |
| `osmToPlace(element)` | Parses raw OSM element to `DiscoveredPlace` |
| `PincodeDiscover` component | Full search UI: input → results → Add as Lead |

---

*Document maintained by RKS Global Engineering. Last updated: April 2026 (v1.1 — Added OSM pincode discovery, updated architecture, leads flow, and role matrix).*
