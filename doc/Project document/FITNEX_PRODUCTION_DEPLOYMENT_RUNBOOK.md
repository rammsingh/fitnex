# FitNex V4 — Production Deployment & Rollback Runbook

**Target Environment:** India Cloud Region (Mumbai `ap-south-1` / Hyderabad `ap-south-2`)  
**Runtime Stack:** Node.js (`@workspace/api-server` `dist/index.mjs`) + Static Vite SPA (`@workspace/fitbharat` `dist/public`) + PostgreSQL 18+

---

## 1. Pre-Deployment Preparation (Zero Downtime / Safe Cutover)

1. **Confirm Target Artifact:**
   - Checkout verified GitHub tag/commit (`main` at `0296676` or approved release commit).
   - Never run `git pull` on a dirty server directory.
2. **Pre-Release Encrypted Backup (MANDATORY):**
   Take a full logical + schema backup and encrypt at rest before running migrations:
   ```bash
   pg_dump -h "$PG_HOST" -U fitnex_migrator -d fitnex -Fc -f "/backups/fitnex_pre_v4_$(date +%Y%m%d_%H%M%S).dump"
   # Encrypt using KMS / GPG / OpenSSL AES-256 before moving to off-site object storage
   openssl enc -aes-256-cbc -pbkdf2 -salt -in /backups/fitnex_pre_v4_*.dump -out /backups/fitnex_pre_v4.dump.enc -pass env:BACKUP_ENC_KEY
   ```
3. **Verify Attachment Storage Path Permissions:**
   - Provision persistent private disk directory outside public web root (default `storage/support-attachments/`) readable/writable **only** by API service user. Never serve `storage/` via Nginx/CDN directly — all downloads must pass authenticated `GET /api/support/attachments/:attachmentId`.

---

## 2. PostgreSQL Production Role, TLS & Backup Setup

Run as `postgres` administrator **once** during database provisioning (currently local dev only has `postgres` superuser and `ssl=off`):

```sql
-- 1. Dedicated least-privilege runtime role (NO SUPERUSER, NO CREATEDB)
CREATE ROLE fitnex_app LOGIN PASSWORD '<STRONG_GENERATED_PASSWORD>' NOSUPERUSER NOCREATEDB NOCREATEROLE;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO fitnex_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO fitnex_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO fitnex_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO fitnex_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO fitnex_app;
```

- Enforce PostgreSQL server TLS (`ssl = on` in `postgresql.conf`) and restrict `pg_hba.conf` to `hostssl fitnex fitnex_app <APP_SUBNET_CIDR> scram-sha-256`.
- Set app runtime connection string to:
  `DATABASE_URL=postgresql://fitnex_app:<PASS>@<DB_HOST>:5432/fitnex?sslmode=require`

---

## 3. Schema Migration Execution

Execute idempotent V4 migrations using dedicated migration role (`fitnex_migrator` or admin maintenance window) in strict sequential order:

```bash
psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f lib/db/migrations/0001_v4_support_and_ai_marketing.sql
psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f lib/db/migrations/0002_v4_dpdp_and_reviews.sql
psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f lib/db/migrations/0003_v4_auth_and_devices.sql
```

Re-grant `fitnex_app` DML privileges on newly created V4 tables if not covered by `ALTER DEFAULT PRIVILEGES`.

Verify baseline integrity right after migrations:
```sql
SELECT count(*) AS tables FROM information_schema.tables WHERE table_schema = 'public'; -- Expect 37
SELECT
  (SELECT COALESCE(SUM(balance + bonus_balance),0) FROM wallets) AS wallet_float,
  (SELECT COALESCE(SUM(amount),0) FROM credit_ledger) AS ledger_sum;
-- Must match identically!
```

---

## 4. Build, Reverse Proxy & Service Launch

1. Install & build production artifacts:
   ```bash
   pnpm install --frozen-lockfile
   pnpm --filter @workspace/api-server run build
   pnpm --filter @workspace/fitbharat run build
   ```
2. Configure Nginx / Load Balancer:
   - Terminate TLS 1.2/1.3 (`https://`), proxy `/api/*` -> `http://127.0.0.1:8081` preserving `X-Forwarded-For`, `X-Forwarded-Proto`, `Host`, and serve `artifacts/fitbharat/dist/public` with SPA fallback to `index.html`.
   - Set Express `app.set("trust proxy", 1)` behind your reverse proxy so `req.ip` and rate limiters inspect real client IPs accurately.
3. Start `@workspace/api-server` via process manager (`systemd` / PM2 / container):
   ```bash
   NODE_ENV=production PORT=8081 node --enable-source-maps artifacts/api-server/dist/index.mjs
   ```

---

## 5. Post-Deploy Smoke Checks (First 10 Minutes)

1. `GET /api/healthz` returns `200 {"status":"ok"}` and headers include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, and **no** `X-Powered-By`.
2. Verify disallowed CORS origin (`Origin: https://untrusted.example`) is rejected cleanly (`500`/`403`), while `ALLOWED_ORIGINS` succeeds.
3. Verify unconfigured `devOtp` is **absent** from `POST /api/auth/otp/request` response in `NODE_ENV=production`.
4. Verify `GET /api/facilities/featured` and `GET /api/discover/near` load with `phone: null` for public requests.
5. Verify Partner & Admin sign-in on `/login`, Support Desk queue load on `/admin-panel`, and wallet ledger reconciliation (`wallet_float == ledger_sum`).

---

## 6. Deterministic Rollback Plan

If critical regression, ledger mismatch, or 5xx spike occurs within release window:

1. **Immediate Traffic Drain / App Rollback (Zero Data Loss):**
   - Point process manager / symlink back to previous stable release build (`api-server` + `fitbharat` dist) and reload.
   - Because V4 migrations (`0001`–`0003`) are **strictly additive** and keep existing `users`, `sessions`, `wallets`, `credit_ledger`, `bookings`, `slots`, `facilities`, and `payouts` columns compatible, previous app binaries continue reading/writing safely without emergency DDL drops.
2. **Feature Kill Switches (No Redeploy Needed):**
   - **Halt AI / Growth Spend:** Admin toggles **Emergency Stop** (`PUT /api/growth/config` `{"emergencyStop": true}`) immediately pausing all AI copy & campaign publishing.
   - **Disable Real OTP Fallback Issue:** Never set `ALLOW_MOCK_OTP_IN_PROD=true`.
3. **Database Full Restore (Only If Severe Data Corruption Occurs):**
   ```bash
   # Stop API workers first to prevent partial writes
   openssl enc -d -aes-256-cbc -pbkdf2 -in /backups/fitnex_pre_v4.dump.enc -out /backups/restore.dump -pass env:BACKUP_ENC_KEY
   pg_restore -h "$PG_HOST" -U fitnex_migrator -d fitnex --clean --if-exists /backups/restore.dump
   ```
   Verify `wallet_float == ledger_sum` before re-enabling traffic.
