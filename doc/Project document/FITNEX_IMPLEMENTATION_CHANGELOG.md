# FitNex — Implementation Changelog (V4 Release Candidate)

## Database & Migrations
- Added Drizzle schema files:
  - `lib/db/src/schema/support.ts`
  - `lib/db/src/schema/aiMarketing.ts`
  - `lib/db/src/schema/dpdpAndReviews.ts`
  - `lib/db/src/schema/authSecurity.ts`
- Extended `lib/db/src/schema/users.ts`, `sessions.ts`, `index.ts`.
- Added SQL migrations `0001_v4_support_and_ai_marketing.sql`, `0002_v4_dpdp_and_reviews.sql`, `0003_v4_auth_and_devices.sql`.
- Updated `.gitignore` to ignore runtime `storage/` uploads.
- Updated `.env.example` documenting CORS, OTP, Razorpay, OAuth, WhatsApp, Meta, and Google Ads keys.

## Backend API (`@workspace/api-server`)
- Added `src/middlewares/security.ts` (security HTTP headers, strict CORS allowlist, `createRateLimiter` `429 Retry-After`).
- Hardened `src/app.ts` (`x-powered-by` disabled, `securityHeaders`, `strictCorsMiddleware`, `1mb` JSON body limit).
- Added Support Centre: `src/utils/supportEngine.ts`, `src/routes/support.ts`, `src/lib/notify.ts` (`notifyAdminsForSupport`), `src/lib/email.ts` (`escapeHtml()` + `sendSupportEmail`).
- Added AI Marketing Engine: `src/services/aiEngine.ts`, `src/routes/growthEngine.ts`.
- Added DPDP Privacy & Reviews: `src/routes/dpdpAndReviews.ts`.
- Added Multi-Auth & Single-Device Security: `src/utils/authSecurityEngine.ts`, `src/routes/authSecurity.ts`, updated `src/routes/auth.ts` (fail-closed prod OTP check, rate limiter, unchecked marketing opt-in, `fb_device` lock).
- Redacted `phone` & `ownerName` from public unauthenticated responses in `src/routes/osmSync.ts`.
- Added Vitest test files: `supportEngine.test.ts`, `aiEngine.test.ts`, `authSecurityEngine.test.ts`, `securityMiddleware.test.ts`.

## Frontend UI (`@workspace/fitbharat`)
- Added `React.lazy()` + `Suspense` route code-splitting and `staleTime: 30_000` in `src/App.tsx`.
- Added `src/pages/support.tsx`, `src/pages/growth-command-centre.tsx`, `src/components/admin-support-desk.tsx`, `src/components/privacy-dashboard.tsx`, `src/components/admin-privacy-tab.tsx`, `src/components/facility-reviews.tsx`, `src/components/security-devices-card.tsx`.
- Enhanced `src/pages/home.tsx`, `src/pages/booking-detail.tsx`, `src/pages/admin.tsx`, `src/pages/admin-panel.tsx`, `src/pages/profile.tsx`, `src/pages/facility.tsx`, `src/pages/login.tsx`, `src/components/layout.tsx`, `src/lib/modules.ts`.

## Documentation (`doc/Project document/`)
- Created complete QA, Security Audit, Support Guides, AI Marketing Architecture/Agents/Budget/Integration/Tests, Product UX, Growth Strategies, DPDP Compliance Suite (9 docs), Owner Requirements/Decisions, Implementation Report, and Production Readiness Report.
