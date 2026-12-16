# FitNex — Marketing & Auth External Integration Status

**Rule:** FitNex **never simulates a successful external publish**. Unconfigured external providers return explicit `BLOCKED_MISSING_INTEGRATION` statuses or honest setup notices so manual workflows remain safe and auditable.

---

## 1. Integration Matrix

| Integration | Channel / Purpose | Required `.env` Variables | Current Status | Runtime Behaviour When Unconfigured |
| :--- | :--- | :--- | :--- | :--- |
| **FitNex In-App Notifications** | Customer/Partner retention alerts, ticket updates, approved promo drops | Built-in PostgreSQL `notifications` table | **ACTIVE** | Delivers real in-app notifications in `/notifications` |
| **AI Content & Triage (`OpenAI`)** | Content Studio (`en`/`hi`/`hinglish`), Strategy scan, Support summary | `OPENAI_API_KEY` | **OPTIONAL (`₹0` fallback active)** | Uses deterministic template/heuristic generator with `costInr: 0` |
| **SMTP Email** | Ticket notifications, approved email campaigns, sales alerts | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | **OPTIONAL (Pending Owner SMTP creds)** | Returns `BLOCKED_MISSING_INTEGRATION` on bulk Email campaign publish; logs safe skip for notifications |
| **WhatsApp Business API** | Consent-only promo campaigns & customer support alerts | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (+ approved Meta templates) | **BLOCKED (Missing Credentials)** | Campaign `/publish` returns `409` / `BLOCKED_MISSING_INTEGRATION` with copy-ready WhatsApp message |
| **Meta Marketing (IG / FB)** | Paid/organic Meta ad & post publishing | `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID` | **BLOCKED (Missing Credentials)** | Returns `BLOCKED_MISSING_INTEGRATION` with copy-ready Meta creative |
| **Google Ads API** | Search & Local Performance campaigns | `GOOGLE_ADS_API_KEY`, customer account tokens | **BLOCKED (Missing Credentials)** | Returns `BLOCKED_MISSING_INTEGRATION` with copy-ready RSA headline/description |
| **SMS / OTP Provider** | Real mobile OTP delivery + device transfer verification | `SMS_PROVIDER_KEY` | **DEV MOCK ONLY** | Works locally in non-prod dev mode; **fails closed in `NODE_ENV=production`** unless `ALLOW_MOCK_OTP_IN_PROD=true` |
| **Google OIDC & Apple Sign-In** | One-tap social login & account linking | `GOOGLE_OAUTH_CLIENT_ID`, `APPLE_CLIENT_ID` | **READY — NEEDS CLIENT IDS** | Backend verification logic & `/login` UI implemented; UI displays honest setup prompt if client IDs unset |
| **Razorpay Gateway & Webhooks** | Paid credit top-ups & payout transfers | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | **TEST / MOCK READY** | Real money flows remain disabled until live KYC keys configured |
