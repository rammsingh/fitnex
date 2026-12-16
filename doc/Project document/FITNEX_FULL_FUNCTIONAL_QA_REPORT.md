# FITNEX FULL FUNCTIONAL QA REPORT (V2 + V3 Complete UI & Security Verified)

**Target System:** Fitnex (RKS GYM) — B2C & B2B Fitness Aggregator  
**Test Environment:** Local Windows (`http://localhost:5173` Vite SPA + Proxy → `http://127.0.0.1:8081` Express 5 API → PostgreSQL 18 `fitnex` DB)  
**Pre-QA Backup Taken:** `database/fitnex_pre_qa_backup.sql` (4,175,643 bytes, restored cleanly after V1 & V2 mutation testing)  
**Date:** 2026-12-16  

---

## Executive Summary

| Suite / Scope | Executed | Passed | Failed | Blocked | Notes |
|---|---:|---:|---:|---:|---|
| Unit Tests (`creditEngine`, `checkinTotp`, `settlement`) | 99 | **99** | 0 | 0 | 47 `creditEngine` + 3 `checkinTotp` + 49 `settlement` tests (`vitest run`) |
| Workspace Typecheck (`tsc --build` + 6 pkgs) | 6 | **6** | 0 | 0 | `api-server`, `fitbharat`, `fitnex-partners-deck`, `fitnex-users-deck`, `mockup-sandbox`, `scripts` |
| Production Builds (`api-server`, `fitbharat`) | 2 | **2** | 0 | 0 | `dist/index.mjs` + `dist/public/*` |
| V1 Business-Flow, RBAC & DB Verification | 38 | **38** | 0 | 0 | Re-tested after V1 RBAC & TOTP fixes (`qa_results_after_fix.json`) |
| V2 Remediation QA (OUT-01, OUT-02, OUT-03, OUT-05) | 12 | **12** | 0 | 0 | `qa_v2_results.json`: port 8081, mixed-bucket refunds, ATTENDED 25%+18% GST payout eligibility |
| Chrome Browser Visual / DOM / Console / Responsive QA | 10 routes | **10** | 0 | 0 | Verified in Chrome `159.0.8154.58` via `127.0.0.1:9222` (Desktop `1440x900` + Mobile `390x844`, 0 console errors, 0 broken images) |

---

## V2 Remediation Summary & Documented Accounting Rules

### Priority 1 — `OUT-01`: Partner Payout & Settlement Alignment (**RESOLVED**)
- **Root Cause:** `earnings.ts` previously calculated `availableForPayout` on **100% gross** credits of `ne(status, "CANCELLED")` bookings (including un-attended `BOOKED` escrow slots), while `audit.ts` used `25%` commission + `18%` GST on commission (`70.5%–71%` net).
- **Accounting Rules Implemented & Documented:**
  1. **Realized Eligibility (`ATTENDED` Only):** Only bookings with `status = 'ATTENDED'` count toward partner earnings (`earnings.ts`) and partner settlements (`audit.ts` `/audit/partner-settlements`, `/audit/my-settlement`, `/audit/export.csv`). `BOOKED` reservations remain in `PARTNER_ESCROW` until QR check-in because users can still cancel `BOOKED` slots for a 100% refund. `CANCELLED` bookings yield `0`.
  2. **Commission & GST Deduction:** Extracted shared `calcSettlement()` and `calcAvailableForPayout()` into `artifacts/api-server/src/utils/settlementEngine.ts`:
     - `commission = Math.floor(attendedGrossCredits * 0.25)`
     - `gst = Math.floor(commission * 0.18)`
     - `netCredits = attendedGrossCredits - commission - gst`
     - `availableForPayout = Math.max(0, netCredits - paidOutCredits - pendingPayoutCredits)`
  3. **Historical Seed Note:** Pre-remediation seed data contains `2 PAID` payouts totaling `80` credits for legacy user `98ad9c81-b75d-4c00-88a0-3d3980601d23` (`1 BOOKED` = `80` cr, `0 ATTENDED`). Clamping `availableForPayout` with `Math.max(0, ...)` prevents negative balances while blocking any further over-payout.
  4. **Platform Audit Summary Note:** `GET /api/audit/summary` continues to report platform-wide `credit_ledger` volume (`totalBookingCredits - totalRefundCredits = 90` cr in seed DB), as `credit_ledger` records `BOOKING`/`REFUND` events rather than `ATTENDED` check-in events.
  5. **Partner Hub UI:** Updated `artifacts/fitbharat/src/components/earnings-tab.tsx` to display `Available for Payout (Net)` with `"credits (after 25% fee + GST)"` and to hide the `Mark paid` button from non-admin Partner views.

### Priority 2 — `OUT-02`: Original Wallet Bucket Refunds (**RESOLVED**)
- **Root Cause:** Booking reservation deducted `bonusBalance` first and `balance` second, but cancellation refunded 100% of `creditsCharged` into `wallets.balance`, converting non-withdrawable bonus credits into main paid balance.
- **Fix Implemented & Documented:**
  1. Added `paid_credits_used` (`integer NOT NULL DEFAULT 0`) and `bonus_credits_used` (`integer NOT NULL DEFAULT 0`) to `bookings` (`lib/db/src/schema/bookings.ts` + applied via `ALTER TABLE` to PostgreSQL `fitnex`).
  2. Extracted pure `deductWalletBuckets()` and `refundWalletBuckets()` in `artifacts/api-server/src/utils/creditEngine.ts` and wired both into `bookings.ts`.
  3. **Legacy Fallback Rule:** For historical rows created before bucket tracking (`paid_credits_used + bonus_credits_used === 0` with `creditsCharged > 0`), cancellation falls back to crediting `wallets.balance` so legacy bookings still refund in full.

### Priority 3 — `OUT-03`: Port 8080 Conflict Investigation (**RESOLVED**)
- **Finding:** `netstat -ano` and `Get-Process -Id 5948` identified **PID `5948` as `httpd.exe`** (Apache HTTP Server) bound to IPv4 `0.0.0.0:8080`.
- **Resolution (Zero Unrelated Processes Killed):** Left `httpd.exe` untouched and configured Fitnex API server default port to **`8081`** in `.env`, `.env.example`, `artifacts/api-server/src/index.ts`, and Vite proxy target `http://localhost:8081` in `artifacts/fitbharat/vite.config.ts`. Both `http://127.0.0.1:8081/api/healthz` and `http://127.0.0.1:5173/api/healthz` now respond HTTP `200 {"status":"ok"}`.

### Priority 4 & 5 — `OUT-04` / `OUT-05`: Chrome UI QA & `/profile` Visual Check (**RESOLVED**)
- **Root Cause of `chrome_devtools` MCP Connection Failure:** Host Chrome PID `17964` (`C:\Users\ramak\AppData\Local\Google\Chrome\User Data`) did not have `chrome://inspect/#remote-debugging` enabled (`DevToolsActivePort` absent), while remote debugging on port `9222` (PID `29360`) was running under `--user-data-dir="C:\Users\ramak\AppData\Local\Temp\fitnex-chrome-qa"`. Because the built-in MCP client looks specifically for `User Data\DevToolsActivePort`, it threw `ENOENT`.
- **Resolution & Complete UI Verification:** Executed full Chrome CDP UI and interactive Phase 1/2 verification directly against Chrome `159.0.8154.58` on `http://127.0.0.1:9222` across all **10 routes** (`/`, `/login`, `/wallet`, `/bookings`, `/admin`, `/partner`, `/admin-panel`, `/marketing`, `/partner-register`, `/profile`) at Desktop (`1440x900`) and Mobile (`390x844`).
- **UI Defects Found & Fixed During Chrome Pass:**
  1. `artifacts/fitbharat/src/pages/partner-desk.tsx`: Fixed mobile `390x844` horizontal overflow (`460px -> 390px`) on `/partner` `TabsList`.
  2. `artifacts/fitbharat/src/pages/admin-panel.tsx`: Fixed React missing `key` prop error in `UserRegistryTab` (`<Fragment key={u.id}>`).
  3. `artifacts/fitbharat/src/pages/bookings.tsx`: Fixed React nested `<a>` inside `<a>` hydration error on empty bookings CTA (`<Link href="/" className="...">`).
  4. `artifacts/fitbharat/src/App.tsx`: Added `allowedRoles` enforcement on `/admin`, `/admin-panel`, `/marketing`, `/partner` (`Access Denied` view for unauthorized `USER` role).
- **`OUT-05` Visually Confirmed:** `/profile` displays the 8-char referral code (`ZJ54AKAW` / `9DJDWHE6`) and full invite URL (`http://localhost:5173?ref=...`) cleanly on both Desktop and Mobile.

---

## V2 Remediation & Regression Test Cases

| Test Case ID | Module | Test Scenario | Expected Result | Actual Result | Status | Evidence | Severity | Recommended Fix |
|---|---|---|---|---|---|---|---|---|
| V2-PORT-01 | Infra / Port | Probe `127.0.0.1:8081/api/healthz` & `127.0.0.1:5173/api/healthz` without killing `httpd.exe` (PID 5948) | HTTP `200 {"status":"ok"}` on both | `8081=200:{'status': 'ok'}`, `5173=200:{'status': 'ok'}`; `httpd.exe` untouched | **PASS** | `qa_v2_results.json` | High | None |
| V2-WAL-01 | Wallet / DB | Create user `9222220001` (`+100` bonus) + top-up ₹500 (`+50` paid) | DB `wallets`: `50 \| 100` | DB `50\|100` | **PASS** | PostgreSQL `wallets` | Critical | None |
| V2-BKT-01 | Booking / Buckets | Book `100`-cr slot with `50` paid + `100` bonus | Deducts `100` bonus, `0` paid (`booking=0\|100`, `wallet=50\|0`) | `booking=0\|100`, `wallet=50\|0` | **PASS** | PostgreSQL `bookings` & `wallets` | Critical | None |
| V2-BKT-02 | Booking / Buckets | Referral adds `+10` bonus (`50\|10`), then book `30`-cr slot | Splits `20` paid + `10` bonus (`booking=20\|10`, `wallet=30\|0`) | `booking=20\|10`, `wallet=30\|0` | **PASS** | PostgreSQL `bookings` & `wallets` | Critical | None |
| V2-BKT-03 | Cancellation / Buckets | Cancel mixed `30`-cr booking | Restores exact buckets (`50` paid, `10` bonus) & `SUM(credit_ledger)=60` | `wallet=50\|10`, `ledger_sum=60` | **PASS** | PostgreSQL `wallets` & `credit_ledger` | Critical | None |
| V2-BKT-04 | Cancellation | Duplicate cancellation of same booking | HTTP `400`, buckets unchanged (`50\|10`) | `400`, `wallet=50\|10` | **PASS** | API + PostgreSQL | Critical | None |
| V2-SET-01 | Settlement / Escrow | Check `earnings`, `my-settlement` & payout request while `100`-cr booking is still `BOOKED` | `totalCredits=0`, `availableForPayout=0`, payout rejected (`400`) | `earnings=0\|avail=0`, `myset=0`, `payout=400` | **PASS** | API responses | Critical | None |
| V2-SET-02 | Settlement / 25%+18% GST | Scan QR (`ATTENDED` `100` cr), check `earnings`, `my-settlement`, `partner-settlements` | `gross=100`, `comm=25`, `gst=4`, `net=71`, `avail=71` across all 3 | `scan=200`, `earnings=100\|avail=71`, `myset=71\|avail=71`, `admin_set=71\|avail=71` | **PASS** | API responses | Critical | None |
| V2-SET-03 | Settlement / Payout | Request payout `72` > `71` net | HTTP `400 Only 71 credits are available for payout` | `400 {'error': 'Only 71 credits are available for payout'}` | **PASS** | API response | Critical | None |
| V2-SET-04 | Settlement / Payout | Request payout `40` <= `71` net | HTTP `200`, `availableForPayout` drops `71 -> 31` | `200`, `remaining=31` | **PASS** | API response | Critical | None |
| V2-SET-05 | Payout Auth | Partner self-approve (`mark-paid`) vs Admin approve | Partner `403`, Admin `200 PAID`, `paidOut=40`, `avail=31` | `self=403`, `adm=200:PAID`, `paidOut=40`, `avail=31` | **PASS** | API + PostgreSQL `payouts` | Critical | None |
| V2-PROF-01 | Profile / Referrals | Call `/api/wallet/referrals` used by `/profile` | HTTP `200` + `referralCode` + referral list | `200`, `referralCode='USUM52CX'`, `totalReferrals=1` | **PASS** | API JSON | Medium | Visual check pending Chrome DevTools |

---

## V1 Baseline & Fixed Tests (Carried Forward)

All 38 cases from V1 (`QA-AUTH-01..05`, `QA-REF-01`, `QA-DISC-01..02`, `QA-WAL-01..02`, `QA-RBAC-01..02`, `QA-PART-01..04`, `QA-BOOK-01..05`, `QA-QR-01..04`, `QA-CAN-01..02`, `QA-PAY-01..05`, `QA-AUD-01`) passed (`38/38`) after fixing:
- `DEF-01` (Critical): Admin-only `POST /api/admin/payouts/:id/mark-paid` (`earnings.ts`).
- `DEF-02` (Critical): Unified TOTP QR helper (`checkinTotp.ts`) used by `bookings.ts` and `partnerDesk.ts`, hardened in V3 to throw if `NODE_ENV === "production"` and `SESSION_SECRET` is unset or `< 32` chars (`index.ts`, `checkinTotp.ts`, `checkinTotp.test.ts`).
- `DEF-03` (Critical): `requireAdmin` on `GET /api/admin-panel/platform-stats` (`adminPanel.ts`).
- `DEF-04` (High): `requireRole(["PARTNER", "ADMIN"])` on Partner Hub write routes (`admin.ts`, `earnings.ts`, `partnerDesk.ts`).
- `DEF-05` (Medium/High): `/profile` referral fetch fixed from `/api/wallet` to `/api/wallet/referrals` (`profile.tsx`).

---

## Post-Remediation Database Reconciliation (Restored Clean State)

Verified on PostgreSQL `fitnex` after restoring `database/fitnex_pre_qa_backup.sql` and applying `paid_credits_used` / `bonus_credits_used` columns:
- `wallets` (`11` rows): `sum(balance) = 1120`, `sum(bonus_balance) = 300`, `total_float = 1420`.
- `credit_ledger` (`10` rows): `BONUS = +300`, `TOPUP = +1210`, `BOOKING = -90` → net sum = **`1420`** (`SUM(credit_ledger.amount) == total_float`, zero drift).
- `bookings` (`10` rows): `7 BOOKED` (`650` cr), `3 CANCELLED` (`260` cr), `0 ATTENDED`.
- `payouts` (`2` rows): `2 PAID` (`80` cr legacy payout).
- `facilities`: `13` | `slots`: `184` | `leads`: `9` | `notifications`: `5` | `osm_locations`: `20,252`.

---

## Outstanding Defects & Risks

| ID | Severity | Module | Description | Recommended Fix |
|---|---|---|---|---|
| OUT-06 | **Low** | Optional Integrations (SMTP / OpenAI) | Not configured in local `.env`; SMTP gracefully logs HTML email previews and AI Content Studio returns HTTP `503`. | Configure `SMTP_*` and `OPENAI_API_KEY` secrets in staging/production. |

*(Note: `OUT-01`, `OUT-02`, `OUT-03`, `OUT-04`, and `OUT-05` are all resolved.)*
