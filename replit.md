# FitBharat — RKS GYM

## Overview

Full-stack fitness aggregator MVP. Users buy "Bharat Credits" (₹10 = 1 credit), discover nearby gyms/yoga studios on a map, atomically book slots, view wallet/ledger, and check in via rotating mock TOTP QR. Gym partners can list their facilities, manage slots, track earnings, request payouts, and receive in-app notifications. Includes a referral program, device-fingerprint fraud prevention ("Remember this device" — skip OTP on recognised devices), split login/register flow (`isNewUser` routing), login geolocation tracking, notification system (7 types + broadcast), AI Content Studio for marketing, and 88 Vitest unit tests.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js**: 24
- **API**: Express 5 + Zod validation + Orval codegen from OpenAPI spec
- **Database**: PostgreSQL + Drizzle ORM (schema-push workflow)
- **Frontend**: React + Vite + Tailwind + shadcn/ui + Leaflet map + react-leaflet
- **Auth**: Mock OTP (always `123456`) with cookie session (`fb_session`, 30d TTL)
- **Build**: esbuild (api-server), Vite (web)

## Credit Rate

**₹10 = 1 Bharat Credit**  
Welcome bonus: 100 credits. Referral bonus: +10 to both sides.

## DB Schema (lib/db/src/schema/)

| Table | Purpose |
|---|---|
| users | Phone-based accounts; role: USER/PARTNER/ADMIN/MARKETING; isSuperAdmin flag; device_id (device lock); referral_code (8-char unique); referred_by_id; **lastLoginAt, lastLoginLat, lastLoginLon** (updated on every login) |
| wallets | balance + bonusBalance per user |
| credit_ledger | TOPUP / BOOKING / REFUND / BONUS / REFERRAL_BONUS entries |
| facilities | Gyms & yoga studios with ownerId for partner |
| slots | Bookable time windows per facility |
| bookings | Atomic reservations with credit deduction |
| sessions | Cookie session store |
| payouts | Partner payout requests + settlement |
| notifications | In-app partner inbox events |
| referrals | referrer_id, new_user_id, reward_status (AWARDED/PENDING/FAILED) |
| osm_locations | **11,072** fitness locations — 1,044 from OSM + 10,000 from CSV + 28 manual (Gaur City 2/GNW/Noida); unique on (name, lat, lon); bigint PK; 98 cities; 5 regions |
| leads | Marketing prospects with contact info and invite status |

## OSM Facility Database

- **Total**: 11,044 records across 98 cities
- **Regions**: Delhi_NCR, Mumbai_NCR, Bengaluru, Bihar, Other_India
- **Types**: GYM, YOGA, CLUB
- **Sources**: osm, Google Maps, Social Media, Business Directory, Public Records
- **Unique constraint**: (name, latitude, longitude) — used for idempotent upserts

## API Routes (all under /api)

### Auth
- `POST /auth/otp/request` — send mock OTP; returns `{ sent, devOtp, isNewUser }` so frontend routes to login vs register form
- `POST /auth/otp/verify` — verify OTP, create session, 100-credit welcome bonus, save `lat`/`lon` + `lastLoginAt`
- `POST /auth/device-login` — skip OTP: verifies `deviceId` matches DB record, creates session (used by "Remember this device")
- `POST /auth/logout`
- `GET /me`
- `PATCH /me` — update `fullName` (authenticated)

### AI Marketing (ADMIN / MARKETING)
- `POST /ai/marketing-content` — stream 3 ad/content variations (SSE); body: `{ gymName, goal, tone, channel }`
- `POST /ai/gym-description` — stream a gym listing description; body: `{ gymName, location, facilities }`
- Uses Replit AI OpenAI integration (`gpt-4o-mini`); streams via `text/event-stream`

### Wallet
- `GET /wallet`
- `POST /wallet/topup` — `{ amountInr }` → credits (₹10 = 1 credit)
- `GET /wallet/ledger`
- `GET /wallet/referrals`

### Facilities (public)
- `GET /facilities/search?lat&lon&radiusKm&type` — Haversine 5km search
- `GET /facilities/featured`
- `GET /facilities/stats`
- `GET /facilities/:id`

### OSM Facility Discovery
- `GET /osm/facilities?pincode?&city?&type&limit&offset` — query local DB
- `GET /osm/facilities/nearby?lat&lon&radius&type` — Haversine from coords
- `GET /osm/cities` — distinct cities with facility count (sorted by count desc)
- `GET /osm/stats` — breakdown by region × type
- `POST /sync-data` — trigger live OSM refresh (ADMIN)
- `POST /facility/update-owner` — assign owner to OSM facility
- `POST /facility/mark-verified` — mark OSM facility as verified

### Bookings
- `POST /bookings/reserve` — atomic: row-locks slot + wallet
- `GET /bookings`, `GET /bookings/summary`
- `GET /bookings/:id`
- `POST /bookings/:id/cancel` — refunds credits
- `GET /bookings/:id/checkin` — rotating 30s mock TOTP code

### Partner Admin
- `GET/POST /admin/facilities`
- `GET/POST /admin/facilities/:id/slots`
- `DELETE /admin/slots/:id`
- `GET /admin/earnings`
- `GET/POST /admin/payouts`
- `POST /admin/payouts/:id/mark-paid`
- `GET /admin/notifications`, `GET /admin/notifications/unread-count`
- `POST /admin/notifications/read-all`, `POST /admin/notifications/:id/read`

### Control Tower (ADMIN)
- `GET /admin-panel/users` — user registry with lastLoginAt/Lat/Lon
- `GET /admin-panel/overview` — platform KPIs
- `POST /admin-panel/users/:id/reset-device`
- `POST /admin-panel/users/:id/change-role`

## Frontend Pages (/artifacts/fitbharat/src/pages/)

| Route | Page | Role |
|---|---|---|
| /login | Phone + OTP sign-in (captures geolocation silently on mount) | Public |
| / | Map discovery (Leaflet) — full-width 3-col grid, map as overlay | All |
| /facility/:id | Detail + slot booking | All |
| /wallet | Balance, top-up, ledger | All |
| /bookings | List with status filters + summary stats | All |
| /bookings/:id | Detail + rotating QR check-in + cancel | All |
| /partner | Partner QR check-in desk (scan/manual entry) | PARTNER, ADMIN |
| /admin | Partner Hub — facility management, slots, earnings | PARTNER, ADMIN |
| /admin-panel | Control Tower — KPIs, user registry (with last-login location), facility registry | ADMIN |
| /marketing | Marketing Hub — **city + pincode discovery**, lead management, promo codes, referrals, **AI Content Studio** | MARKETING, ADMIN |
| /profile | User profile — name edit, referral code, wallet summary | All (authenticated) |
| /partner-register | Public partner self-registration (no auth) | Public |

## Marketing Hub — Facility Discovery

Two search modes in the Lead Discovery tab:
1. **By pincode** (6 digits) → Nominatim geocode → local DB (Haversine 5km) → fallback live Overpass
2. **By city** (dropdown, 98 cities with count) → instant `GET /api/osm/facilities?city=...` query

City dropdown is populated via `useQuery(["osm-cities"])` → `GET /api/osm/cities` (public, no auth). Uses the shadcn `Select` component for reliable rendering inside the Replit proxy iframe. The label shows `City (98)` when loaded. Selecting a city without a pincode triggers a city-scoped search returning up to 150 results instantly from the local DB.

## Admin Panel — Last Login Location

The Control Tower Users tab shows a "Last Login" column with:
- Date and time of last login
- Clickable GPS coordinates (📍 lat, lon) → Google Maps link
- `—` for users who have not logged in since the feature was deployed

## Notification Events

| Type | Icon | Recipient | Trigger |
|---|---|---|---|
| BOOKING_NEW | 🏋️ | Partner | User books a slot at their facility |
| BOOKING_CANCELLED | ❌ | Partner | A booking at their facility is cancelled |
| PAYOUT_REQUESTED | ⏳ | Partner | Partner requests a payout |
| PAYOUT_PAID | 💰 | Partner | Ops marks payout as settled |
| PARTNER_REQUEST | 🤝 | All ADMIN + MARKETING users | New partner registration form submitted |
| BOOKING_REMINDER | ⏰ | User | Cron fires 55-65 min before a booking's slot start time |
| PROMO_OFFER | 🎁 | All users | Marketing broadcasts a promo via `/notifications/broadcast` |

### Notification Routes
- `GET /admin/notifications` — all notifications for logged-in user (unreadOnly query param)
- `GET /admin/notifications/unread-count` — `{ count }` (polled every 15s by bell)
- `POST /admin/notifications/read-all` — mark all read
- `POST /admin/notifications/:id/read` — mark one read
- `POST /notifications/broadcast` — ADMIN/MARKETING only; sends PROMO_OFFER to all users; body: `{ title, body }`

### Booking Reminder Cron
Runs every 5 minutes at server startup. Finds non-cancelled bookings whose slot starts in 55–65 minutes, de-duplicates using the existing notifications table, and creates a `BOOKING_REMINDER` for the booking user.

## Background Jobs

- **Weekly OSM Sync**: cron every Sunday 20:30 UTC (`dataSyncCron.ts`) — refreshes `osm_locations` from live Overpass API

## Key Commands

```
pnpm --filter @workspace/db run push              # Apply schema changes
pnpm --filter @workspace/api-spec run codegen     # Regenerate Zod + React Query hooks
pnpm run typecheck:libs                           # Build composite libs (run after schema/codegen changes)
pnpm run typecheck                                # Full typecheck (all packages)
pnpm --filter @workspace/api-server run test      # Run unit tests (40 tests)
pnpm --filter @workspace/scripts exec tsx src/seedFitBharat.ts   # Seed sample data
pnpm --filter @workspace/scripts run seed:osm     # Seed 1,044 OSM locations
pnpm --filter @workspace/scripts run import:csv   # Import 10,000 CSV facilities (idempotent)
pnpm --filter @workspace/scripts run enrich:pincodes  # Enrich pincodes via Nominatim
```

## Leads & Marketing Routes

- `GET /leads?pincode&type&status` — list leads (ADMIN/MARKETING)
- `POST /leads` — create lead (ADMIN/MARKETING); `createdBy` = `req.user.id`
- `POST /leads/:id/invite` — send invite email; returns 400 if no contactEmail
- `POST /partner-register` — public self-registration; triggers sales alert email
- `POST /discover/promo-email` — single promo email to a gym owner (requireAuth)
- `POST /discover/promo-bulk-email` — bulk promo email (max 50)

## Business Rules

- Credit rate: ₹10 = 1 Bharat Credit
- Welcome bonus: 100 credits (bonusBalance) on first login
- Referral bonus: +10 credits to BOTH referrer and new user on successful signup
- Device lock: one account per device (UUID stored in localStorage as `fb_device_id`)
- Booking: deducts bonus credits first, then balance; atomically with row locks
- Cancel: full refund to balance (not bonus)
- Payout: only available = earned − paid_out − pending; 1 credit = ₹10
- Check-in code: HMAC-SHA1 of `bookingId:counter` over 30s windows
- Map default: Bengaluru (12.9716, 77.5946), radius 5km
- Login location: `lat`/`lon` optional — if denied, only `lastLoginAt` updates

## Super Admin

- Phone: `9654946353`, OTP: `123456`
- Role: ADMIN + isSuperAdmin — full access to all 4 modules

## Unit Tests

Vitest unit tests across 2 test files — **88 tests total**:

**`creditEngine.test.ts`** (40 tests):
- Constants: credit rate (₹10 = 1), welcome bonus, referral bonus, mock OTP
- `normalizePhone`, `isValidPhone`, `isValidOtp`, `generateReferralCode`, `isValidReferralCode`
- `creditsToInr` / `inrToCredits`: bidirectional, floor on partials
- `calcReferralReward`: AWARDED/PENDING/FAILED status handling

**`settlement.test.ts`** (48 tests):
- Commission formula: `floor(gross × 0.25)`, GST: `floor(commission × 0.18)`, net: `gross − commission − gst`
- Wallet arithmetic: bonus-first deduction, refund to balance, topup rounding
- Referral reward edge cases: AWARDED vs non-AWARDED, both parties, zero amounts
- Phone validation: 10-digit normalisation, strip non-digits, length checks
- OTP validation: equality-check semantics, custom expected OTP, empty string
- Referral code: exactly 8 chars `[A-Z2-9]`, no 0/1, case-sensitivity
- `generateReferralCode`: always 8 chars, passes validator, high uniqueness
- Booking rules: credit deduction, refund, prevent double-cancel, floor rounding

Run: `pnpm --filter @workspace/api-server run test`

## Financial Audit & Settlement Engine

### Commission Logic (in `audit.ts` and `earnings-tab.tsx`)
- `COMMISSION_RATE = 0.25` (25% platform fee)
- `GST_RATE = 0.18` (18% GST on commission — goes to government)
- `commission = floor(gross × 0.25)`
- `gst = floor(commission × 0.18)`
- `netPayable = gross - commission - gst` (partner gets ~70.5%)

### Audit API Endpoints (all `requireSuperAdmin`)
- `GET /api/audit/summary` — Unified financial dashboard (GMV, float, realized credits, platform revenue)
- `GET /api/audit/partner-settlements` — Per-partner breakdown with commission/GST/net
- `GET /api/audit/ledger?page&limit` — Full double-entry ledger (debitAccount / creditAccount)
- `GET /api/audit/referral-breakdown` — Credits issued by referral code
- `GET /api/audit/export.csv` — CSV export of full audit for accounting
- `GET /api/audit/my-settlement` — Partner self-view of commission breakdown (`requireAuth`)

### Double-Entry Counterparty Accounts
| Type | Debit Account | Credit Account |
|---|---|---|
| TOPUP | EXTERNAL_PAYMENT | USER_WALLET |
| BOOKING | USER_WALLET | PARTNER_ESCROW |
| REFUND | PARTNER_ESCROW | USER_WALLET |
| BONUS | SYSTEM_MARKETING | USER_WALLET |
| REFERRAL_BONUS | SYSTEM_MARKETING | USER_WALLET |

### DB Changes
- `credit_ledger` table: added `ref_id TEXT` (bookingId for BOOKING/REFUND entries) and `counterparty TEXT DEFAULT 'USER_WALLET'`

### Frontend Changes
- Control Tower `/admin-panel`: New **"Financial Audit"** tab (super admin only) with:
  - Summary cards (GMV, realized credits, float, platform net revenue)
  - Commission & tax breakdown panel (25% + 18% GST formula)
  - Partner settlements table (gross → commission → GST → net)
  - Referral breakdown table (by referral code, expandable)
  - Double-entry ledger with pagination
  - Export Audit CSV button
- Partner Hub `/admin` Earnings tab: New **"Settlement Breakdown"** card showing gross, −25% commission, −18% GST, net payable

## Documentation

- `docs/DEPLOYMENT.md` — Full deployment guide: env vars, DB setup, scripts, Replit publishing, rollback, SMTP, security
- `docs/DESIGN.md` — Detailed design: architecture, module design, DB schema, API patterns, facility discovery, business rules, security
