# Fitnex — Local Setup, Database Verification & Run Guide

## 1. Prerequisites
- **Node.js** 20+ (verified on v26.13.0)
- **pnpm** 10+ (`npm install -g pnpm`)
- **PostgreSQL** 16+ / 18 running on `localhost:5432`

---

## 2. Environment Configuration

Copy `.env.example` to `.env` in the repository root and configure your PostgreSQL connection string:

```env
DATABASE_URL=postgresql://postgres:<YOUR_PASSWORD>@localhost:5432/fitnex
PORT=8081
NODE_ENV=development
SESSION_SECRET=<random-64-char-hex>
BASE_PATH=/
VITE_API_URL=http://localhost:8081
```

> **Note:** `SMTP_*`, `OPENAI_API_KEY`, and `GOOGLE_PLACES_API_KEY` are optional. If unset, emails log to console and AI Content Studio returns HTTP `503` gracefully without blocking server startup.

---

## 3. Database Setup & Dataset Upload (CSV + XLSX)

```bash
# 1. Install all monorepo dependencies
pnpm install

# 2. Push Drizzle schema to PostgreSQL
pnpm --filter @workspace/db run push

# 3. Seed sample B2C/B2B facilities, slots, users & wallets
pnpm --filter @workspace/scripts exec tsx src/seedFitBharat.ts

# 4. Seed OpenStreetMap pilot locations (1,044 records)
pnpm --filter @workspace/scripts run seed:osm

# 5. Upload 10,000-row CSV dataset (data/gym_yoga_club_10k_data.csv)
pnpm --filter @workspace/scripts run import:csv

# 6. Upload 10,000-row XLSX dataset (data/india_gym_dataset_10k.xlsx)
pnpm --filter @workspace/scripts run import:xlsx
```

Both `import:csv` and `import:xlsx` perform idempotent upserts into `osm_locations` keyed on `(name, latitude, longitude)`.

---

## 4. Running the Application Locally

Run the API server and frontend SPA in separate terminals:

```bash
# Terminal 1 — Express 5 API Server (port 8081)
pnpm run dev:api

# Terminal 2 — React + Vite Frontend (port 5173, proxies /api -> localhost:8081)
pnpm run dev:web
```

Open `http://localhost:5173` in your browser.

---

## 5. Quality Assurance & Testing

```bash
# Full workspace TypeScript check
pnpm run typecheck

# Credit Engine, TOTP & Settlement Engine unit tests (99 tests)
pnpm run test

# Production builds
pnpm --filter @workspace/api-server run build
pnpm --filter @workspace/fitbharat run build
```

### Key QA Endpoints & Roles
| Role / Feature | Route / Endpoint | Notes |
|---|---|---|
| Health Check | `GET /api/healthz` | Returns `{ "status": "ok" }` |
| OTP Login | `/login` | Mock OTP in `creditEngine.ts` is `802216`; Super Admin phone: `9654946353` |
| B2C Discovery & Wallet | `/`, `/wallet`, `/bookings`, `/profile` | Map search, atomic booking, 30s TOTP QR, referral code |
| B2B Partner Hub & Desk | `/admin`, `/partner`, `/partner-register` | Slot CRUD, live QR verification, earnings & payouts |
| Admin Control Tower | `/admin-panel` | Platform stats, user roles, device resets, financial audit |
| Marketing Hub | `/marketing` | 20K+ city/pincode discovery, leads CRM, promo email, AI studio |
