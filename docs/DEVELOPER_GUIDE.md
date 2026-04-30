# FitBharat (RKS GYM) — Developer & Deployment Guide

> Version 1.1 · April 2026 · RKS Global

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Monorepo Structure](#3-monorepo-structure)
4. [Local Development Setup](#4-local-development-setup)
5. [Environment Variables & Secrets](#5-environment-variables--secrets)
6. [Database Setup & Migrations](#6-database-setup--migrations)
7. [API Server — Routes Reference](#7-api-server--routes-reference)
8. [Frontend — Module & Route Map](#8-frontend--module--route-map)
9. [Authentication Flow](#9-authentication-flow)
10. [Email Service Setup](#10-email-service-setup)
11. [OSM Pincode Discovery — How It Works](#11-osm-pincode-discovery--how-it-works)
12. [Deployment (Replit Cloud)](#12-deployment-replit-cloud)
13. [Testing & QA](#13-testing--qa)
14. [Troubleshooting](#14-troubleshooting)
15. [Admin Quick Reference](#15-admin-quick-reference)

---

## 1. Project Overview

**FitBharat** is a credit-based fitness aggregator. Users buy **Bharat Credits** (1 INR = 1 Credit), discover nearby gyms, yoga studios, and clubs on an interactive map, book slots, and check in using TOTP QR codes. Partners (facility owners) manage their slots and request payouts. Admins oversee the full platform. Marketing staff discover potential partner gyms near any pincode, add them as leads, and send branded invite emails.

**Brand Name:** FitBharat — RKS GYM  
**Operated by:** RKS Global  
**Sales Contact:** sales@rksglobal.co.in

---

## 2. Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + TypeScript |
| UI Components | shadcn/ui + Tailwind CSS |
| Map | Leaflet.js (react-leaflet) |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL (Replit managed) |
| ORM | Drizzle ORM |
| API Contract | OpenAPI 3.0 (Orval codegen) |
| API Client | React Query v5 (generated hooks) |
| Session Auth | HTTP-only cookie (`fb_session`) |
| OTP | 6-digit mock / TOTP |
| Email | Nodemailer (SMTP) |
| Geocoding | Nominatim (OpenStreetMap) — free, no API key |
| Facility Discovery | Overpass API (OpenStreetMap) — free, no API key |
| Package Manager | pnpm (workspace monorepo) |
| Deployment | Replit Cloud |

---

## 3. Monorepo Structure

```
fitbharat-monorepo/
├── artifacts/
│   ├── api-server/          # Express REST API (@workspace/api-server)
│   │   ├── src/
│   │   │   ├── routes/      # All API route handlers
│   │   │   ├── middlewares/ # session.ts (auth + requireRole)
│   │   │   ├── lib/         # distance.ts, email.ts, logger.ts
│   │   │   └── index.ts     # Entry point, port binding
│   │   └── package.json
│   │
│   └── fitbharat/           # React + Vite frontend (@workspace/fitbharat)
│       ├── src/
│       │   ├── pages/       # All page components (home, partner, admin, marketing…)
│       │   ├── components/  # Shared UI components
│       │   ├── lib/         # API base URL, query client
│       │   └── App.tsx      # React Router routes
│       └── package.json
│
├── lib/
│   ├── api-client-react/    # Orval-generated React Query hooks
│   │   └── src/
│   │       ├── generated/   # api.ts (hooks), api.schemas.ts (Zod)
│   │       └── custom-fetch.ts
│   ├── api-spec/            # OpenAPI 3.0 spec + codegen config
│   │   ├── openapi.yaml
│   │   └── orval.config.ts
│   └── db/                  # Drizzle schema + migrations
│       └── src/schema/      # All table definitions
│
├── docs/                    # Developer & design documentation
│   ├── DEVELOPER_GUIDE.md
│   └── PROJECT_DESIGN.md
├── pnpm-workspace.yaml
└── package.json             # Root scripts
```

---

## 4. Local Development Setup

### Prerequisites

- Node.js 20+
- pnpm 9+
- PostgreSQL (provided by Replit automatically)

### Steps

```bash
# 1. Install all workspace dependencies
pnpm install

# 2. Push database schema (creates/updates all tables)
pnpm --filter @workspace/db run db:push

# 3. The Replit platform starts the two workflow services:
#    - API Server:  pnpm --filter @workspace/api-server run dev
#    - Frontend:    pnpm --filter @workspace/fitbharat run dev

# 4. Run codegen whenever the OpenAPI spec changes:
pnpm --filter @workspace/api-spec run codegen
```

### First-Time Access

| Field | Value |
|-------|-------|
| Super Admin Phone | `9654946353` |
| Mock OTP | `123456` |
| Session Cookie | `fb_session` |
| API Health Check | `GET /api/healthz` |

---

## 5. Environment Variables & Secrets

These must be set as **Replit Secrets** (never hardcoded):

### Required — Always

| Secret | Description | Example |
|--------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Auto-provided by Replit |
| `SESSION_SECRET` | Cookie signing key (min 32 chars) | Random hex string |

### Required — Email Features

| Secret | Description | Example |
|--------|-------------|---------|
| `SMTP_HOST` | Mail server hostname | `smtp.gmail.com` |
| `SMTP_PORT` | Mail server port | `587` |
| `SMTP_USER` | SMTP login username | `noreply@rksglobal.co.in` |
| `SMTP_PASS` | SMTP login password / app password | `xxxx xxxx xxxx xxxx` |
| `SMTP_FROM` | Sender label shown to recipients | `FitBharat <noreply@fitbharat.in>` |
| `APP_URL` | Public app base URL | `https://fitbharat.replit.app` |

> **Note:** If SMTP is not configured, emails are silently logged to the server console. No crash occurs.

### Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | API server port | `3001` (set by workflow) |
| `NODE_ENV` | Environment | `development` |

> **OSM / Overpass API:** No API key required. Nominatim and Overpass are free public services used directly from the browser. No server-side secrets needed.

---

## 6. Database Setup & Migrations

The project uses **Drizzle ORM** with **push-based schema sync** (no migration files).

### Apply Schema Changes

```bash
pnpm --filter @workspace/db run db:push
```

### Schema Location

All table definitions live in `lib/db/src/schema/`:

| File | Table |
|------|-------|
| `users.ts` | `users` |
| `sessions.ts` | `sessions` |
| `wallets.ts` | `wallets` |
| `creditLedger.ts` | `credit_ledger` |
| `facilities.ts` | `facilities` |
| `slots.ts` | `slots` |
| `bookings.ts` | `bookings` |
| `payouts.ts` | `payouts` |
| `notifications.ts` | `notifications` |
| `leads.ts` | `leads` |

### Adding a New Table

1. Create `lib/db/src/schema/<table>.ts`
2. Export it from `lib/db/src/schema/index.ts`
3. Run `pnpm --filter @workspace/db run db:push`

---

## 7. API Server — Routes Reference

Base path: `/api`

### Public Routes (no auth)

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/healthz` | Health check |
| POST | `/api/auth/send-otp` | Send OTP to phone |
| POST | `/api/auth/verify-otp` | Verify OTP, set session cookie |
| POST | `/api/partner-register` | Public partner self-registration |

### Authenticated Routes (requires `fb_session` cookie)

| Method | Path | Roles | Description |
|--------|------|-------|-------------|
| GET | `/api/auth/me` | All | Get current user + wallet |
| POST | `/api/auth/logout` | All | Clear session |
| GET | `/api/facilities` | All | Search nearby facilities (lat, lng, radius, type, name params) |
| GET | `/api/facilities/:id` | All | Get single facility + slots |
| GET | `/api/facilities/:id/stats` | PARTNER | Dashboard stats for owned facility |
| POST | `/api/facilities` | ADMIN | Create facility |
| PATCH | `/api/facilities/:id` | ADMIN | Update facility |
| DELETE | `/api/facilities/:id` | ADMIN | Delete facility |
| GET | `/api/slots` | All | List slots for a facility |
| POST | `/api/slots` | PARTNER, ADMIN | Create slot |
| DELETE | `/api/slots/:id` | PARTNER, ADMIN | Delete slot |
| POST | `/api/bookings` | USER | Book a slot |
| GET | `/api/bookings` | All | List user's bookings |
| POST | `/api/bookings/:id/cancel` | USER | Cancel booking |
| POST | `/api/bookings/:id/checkin` | PARTNER | Mark attended (TOTP verify) |
| GET | `/api/wallet` | USER | Get wallet balance |
| POST | `/api/wallet/topup` | USER | Top up credits |
| GET | `/api/wallet/ledger` | USER | Credit transaction history |
| GET | `/api/payouts` | PARTNER, ADMIN | List payout requests |
| POST | `/api/payouts` | PARTNER | Request payout |
| PATCH | `/api/payouts/:id` | ADMIN | Approve/reject payout |
| GET | `/api/notifications` | All | List notifications |
| POST | `/api/notifications/:id/read` | All | Mark notification read |
| GET | `/api/users` | ADMIN | List all users |
| PATCH | `/api/users/:id/role` | ADMIN | Change user role |
| GET | `/api/leads` | ADMIN, MARKETING | List all leads |
| POST | `/api/leads` | ADMIN, MARKETING | Create lead |
| POST | `/api/leads/:id/invite` | ADMIN, MARKETING | Send invite email to lead |

> **OSM Discovery endpoints** are called directly from the browser (client-side), not through the API server. See Section 11.

---

## 8. Frontend — Module & Route Map

### Public Routes

| Path | Component | Description |
|------|-----------|-------------|
| `/login` | `LoginPage` | Phone + OTP authentication |
| `/partner-register` | `PartnerRegisterPage` | Public partner sign-up landing |

### Protected Routes (requires login)

| Path | Module | Role | Description |
|------|--------|------|-------------|
| `/` | User (Sky Blue) | USER | Discover facilities, book slots, map view |
| `/wallet` | User (Sky Blue) | USER | Wallet balance, top-up, ledger |
| `/bookings` | User (Sky Blue) | USER | Upcoming & past bookings |
| `/partner` | Partner (Orange) | PARTNER | Facility overview dashboard |
| `/partner/slots` | Partner (Orange) | PARTNER | Slot management |
| `/partner/bookings` | Partner (Orange) | PARTNER | Booking check-in terminal |
| `/partner/payouts` | Partner (Orange) | PARTNER | Payout requests |
| `/admin` | Admin (Gray) | ADMIN | Platform overview |
| `/admin/facilities` | Admin (Gray) | ADMIN | Facility CRUD |
| `/admin/users` | Admin (Gray) | ADMIN | User management |
| `/admin/payouts` | Admin (Gray) | ADMIN | Approve payouts |
| `/marketing` | Marketing (Yellow) | MARKETING | Lead Discovery (pincode search + leads list) + Promo Codes |

---

## 9. Authentication Flow

```
User enters phone
      │
      ▼
POST /api/auth/send-otp
  → Generates 6-digit OTP
  → Stores in memory (TTL 5 min)
  → Dev mode: always "123456"
      │
      ▼
User enters OTP
      │
      ▼
POST /api/auth/verify-otp
  → Validates OTP
  → Creates/retrieves user record
  → Creates session in DB (sessions table)
  → Sets HTTP-only cookie: fb_session=<sessionId>
      │
      ▼
All subsequent requests
  → Express middleware reads fb_session cookie
  → Looks up session → user in DB
  → Attaches req.user
  → requireRole([…]) middleware checks role
```

**Session TTL:** 30 days  
**Cookie flags:** `HttpOnly`, `SameSite=Lax`, `Secure` in production

---

## 10. Email Service Setup

The email service is in `artifacts/api-server/src/lib/email.ts`.

### Templates Available

| Template | Trigger | Recipients |
|----------|---------|-----------|
| Partner Invite | `POST /api/leads/:id/invite` | Facility contact email |
| Sales Alert | `POST /api/partner-register` | sales@rksglobal.co.in |

### Gmail Setup (Recommended for production)

1. Enable 2FA on your Google account
2. Generate an App Password: Google Account → Security → App Passwords
3. Set Replit Secrets:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your.email@gmail.com
   SMTP_PASS=xxxx xxxx xxxx xxxx
   SMTP_FROM=FitBharat <your.email@gmail.com>
   ```

### Adding a New Email Template

Open `artifacts/api-server/src/lib/email.ts` and add a new exported function following the pattern of `sendPartnerInvite`.

---

## 11. OSM Pincode Discovery — How It Works

The **Discover Facilities Near Pincode** feature in the Marketing Hub uses two free public APIs called directly from the browser — no backend involvement, no API keys required.

### APIs Used

| Service | Purpose | URL | Key Required |
|---------|---------|-----|:---:|
| Nominatim (OSM) | Pincode → lat/lng geocoding | `nominatim.openstreetmap.org` | No |
| Overpass API (OSM) | Query real-world fitness venues | `overpass-api.de/api/interpreter` | No |

### Step-by-Step Flow

```
User enters pincode (e.g. 560001) + selects type (Gym / Yoga / Club / All)
      │
      ▼
1. GET nominatim.openstreetmap.org/search?q=560001,India
   → Returns: { lat: 12.97, lon: 77.59, city: "Bengaluru" }
      │
      ▼
2. POST overpass-api.de/api/interpreter
   Body: Overpass QL query for fitness venues within 5km radius
   Tags queried:
     GYM  → amenity=gym, leisure=fitness_centre
     YOGA → sport=yoga, leisure=yoga_studio
     CLUB → leisure=sports_centre, leisure=health_club
   → Returns: list of OSM nodes/ways with name, address, phone, website tags
      │
      ▼
3. Results displayed in Marketing Hub
   Each result shows: name, type badge, address, phone, website
      │
      ▼
4. "Add as Lead" button → opens Add Lead dialog pre-filled with OSM data
   Staff adds contact email → saves → lead tracked in DB
      │
      ▼
5. "Send Invite" button → POST /api/leads/:id/invite
   → Nodemailer sends branded HTML invite email to facility
   → Lead status → INVITED
```

### OSM Data Coverage

OSM data is community-contributed. Coverage is strongest in major metros:

| City | Coverage |
|------|---------|
| Delhi (110001) | Excellent |
| Mumbai (400001) | Excellent |
| Bengaluru (560001) | Excellent |
| Hyderabad (500001) | Good |
| Pune (411001) | Good |
| Smaller towns | Variable |

### Implementation Location

All OSM logic lives in `artifacts/fitbharat/src/pages/marketing.tsx`:

| Function | Purpose |
|----------|---------|
| `geocodePincode(pincode)` | Calls Nominatim, returns `{ lat, lon, city }` |
| `buildOverpassQuery(lat, lon, type, radius)` | Builds Overpass QL string |
| `osmToPlace(element)` | Parses OSM element into `DiscoveredPlace` |
| `classifyOsmElement(element)` | Maps OSM tags → GYM / YOGA / CLUB |
| `PincodeDiscover` component | Full UI: search → results → Add as Lead |

### Extending the Search Radius

Default radius is **5km**. To change it, find `buildOverpassQuery` in `marketing.tsx` and update the `radius` default parameter:

```typescript
function buildOverpassQuery(lat: number, lon: number, typeFilter: string, radius = 5000) {
  // Change 5000 (metres) to any value, e.g. 10000 for 10km
```

### Adding More OSM Facility Tags

To capture additional venue types (e.g. swimming pools, dance studios), add new Overpass filter lines inside `buildOverpassQuery`:

```typescript
if (wantGym) {
  // Existing...
  parts.push(`node["sport"="swimming"]${around}`);  // add more
}
```

---

## 12. Deployment (Replit Cloud)

### Publishing Steps

1. Ensure all Replit Secrets are configured (see Section 5)
2. Verify both workflows are running without errors
3. Click **Publish** in the Replit UI
4. Replit builds and hosts under `https://fitbharat.replit.app` (or custom domain)

### Service Architecture in Production

```
Internet
   │
   ▼
Replit Reverse Proxy (HTTPS + mTLS)
   │
   ├──► /api/*  →  API Server  (Express, port via $PORT)
   │
   └──► /*      →  Frontend    (Vite static build, port via $PORT)

Frontend also makes direct calls to:
   ├──► nominatim.openstreetmap.org  (pincode geocoding)
   └──► overpass-api.de              (facility search)
```

### After Deploying

- Confirm `/api/healthz` returns `{"status":"ok"}`
- Log in with Super Admin phone `9654946353`
- Create at least one facility and slot to test end-to-end
- Test pincode search with `560001` (Bengaluru) to confirm OSM connectivity

### Production Environment Differences

- `NODE_ENV=production` (cookies are `Secure`, logging is JSON)
- `DATABASE_URL` points to the production Replit PostgreSQL instance
- Email sends are live (not just logged)

---

## 13. Testing & QA

### Manual Test Checklist

**Authentication**
- [ ] Login with `9654946353` + OTP `123456` → Super Admin role
- [ ] Login with any new phone → USER role created automatically
- [ ] Logout clears session and cookie

**User Module**
- [ ] Discover page shows map + facility list
- [ ] Name search bar appears only when >5 facilities are listed
- [ ] Book a slot → credits deducted → booking appears in history
- [ ] Cancel booking → credits refunded

**Partner Module**
- [ ] Partner sees only their facility's slots and bookings
- [ ] Check-in via QR marks booking as ATTENDED
- [ ] Payout request appears in Admin panel

**Admin Module**
- [ ] Create / edit / delete facility
- [ ] Change user role
- [ ] Approve/reject payout

**Marketing Module — Lead Discovery**
- [ ] Enter pincode `560001`, click Search → OSM results load within ~3s
- [ ] Results show name, address, phone, website from OSM data
- [ ] Type filter (Gym / Yoga / Club) narrows results correctly
- [ ] "Add as Lead" opens dialog pre-filled with facility details
- [ ] Saving lead → appears in leads list with status DISCOVERED
- [ ] Facilities already in leads list show "Already tracked" badge
- [ ] "Send Invite" (with email filled) → status changes to INVITED
- [ ] Collapse / expand the discovery panel with the chevron

**Marketing Module — Promo Codes**
- [ ] Generate a new promo code → appears at top of list
- [ ] Copy button copies code to clipboard

**Partner Registration (Public)**
- [ ] Form submits → sales alert email sent → success screen shown
- [ ] `?ref=<leadId>` in URL → lead status → REGISTERED on submit

### Codegen Verification

After any OpenAPI spec change:
```bash
pnpm --filter @workspace/api-spec run codegen
# Verify lib/api-client-react/src/generated/ files are updated
```

---

## 14. Troubleshooting

### API server won't start

```bash
# Check logs in Replit workflow console
# Most common causes:
# 1. DATABASE_URL not set → "Connection refused"
# 2. Missing dependency → "Cannot find module 'X'"
pnpm install && pnpm --filter @workspace/api-server run dev
```

### "Could not resolve 'zod'" or similar module error

```bash
pnpm add zod --filter @workspace/api-server
```

### Frontend shows blank page

- Check Vite dev server is running
- Verify base path is correct (not pointing to wrong origin)
- Hard refresh browser (Ctrl+Shift+R)

### Database tables missing

```bash
pnpm --filter @workspace/db run db:push
```

### Emails not sending

- Check `SMTP_*` secrets are all set correctly
- Check API server console for `[email]` log lines
- Verify SMTP credentials by testing with `nodemailer` SMTP test tool

### Pincode search returns no results

- OSM data coverage may be limited for smaller towns
- Try a nearby major city pincode to confirm the API is reachable
- Check browser console for network errors — Overpass API has rate limits (throttle if hitting many searches)
- For pincodes not recognized by Nominatim, try the nearest city name + pincode together

### Pincode search is slow

- Overpass API is a public free service; response time can vary 2–8 seconds
- The 5km radius query is typically fast; increasing to 10km+ may slow results
- The loading spinner covers the wait — no UX issue

### Codegen generates wrong hook names

- Ensure OpenAPI `operationId` values are unique and descriptive
- Schema names in `components/schemas` must not collide with `{operationId}Body` pattern

---

## 15. Admin Quick Reference

| Task | How |
|------|-----|
| Add first facility | Admin panel → Facilities → Add Facility |
| Change user role | Admin panel → Users → Edit role |
| Approve payout | Admin panel → Payouts → Approve |
| Discover gyms near a pincode | Marketing Hub → Lead Discovery → Enter pincode → Search |
| Add a discovered gym as lead | Marketing Hub → Search results → Add as Lead |
| Invite a lead to join | Marketing Hub → Leads list → Send Invite (requires contact email) |
| Check email is working | Trigger invite send; look for `[email] Sent invite to…` in server logs |
| Reset a stuck booking | Admin panel → Bookings (cancel + manual credit refund if needed) |
| View production errors | Replit Deployment Logs panel |

---

*Document maintained by RKS Global Engineering. Last updated: April 2026 (v1.1 — Added OSM pincode discovery).*
