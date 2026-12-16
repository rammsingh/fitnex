# FitNex Final Security Audit Report

**Audit Date:** 2026-12-17  
**Scope:** Application Auth/RBAC/OAuth/Device Security, SQL Injection, PostgreSQL Security, API Hardening, Frontend XSS, DPDP Data Protection, Business Logic Race/Replay Protection, and Infrastructure/Deployment Readiness.

---

## 1. Confirmed Findings & Implemented Fixes

| ID | Severity | Domain | Finding | Fix Implemented & File Reference | Status |
|---|---|---|---|---|---|
| SEC-01 | **High** | API / CORS | `app.use(cors({ origin: true, credentials: true }))` reflected any third-party origin with credentials. | Added `isOriginAllowed()` allowlist via `ALLOWED_ORIGINS` / `APP_URL` in [`middlewares/security.ts`](../../artifacts/api-server/src/middlewares/security.ts) and [`app.ts`](../../artifacts/api-server/src/app.ts). Disallowed origins return error; verified in `V4-SEC-HDR`. | **FIXED** |
| SEC-02 | **High** | HTTP Headers | Missing browser security headers and exposed `X-Powered-By: Express`. | Disabled `x-powered-by`; enforced `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, and prod `Strict-Transport-Security`. | **FIXED** |
| SEC-03 | **High** | Auth / OTP | `/auth/otp/request` and `/auth/otp/verify` had no rate limiting and exposed `devOtp` regardless of `NODE_ENV`. | Added per-IP/phone `createRateLimiter` (`429 Retry-After`), hid `devOtp` when `NODE_ENV === "production"`, and added production `SMS_PROVIDER_KEY` fail-closed guard ([`routes/auth.ts`](../../artifacts/api-server/src/routes/auth.ts)). | **FIXED** |
| SEC-04 | **High** | Auth / Device | `device-login` relied solely on client JSON `deviceId` without cryptographic server binding or concurrent-session invalidation. | Added cryptographic `HttpOnly fb_device` cookie + SHA-256 `registered_devices` table, single-active-device lock (`409 DEVICE_CONFLICT`), OTP-verified transfer (`/api/auth/device/transfer`) revoking all old sessions, and admin activity monitor ([`routes/authSecurity.ts`](../../artifacts/api-server/src/routes/authSecurity.ts)). | **FIXED** |
| SEC-05 | **High** | Email / HTML Injection | Outbound HTML email templates interpolated unescaped user/lead/ticket strings (`lead.name`, `facilityName`, `heading`, `bodyText`). | Added `escapeHtml()` utility and wrapped all interpolated user/lead/ticket fields in [`lib/email.ts`](../../artifacts/api-server/src/lib/email.ts). | **FIXED** |
| SEC-06 | **Medium** | DPDP / API PII | Unauthenticated `GET /api/osm/facilities` exposed gym `phone` and `ownerName` fields publicly. | Redacted `phone` and `ownerName` unless authenticated as `ADMIN` or `MARKETING` ([`routes/osmSync.ts`](../../artifacts/api-server/src/routes/osmSync.ts)). | **FIXED** |
| SEC-07 | **High** | Support Files | Untrusted filenames or spoofed MIME extensions could bypass basic header checks on attachment uploads. | Enforced magic-byte file verification (`PNG`/`JPEG`/`WEBP`/`PDF`), `<= 5 MB` cap, filename traversal sanitization, UUID `storageKey`, and authenticated download streaming ([`utils/supportEngine.ts`](../../artifacts/api-server/src/utils/supportEngine.ts), [`routes/support.ts`](../../artifacts/api-server/src/routes/support.ts)). | **FIXED** |
| SEC-08 | **High** | Support Privacy | Internal staff notes & credit-card/secret leaks must never reach customers/partners. | Physically separated `support_internal_notes` table, excluded from non-admin `GET /tickets/:id`, and added regex secret/PAN redaction on intake (`sanitizeSupportText`). | **FIXED** |
| SEC-09 | **Medium** | Frontend RBAC | Direct URL navigation by `USER` role to `/admin-panel`, `/admin`, `/partner`, `/marketing` rendered portal shells before API 403. | Added frontend `allowedRoles` enforcement in [`App.tsx`](../../artifacts/fitbharat/src/App.tsx) (`Access Denied` screen). | **FIXED** |

---

## 2. Clean Audits Verified Without Defects

- **SQL Injection Audit:** Inspected all `sql` usages (`discover.ts`, `osmSync.ts`, `wallet.ts`, `support.ts`, `osmIngestion.ts`). Zero raw string interpolation (`sql.raw`) exists; all dynamic values use Drizzle parameterized tagged templates.
- **IDOR / Ownership Audit:** `admin.ts` (`assertOwnsFacility`), `partnerDesk.ts` (`eq(facilitiesTable.ownerId, userId)`), `earnings.ts` (`requirePartner` / `requireAdmin`), `support.ts` (`canAccessTicket`), and `dpdpAndReviews.ts` (`ATTENDED` booking ownership) all enforce server-side ownership checks.
- **Business Logic & Race Conditions:** `bookings.ts` uses `db.transaction` + `.for("update")` locks on slots and wallets; `checkinTotp.ts` blocks TOTP reuse once marked `ATTENDED`; `support.ts` uses optimistic `version` locking (`409` on concurrent edits); `settlementEngine.ts` restricts partner payouts to realized `ATTENDED` credits (`-25%` comm `-18%` GST).
- **Frontend XSS:** Repo-wide search found zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval()` calls.
- **Secrets Scan:** Zero committed passwords, API keys, or session secrets across tracked files; `.env`, `database/*.sql`, and `storage/` are ignored in `.gitignore`.

---

## 3. Remaining Security Risks Requiring Owner Action Before Production

1. **SMS OTP Delivery (`SMS_PROVIDER_KEY`):** Configure a real DLT-approved Indian SMS OTP provider (MSG91/Twilio) instead of setting `ALLOW_MOCK_OTP_IN_PROD`.
2. **Real Payment Gateway (`RAZORPAY_*`):** Wire live Razorpay order signature verification & HMAC-SHA256 webhooks before enabling paid user top-ups.
3. **OAuth Provider Secrets:** Set `GOOGLE_OAUTH_CLIENT_ID` and `APPLE_CLIENT_ID` to activate live Google/Apple Sign-In flows.
4. **Database & TLS Deployment:** Enforce PostgreSQL TLS (`sslmode=require`), dedicated least-privilege DB role (avoid `postgres` superuser app connection in production), HTTPS reverse-proxy termination, and encrypted automated off-site DB backups.
