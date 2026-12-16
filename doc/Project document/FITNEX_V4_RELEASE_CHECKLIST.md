# FitNex V4 — Controlled Production Release Checklist

**Release Candidate Commit:** `0296676` on `origin/main` (`https://github.com/rammsingh/fitnex.git`)  
**Release Scope:** `104` files changed (`10,478` insertions, `250` deletions) covering V1–V4 QA fixes, Support Centre, AI Marketing & Growth Engine, Indian DPDP Act 2023 / Rules 2025 Privacy Controls, Multi-Auth (`Google`/`Apple`/`OTP`) + Single-Active-Device Lock, and 10-Point Security Hardening.  
**Decision Summary:** **GO for Controlled Staging / Internal Pilot** | **NO-GO for Live Public Real-Money Launch** until External Secrets, DB Hardening & Legal Sign-Off items below are completed by Owner.

---

## 1. Code, Git Diff & Backward Compatibility Verification

- [x] **Clean GitHub Baseline Verified:** Release commit `0296676` pushed cleanly to `origin/main` without altering history or force-pushing; zero `.env`, database backups, or `storage/` uploads included.
- [x] **Migrations Additive & Non-Destructive:** Verified all three Drizzle SQL migrations under `lib/db/migrations/`:
  - `0001_v4_support_and_ai_marketing.sql`: strictly additive (`ALTER TABLE users ADD COLUMN IF NOT EXISTS ...`, `CREATE TABLE IF NOT EXISTS ...`, `CREATE INDEX IF NOT EXISTS ...`).
  - `0002_v4_dpdp_and_reviews.sql`: strictly additive (`consent_records`, `privacy_requests`, `data_breach_incidents`, `facility_reviews`).
  - `0003_v4_auth_and_devices.sql`: strictly additive (`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS ...`, `user_auth_identities`, `registered_devices`, `auth_security_events`).
- [x] **Zero Financial History Mutation:** Existing `wallets`, `credit_ledger`, `bookings`, and `payouts` structures and historical balances were untouched.
- [x] **Existing Customer, Partner, Booking & Wallet Integrity Verified (`fitnex` DB):**
  - `tables`: `37` public tables
  - `users`: `11` | `facilities`: `13` | `slots`: `184` | `bookings`: `10` | `payouts`: `2` | `osm_locations`: `20,252`
  - Double-entry reconciliation: **`wallet_float == 1420` == `ledger_sum == 1420`**

---

## 2. Secrets, Mock OTP & Development Settings Audit

- [x] **Startup Production Fail-Closed (`index.ts`):** `NODE_ENV=production` throws immediately if `SESSION_SECRET` is unset or `< 32` chars (`checkinTotp.ts` also blocks `DEV_FALLBACK_SECRET` in production).
- [x] **OTP Production Fail-Closed (`auth.ts`, `authSecurity.ts`, `authSecurityEngine.ts`):**
  - `devOtp` (`123456`) is suppressed whenever `NODE_ENV === "production"`.
  - `/api/auth/otp/verify`, `/api/auth/device/transfer`, and `/api/auth/link/phone` return `503` in `NODE_ENV=production` unless real `SMS_PROVIDER_KEY` is configured (must **NOT** set `ALLOW_MOCK_OTP_IN_PROD=true` in live public production).
- [x] **Hardcoded Seed / Test Notes Verified:**
  - `SUPER_ADMIN_PHONE = "9654946353"` in `auth.ts`: Owner must ensure account `9654946353` is secured under real DLT SMS + single active device lock before public DNS cutover (or replace with dedicated executive mobile number via DB/role control).
  - Zero live API keys (`sk-`, `rzp_live_`, RSA keys) in source code.

---

## 3. Production Environment Configuration Checklist

Required variables before starting `@workspace/api-server` and serving `@workspace/fitbharat` in production (reference `.env.example`):

| Variable | Required for Prod? | Current Local State | Action Required |
| :--- | :--- | :--- | :--- |
| `NODE_ENV=production` | **YES (P0)** | `development` | Set to `production` |
| `SESSION_SECRET` | **YES (P0)** | Dev fallback | Generate random `>= 64` char hex secret (`openssl rand -hex 32`) |
| `DATABASE_URL` | **YES (P0)** | Local `postgres` superuser (`ssl=off`) | Dedicated non-superuser `fitnex_app` role + `?sslmode=require` on cloud India PostgreSQL |
| `ALLOWED_ORIGINS` | **YES (P0)** | Localhost | Exact production HTTPS origins (`https://app.fitnex.co.in,https://fitnex.co.in`) |
| `APP_URL` / `VITE_API_URL` | **YES (P0)** | `localhost` | Production HTTPS URLs |
| `SMS_PROVIDER_KEY` | **YES (P0)** | Missing (Mock mode) | Configure DLT-registered Indian SMS provider key (`ALLOW_MOCK_OTP_IN_PROD` omitted/`false`) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | **YES for Paid Top-ups (P0)** | Missing / Mock | Configure live merchant KYC credentials + verified webhook endpoint |
| `GOOGLE_OAUTH_CLIENT_ID`, `APPLE_CLIENT_ID` | **P1 (Optional at Day 1)** | Unset (Setup notice shown) | Add verified OAuth client IDs when activating social login |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | **P1** | Unset (logs skipped preview) | Add production SMTP inbox (`support@`, `noreply@`) |
| `OPENAI_API_KEY` | **P2 (Optional)** | Unset (`₹0` fallback active) | Add if enabling live LLM copy generation (monthly INR cap pre-configured) |
| `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_ID`, `META_ACCESS_TOKEN`, `GOOGLE_ADS_API_KEY` | **P2 (Optional)** | Unset (`BLOCKED_MISSING_INTEGRATION`) | Add only after Meta/Google approvals and human marketing sign-off |

---

## 4. Infrastructure, PostgreSQL Hardening & Legal Gate

- [ ] **PostgreSQL Least-Privilege Role:** Replace local `postgres` superuser login (`DB_ROLES` currently shows only `postgres`) with dedicated `fitnex_app` role (`NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, `SELECT/INSERT/UPDATE/DELETE` on tables + `USAGE/SELECT` on sequences). *(See Runbook Section 2)*
- [ ] **Database & Transport Encryption:** Enforce `ssl = on` + `sslmode=require` on production PostgreSQL, encrypted EBS/cloud volumes, and HTTPS/TLS 1.2+ termination at load balancer / reverse proxy (`Strict-Transport-Security` activates automatically when `NODE_ENV=production`).
- [ ] **Automated Encrypted Backups:** Configure daily encrypted off-site PostgreSQL snapshots + weekly verified restore drill.
- [ ] **DPDP Legal & Owner Sign-Offs:**
  - Qualified Indian privacy counsel review of [FITNEX_PRIVACY_NOTICE_DRAFT.md](file:///c:/Projects/Github/RKS_GYM_Project/doc/Project%20document/FITNEX_PRIVACY_NOTICE_DRAFT.md), [FITNEX_DATA_RETENTION_POLICY.md](file:///c:/Projects/Github/RKS_GYM_Project/doc/Project%20document/FITNEX_DATA_RETENTION_POLICY.md), and signed processor DPAs (Razorpay, cloud host, SMS DLT, SMTP).
  - Appoint & publish official Grievance Officer / DPO name & email, customer support email/phone, and operating hours.

---

## 5. Final Verification & Release Sign-Off

| Check | Status (Current Build) |
| :--- | :--- |
| Automated Unit Tests (`pnpm.cmd run test`) | **115 / 115 PASS** (7 test files) |
| Workspace Typecheck (`pnpm.cmd run typecheck`) | **PASS** (6/6 projects + libs) |
| API & Frontend Production Builds | **PASS** (`dist/index.mjs 2.4mb`, Vite `2258` modules, `567.79 kB` core) |
| Pre-QA DB Snapshot & Ledger Integrity | **PASS** (`37` tables, `1420 == 1420`) |
| Production Env / TLS / Legal Approvals | **PENDING OWNER EXECUTION** |

**GO / NO-GO Recommendation:**
- **Controlled Staging / Private UAT:** **GO** — All code, security hardening, migrations, builds, and automated QA checks pass.
- **Public Real-Money Production Launch:** **NO-GO** until Owner supplies P0 credentials (`SESSION_SECRET`, `ALLOWED_ORIGINS`, live DLT `SMS_PROVIDER_KEY`, live `RAZORPAY_*`), provisions least-privilege TLS PostgreSQL + HTTPS proxy + encrypted backups, and completes DPDP legal sign-off.
