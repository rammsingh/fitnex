# FitBharat (RKS GYM) — Deployment Guide

**Product**: FitBharat — Credit-based fitness aggregator MVP  
**Company**: RKS Global AI Consulting Pvt Ltd  
**Version**: 1.3 — Phase 1 Pilot (Location Tracking + 11K Facility Database)  
**Last Updated**: May 2026

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│               Replit Reverse Proxy (port 80)         │
│         (mTLS, path-based routing, HTTPS)            │
└────────┬──────────────────────────┬─────────────────┘
         │ /*                       │ /api/*
         ▼                          ▼
┌─────────────────┐       ┌──────────────────────┐
│  React/Vite SPA │       │   Express 5 API       │
│  artifacts/     │       │   artifacts/          │
│  fitbharat      │       │   api-server          │
│  port: $PORT    │       │   port: 8080          │
└─────────────────┘       └──────────┬───────────┘
                                     │
                          ┌──────────▼───────────┐
                          │   PostgreSQL DB       │
                          │   (Replit built-in)   │
                          └──────────────────────┘
```

- **Frontend**: React + Vite SPA, served as static files via Vite dev server (dev) or built bundle (production)
- **Backend**: Node.js 24, Express 5, compiled via esbuild to `dist/index.mjs`
- **Database**: Replit managed PostgreSQL — accessible via `DATABASE_URL` environment variable
- **Auth**: Cookie-based session (`fb_session`, 30-day TTL), HMAC-SHA256 signed via `SESSION_SECRET`
- **Routing**: All traffic through the Replit shared reverse proxy on port 80

---

## 2. Environment Variables

### Required for Production

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string (auto-provided by Replit DB) | `postgresql://user:pass@host:5432/fitbharat` |
| `SESSION_SECRET` | Secret for signing session cookies (min 32 chars, high entropy) | `<64-char random hex>` |

### Optional (Email Sending)

| Variable | Description | Default |
|---|---|---|
| `SMTP_HOST` | SMTP server hostname | `undefined` (email logs to console) |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP username / email address | `undefined` |
| `SMTP_PASS` | SMTP password / app password | `undefined` |
| `FROM_EMAIL` | Sender address | `noreply@fitbharat.in` |
| `APP_URL` | Public app URL for email links | `https://fitbharat.replit.app` |

> **Note**: If SMTP vars are not set, emails are gracefully skipped — only a warning is logged. This is safe for dev/demo. To enable real email delivery, configure all four SMTP variables via Replit Secrets.

### Setting Secrets in Replit

1. Open your Replit project → **Secrets** tab (lock icon in sidebar)
2. Add each key-value pair
3. Secrets are injected as environment variables at runtime — never commit them to code

---

## 3. Database Setup

### First-Time Setup

```bash
# Apply the full schema to a fresh database
pnpm --filter @workspace/db run push

# Seed sample data (facilities, slots, users, wallets)
pnpm --filter @workspace/scripts exec tsx src/seedFitBharat.ts

# Seed OSM location data (Delhi NCR, Mumbai, Bengaluru, Bihar — 1,044 locations)
pnpm --filter @workspace/scripts run seed:osm

# Import CSV facility database (10,000 records across 98 cities)
pnpm --filter @workspace/scripts run import:csv

# (Optional) Enrich pincodes from Nominatim for OSM records
pnpm --filter @workspace/scripts run enrich:pincodes
```

### Schema Tables

| Table | Description |
|---|---|
| `users` | Phone-based accounts — role: USER / PARTNER / ADMIN / MARKETING; `isSuperAdmin` flag; `device_id` (1-per-device lock); `referral_code` (8-char); `referred_by_id`; `lastLoginAt`, `lastLoginLat`, `lastLoginLon` (geolocation on login) |
| `wallets` | Per-user credit balance + bonus balance |
| `credit_ledger` | Immutable log of TOPUP / BOOKING / REFUND / BONUS / REFERRAL_BONUS events |
| `facilities` | Gym/yoga/club listings with ownerId, geo coords, amenities |
| `slots` | Bookable time windows per facility — capacity, credit cost, peak hour flag |
| `bookings` | Reservations with atomic credit deduction — status: BOOKED / ATTENDED / CANCELLED |
| `sessions` | Server-side cookie session store |
| `payouts` | Partner payout requests with status PENDING / PAID |
| `notifications` | In-app partner event inbox |
| `osm_locations` | 11,044 fitness locations across 5 regions (Delhi NCR, Mumbai NCR, Bengaluru, Bihar, Other India) — seeded from OSM + CSV import |
| `leads` | Marketing-tracked gym prospects with contact info and invite status |
| `referrals` | Referral chain: referrer_id → new_user_id, reward_status PENDING / AWARDED / FAILED |

### Schema Changes

```bash
# After modifying lib/db/src/schema/*.ts
pnpm --filter @workspace/db run push

# After modifying lib/api-spec/openapi.yaml
pnpm --filter @workspace/api-spec run codegen

# After any lib schema or codegen change, rebuild composite libs
pnpm run typecheck:libs
```

---

## 4. Build & Run

### Development (Replit Workflows)

The app runs via two auto-managed Replit workflows:

| Workflow | Command | Port |
|---|---|---|
| `artifacts/fitbharat: web` | `pnpm --filter @workspace/fitbharat run dev` | `$PORT` (auto) |
| `artifacts/api-server: API Server` | `pnpm --filter @workspace/api-server run dev` | `8080` |

> Start or restart workflows from the Replit workflow panel. Do **not** run `pnpm dev` from the workspace root.

### Production Build (Manual)

```bash
# Build the API server bundle
pnpm --filter @workspace/api-server run build
# Output: artifacts/api-server/dist/index.mjs

# Build the frontend SPA
pnpm --filter @workspace/fitbharat run build
# Output: artifacts/fitbharat/dist/
```

---

## 5. Publishing to Production (Replit Deploy)

1. Click **Publish** in the Replit top bar
2. Select **Reserved VM** deployment (recommended for persistent DB sessions)
3. Confirm the build command and start command from `artifact.toml`
4. All environment secrets are automatically passed to the deployed environment
5. The app will be available at `https://<project-slug>.replit.app`

### Post-Deployment Checklist

- [ ] Verify `SESSION_SECRET` is set in Secrets (check server logs for the warning if not)
- [ ] Test login with a real phone number (OTP is mock `123456` in all environments currently)
- [ ] Run DB push if schema changed since last deploy: `pnpm --filter @workspace/db run push`
- [ ] Import CSV facility data if `osm_locations` is empty: `pnpm --filter @workspace/scripts run import:csv`
- [ ] Test `/api/healthz` returns `{ ok: true }`
- [ ] Verify the map loads on the home page (Leaflet + Nominatim)
- [ ] Test a booking end-to-end: discover → book → check-in QR
- [ ] Confirm email sending works if SMTP is configured (check `/api/discover/promo-email`)
- [ ] Test referral flow: get a user's referral code from `/api/wallet/referrals`, register a new user with `?ref=<code>`, verify +10 credits on both accounts
- [ ] Test device lock: attempt to login to an existing account from a different `deviceId`, confirm 403 error
- [ ] Confirm Marketing Hub → Lead Discovery → City dropdown loads 98 cities from database
- [ ] Confirm Marketing Hub → Referrals sub-tab shows live referral chain
- [ ] Confirm Admin Control Tower → Users tab shows Last Login column with date/time and coordinates
- [ ] Confirm Admin Control Tower → Overview → Reference Points shows correct counts
- [ ] Run unit tests: `pnpm --filter @workspace/api-server run test` (should show 40 passed)

---

## 6. Key URLs (Post-Deploy)

| URL | Description |
|---|---|
| `/` | User discovery map |
| `/login` | OTP login |
| `/admin` | Partner Hub (PARTNER / ADMIN) |
| `/admin-panel` | Control Tower (ADMIN only) |
| `/marketing` | Marketing Hub (MARKETING / ADMIN) |
| `/partner` | QR desk for check-in (PARTNER / ADMIN) |
| `/partner-register` | Public partner self-registration |
| `/api/healthz` | API health check |
| `/api/osm/stats` | Facility database breakdown by region and type |
| `/api/osm/cities` | All distinct cities with facility count |

---

## 7. Super Admin Access

| Field | Value |
|---|---|
| Phone | `9654946353` |
| OTP | `123456` (mock — all OTPs are `123456`) |
| Role | ADMIN + isSuperAdmin |

Super Admin has unrestricted access to all four modules: User, Partner Hub, Control Tower, Marketing.

---

## 8. Rollback

If a deployment breaks, roll back via Replit checkpoint:

1. Open the **Version History** / Checkpoints panel
2. Identify the last known-good checkpoint (each checkpoint is labeled with the change summary)
3. Click **Restore** — this reverts code; database changes must be handled separately

Database rollback (if schema changed): reapply the previous schema manually via `pnpm --filter @workspace/db run push` after reverting `lib/db/src/schema/`.

---

## 9. Monitoring & Logs

- **Workflow logs**: visible in the Replit workflow panel — structured JSON logs via Pino
- **Production logs**: accessible via the deployment logs panel after publishing
- **Log levels**: INFO (normal), WARN (SMTP not configured, etc.), ERROR (exceptions)
- **Unhandled exceptions**: all API route handlers have try/catch; errors return 500 with a structured JSON body and log the full error stack
- **Weekly OSM sync**: cron job runs every Sunday at 20:30 UTC — logs `INFO: OSM weekly sync complete` on success

---

## 10. Email Configuration (SMTP)

When SMTP is not configured, the app logs:
```
WARN: SMTP not configured — email skipped
INFO: Email body (dev preview): <HTML content>
```

To enable real email delivery:
1. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` in Replit Secrets
2. Restart the API server workflow
3. Test with a single promo email via the Marketing Hub → Lead Discovery → Send Email button

Supported email types:
- **Invite email**: sent when a marketing user clicks "Invite" on a tracked lead (`/api/leads/:id/invite`)
- **Sales alert**: sent to the sales team when a gym self-registers (`/api/partner-register`)
- **Promo email**: sent from the Marketing Hub discovery panel — branded RKS Gym outreach email

---

## 11. Security Notes

- Session cookies are `HttpOnly`, `SameSite=Lax`. In production (`NODE_ENV=production`) they are also `Secure`.
- The `SESSION_SECRET` env var is used for both cookie signing (express-session) and generating TOTP check-in codes. A missing secret logs an error and falls back to a placeholder — **ensure it is set before going live**.
- All write API endpoints require an active session (`requireAuth` middleware).
- Role-based access: `ADMIN` and `MARKETING` routes enforce role checks; super admin bypasses all role guards.
- CORS is not explicitly configured — the Replit proxy handles this at the edge.
- Login location (`lat`/`lon`) is optional — if the user denies browser geolocation permission, login still succeeds; only `lastLoginAt` is updated, coordinates remain null.

---

## 12. Utility Scripts Reference

| Script | Command | Description |
|---|---|---|
| Seed sample data | `pnpm --filter @workspace/scripts exec tsx src/seedFitBharat.ts` | Users, facilities, slots, bookings, wallets |
| Seed OSM locations | `pnpm --filter @workspace/scripts run seed:osm` | 1,044 locations from OpenStreetMap for 4 regions |
| Import CSV facilities | `pnpm --filter @workspace/scripts run import:csv` | 10,000-record CSV → `osm_locations` (idempotent upsert) |
| Enrich pincodes | `pnpm --filter @workspace/scripts run enrich:pincodes` | Nominatim reverse-geocode for OSM records missing pincode |
| Sync OSM data | `pnpm --filter @workspace/scripts run sync:osm` | Live Overpass query to refresh OSM data |
| Typecheck all | `pnpm run typecheck` | Full workspace typecheck (libs + all packages) |
| Run unit tests | `pnpm --filter @workspace/api-server run test` | 40 Vitest tests for credit engine |
