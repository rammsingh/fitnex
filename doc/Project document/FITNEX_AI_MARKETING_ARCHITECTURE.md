# FitNex AI Marketing Intelligence Engine — Architecture

## 1. Design Philosophy
FitNex extends the existing monorepo rather than creating a separate app. All AI marketing workflows operate across three governed stages:
1. **Stage 1 — AI Intelligence:** Event-driven analysis of first-party PostgreSQL tables (`users`, `bookings`, `slots`, `facilities`, `referrals`, `leads`, `marketing_events`, `ai_usage_logs`) for consented users (`marketing_opt_in = true`).
2. **Stage 2 — AI Execution:** Multi-format (`15` formats), multi-language (`en`, `hi`, `hinglish`) content generation and audience segmentation. Outputs remain 100% editable and queue for Human Approval by default.
3. **Stage 3 — AI Optimization:** UTM event attribution (`IMPRESSION`, `CLICK`, `QR_SCAN`, `REGISTRATION`, `FIRST_BOOKING`, `REPEAT_BOOKING`, `REFERRAL_CONVERSION`, `PARTNER_ONBOARDED`), campaign comparison, and hard budget caps.

## 2. Database Schema (`lib/db/src/schema/aiMarketing.ts`)
- `marketing_config` — Single-row governance settings (`aiEnabled`, `humanApprovalRequired`, `emergencyStop`, `monthlyAiBudgetInr`, `maxCampaignBudgetInr`, `monthSpentInr`, `brandVoice`).
- `promo_codes` — PostgreSQL-backed promo discounts (`FLAT` / `PERCENT`), replacing static frontend mock data.
- `customer_segments` — Consent-enforced behavioral segments.
- `marketing_campaigns` — Campaign copy, UTM tags, budget cap, approval gate, and honest `BLOCKED_MISSING_INTEGRATION` states.
- `marketing_recommendations` — Actionable next-best recommendations with business reason, target audience, confidence, and suggested steps.
- `campaign_approvals` — Audit log of Admin approvals/rejections.
- `marketing_events` — Measured UTM funnel events and attributed revenue.
- `ai_usage_logs` — Provider, model, tokens, latency, INR cost estimate, and status (`SUCCESS` / `BLOCKED_BUDGET` / `BLOCKED_EMERGENCY_STOP`).

## 3. UI Module (`/growth` & `/marketing`)
Accessible under Marketing Hub (`AI Command`) and Control Tower (`AI Growth Engine`), exposing 8 tabs covering all 14 functional sections cleanly.
