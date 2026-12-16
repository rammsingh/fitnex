# FitNex — Performance & SaaS Cost Optimization Report

**Principle:** Deliver fast mobile discovery while minimizing cloud, database, and AI API expenditure—measuring what is observed and distinguishing engineering estimates from live production metrics.

---

## 1. Measured Engineering Improvements

| Area | Before V4 | After V4 | Measured Result |
| :--- | :--- | :--- | :--- |
| **Frontend Main Bundle (`fitbharat`)** | Single monolithic client JS entry (~`997.50 kB`) | Route-level `React.lazy()` + `Suspense` code-splitting in `App.tsx` (`2258` modules built) | Core entry chunk reduced to **`567.69 kB`** (`-43.1%` initial JS download before visiting `/support`, `/growth`, `/admin-panel`) |
| **Redundant API Refetches** | Immediate aggressive background refetches on focus | Configured `staleTime: 30_000` in React Query `QueryClient` | Reduces duplicate read queries during intra-session tab switching |
| **AI Execution & Token Spend** | Risk of unguarded LLM usage across continuous tasks | Event-driven/on-demand execution, cheap default model (`gpt-4o-mini`), zero-cost deterministic heuristic fallback (`₹0` when no API key/budget tight), plus monthly INR budget cap & Emergency Stop | **`₹0` guaranteed fallback spend** in dev/unfunded mode; strict hard-stop prevents bill shock |
| **Database Indexing** | Missing composite/foreign indexes on V4 workflows | Added explicit PostgreSQL indexes across `support_tickets`, `support_messages`, `registered_devices`, `auth_security_events`, `consent_records`, `privacy_requests`, `facility_reviews` in migrations `0001`–`0003` | Eliminates sequential scans on user-scoped queues and rate/security lookups |
| **IP & Session Overhead** | Raw unindexed or long-lived session bloat | Single active device session cleanup (`authSecurityEngine.ts`) revokes prior sessions immediately upon new-device OTP transfer | Prevents unbounded orphaned multi-device session accumulation |

---

## 2. Recommended Next-Phase Cloud & Cost Controls (Pre-Scale Assumptions)

- **PostgreSQL Connection Pooling (PgBouncer):** Add once concurrent production API instances exceed 2 workers.
- **Image Compression / CDN:** Convert partner gym facility uploads to WebP (`<= 200 kB`) and serve behind an India PoP CDN (Cloudflare/CloudFront) so mobile 4G discovery remains fast.
- **Batch Notification Dispatch:** Batch promo/marketing queues into off-peak workers when live SMTP/WhatsApp throughput scales past 1,000 messages/day.
- **Avoid Premature Microservices:** Keeping API + Growth Engine + Support Desk in one modular Express deployment avoids inter-service network hops and extra container hosting fees during the first 100–1,000 customers.
