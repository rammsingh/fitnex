# FitBharat — RKS GYM

## Overview

Full-stack fitness aggregator MVP. Users buy "Bharat Credits" (₹10 = 1 credit), discover nearby gyms/yoga studios on a map, atomically book slots, view wallet/ledger, and check in via rotating mock TOTP QR. Gym partners can list their facilities, manage slots, track earnings, request payouts, and receive in-app notifications. Includes a referral program with device-fingerprint fraud prevention and Vitest unit tests.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js**: 24
- **API**: Express 5 + Zod validation + Orval codegen from OpenAPI spec
- **Database**: PostgreSQL + Drizzle ORM (schema-push workflow)
- **Frontend**: React + Vite + Tailwind + shadcn/ui + Leaflet map + react-leaflet
- **Auth**: Mock OTP (always `123456`) with cookie session (`fb_session`, 30d TTL)
- **Build**: esbuild (api-server), Vite (web)

## DB Schema (lib/db/src/schema/)

| Table | Purpose |
|---|---|
| users | Phone-based accounts; role: USER/PARTNER/ADMIN/MARKETING; isSuperAdmin flag; device_id (device lock); referral_code (8-char unique); referred_by_id |
| wallets | balance + bonusBalance per user |
| credit_ledger | TOPUP / BOOKING / REFUND / BONUS / REFERRAL_BONUS entries |
| facilities | Gyms & yoga studios with ownerId for partner |
| slots | Bookable time windows per facility |
| bookings | Atomic reservations with credit deduction |
| sessions | Cookie session store |
| payouts | Partner payout requests + settlement |
| notifications | In-app partner inbox events |
| referrals | referrer_id, new_user_id, reward_status (AWARDED/PENDING/FAILED) |

## API Routes (all under /api)

### Auth
- `POST /auth/otp/request` — send mock OTP
- `POST /auth/otp/verify` — verify OTP, create session, 100-credit welcome bonus
- `POST /auth/logout`
- `GET /me`

### Wallet
- `GET /wallet`
- `POST /wallet/topup` — `{ amountInr }` → credits
- `GET /wallet/ledger`

### Facilities (public)
- `GET /facilities/search?lat&lon&radiusKm&type` — Haversine 5km search
- `GET /facilities/featured`
- `GET /facilities/stats`
- `GET /facilities/:id`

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

## Frontend Pages (/artifacts/fitbharat/src/pages/)

| Route | Page | Role |
|---|---|---|
| /login | Phone + OTP sign-in | Public |
| / | Map discovery (Leaflet) with GYM/YOGA/CLUB filter | All |
| /facility/:id | Detail + slot booking | All |
| /wallet | Balance, top-up, ledger | All |
| /bookings | List with status filters + summary stats | All |
| /bookings/:id | Detail + rotating QR check-in + cancel | All |
| /partner | Partner QR check-in desk (scan/manual entry) | PARTNER, ADMIN |
| /admin | Partner Hub — facility management, slots, earnings | PARTNER, ADMIN |
| /admin-panel | Super Admin Control Tower — platform stats, user/facility CRUD | ADMIN |
| /marketing | Marketing Hub — OSM pincode discovery, lead management, promo codes, **Referrals sub-tab** | MARKETING, ADMIN |
| /partner-register | Public partner self-registration (no auth) | Public |

## Notification Events

| Type | Trigger |
|---|---|
| BOOKING_NEW | Someone books a slot at partner's facility |
| BOOKING_CANCELLED | A booking is cancelled |
| PAYOUT_REQUESTED | Partner requests payout |
| PAYOUT_PAID | Ops marks payout as settled |

## Key Commands

```
pnpm --filter @workspace/db run push         # Apply schema changes
pnpm --filter @workspace/api-spec run codegen # Regenerate Zod + React Query hooks
pnpm run typecheck:libs                      # Build composite libs
pnpm run typecheck                           # Full typecheck (all packages)
pnpm --filter @workspace/api-server run test # Run unit tests (40 tests)
pnpm --filter @workspace/scripts exec tsx src/seedFitBharat.ts  # Seed DB
```

## Leads & Marketing Routes

- `GET /leads?pincode&type&status` — list leads (ADMIN/MARKETING)
- `POST /leads` — create lead (ADMIN/MARKETING); `createdBy` = `req.user.id`
- `POST /leads/:id/invite` — send invite email; returns 400 if no contactEmail
- `POST /partner-register` — public self-registration; triggers sales alert email
- `POST /discover/promo-email` — single promo email to a gym owner (requireAuth); body: `{ to, facilityName, facilityAddress?, ownerName?, city? }`
- `POST /discover/promo-bulk-email` — bulk promo email (max 50); body: `{ items: [...] }`; returns `{ sent, failed, results[] }`

## OSM Pincode Discovery

Hybrid local DB + live Overpass flow:
1. Nominatim geocodes pincode → lat/lon
2. Query local `osm_locations` table (Haversine, 5km); fallback to live Overpass API
3. Data source badge: ⚡ FitBharat Database (local) or 🌐 Live OpenStreetMap (live)
4. Each result has "Send Email" button + "Add as Lead" button
5. "Bulk Email" button above results opens a modal to enter emails for all results at once
Email template (`sendPromoEmail` in `email.ts`): subject "Boost your gym's reach with RKS Gym (FitBharat) 🚀", HTML branded email from RKS Global AI Consulting.

## Documentation

- `docs/DEPLOYMENT.md` — Full deployment guide: env vars, DB setup, Replit publishing, rollback, SMTP, security
- `docs/DESIGN.md` — Detailed design: architecture, module design, DB schema, API patterns, business rules, security

## Bug Fixes (v1.1 → post-testing)

| Bug | Location | Fix |
|---|---|---|
| `req.session.user?.id` should be `req.user?.id` | `leads.ts` POST | Changed to `req.user?.id` |
| `req.params.id` type `string\|string[]` passed to Drizzle `eq()` | `leads.ts` invite + register | Normalized with `Array.isArray` guard |
| Missing contactEmail guard before `sendInviteEmail` | `leads.ts` invite | Returns 400 with clear message if no email |
| `secure: false` hardcoded on session cookie | `session.ts` | Changed to `process.env.NODE_ENV === "production"` |
| `cancelBooking.mutate(undefined)` — no booking ID passed | `booking-detail.tsx` | Fixed to `mutate({ id: id! })` — cancellation was broken |
| Missing `queryKey` in `UseQueryOptions` (7 locations) | App.tsx, booking-detail, facility, home, marketing | Added correct queryKey from generated key getters |
| `AdminFacility[]` typed as `{}` via `NonNullable<ReturnType<…>["data"]>` | `admin.tsx` | Changed prop type to explicit `AdminFacility[]` |
| Standalone "Add Lead" buttons didn't clear prefill state | `marketing.tsx` | Added `setPrefill(undefined)` before `setAddOpen(true)` |
| `const json: T = await resp.json()` — TS2322 unknown type | `scripts/seedOsmLocations.ts:66` | Changed to `as` cast: `await resp.json() as T` |
| Missing `try/catch` on `/discover/near` DB query | `discover.ts` | Wrapped in try/catch; returns 500 on DB failure |
| Missing `try/catch` on `sendPromoEmail` call | `discover.ts` | Wrapped in try/catch; returns 500 on send failure |
| Missing `try/catch` on `/bookings/summary`, `/bookings`, `/bookings/:id`, `/bookings/:id/checkin` | `bookings.ts` | All wrapped; return structured 500 |
| Missing `try/catch` on `/admin/facilities/:id/attendance`, `/admin/facilities/:id/bulk-slots`, `/admin/checkin/scan` | `partnerDesk.ts` | All wrapped; return structured 500 |
| Hardcoded `"fitbharat-dev-secret"` fallback for SESSION_SECRET | `bookings.ts` checkin, `partnerDesk.ts` TOTP | Logs an error if SESSION_SECRET missing; fallback string now clearly labeled `DO-NOT-USE-IN-PROD` |

## Business Rules

- Credit rate: ₹10 = 1 Bharat Credit
- Welcome bonus: 100 credits (bonusBalance) on first login
- Referral bonus: +10 credits to BOTH referrer and new user on successful signup
- Device lock: one account per device (UUID stored in localStorage as `fb_device_id`); admin can reset via `POST /api/admin-panel/users/:id/reset-device`
- Booking: deducts bonus credits first, then balance; atomically with row locks
- Cancel: full refund to balance (not bonus)
- Payout: only available = earned − paid_out − pending; 1 credit = ₹10
- Check-in code: HMAC-SHA1 of `bookingId:counter` over 30s windows
- Map default: Bengaluru (12.9716, 77.5946), radius 5km
- Admin Control Tower Overview shows "Reference Points" summary (total referrals, awarded, credits distributed)
- Marketing Hub Referrals sub-tab shows full referral chain (referrer → new user, status, date)

## Unit Tests

Vitest unit tests in `artifacts/api-server/src/__tests__/creditEngine.test.ts` — 40 tests covering:
- Constants: credit rate, welcome bonus, referral bonus, mock OTP
- `normalizePhone`: strips country codes, spaces, dashes
- `isValidPhone`: validates 10-digit requirement
- `isValidOtp`: mock OTP validation with custom expected OTP support
- `generateReferralCode`: 8-char, no 0/1/I/O chars, uniqueness
- `isValidReferralCode`: format validation
- `creditsToInr` / `inrToCredits`: bidirectional conversion, floor on partials
- `calcReferralReward`: AWARDED/PENDING/FAILED status handling

Run: `pnpm --filter @workspace/api-server run test`
