# FitNex — Third-Party Data Processor Register

> [!IMPORTANT]
> **Legal & Procurement Action Required:** Executed Data Processing Agreements (DPAs) and cross-border transfer reviews are required with every live external processor prior to production launch.

---

## 1. External Processors & Data Flows

| Processor / Service | Purpose | Personal Data Shared | Current Integration State | Data Localization / Cross-Border Note | Security & Privacy Controls |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Razorpay** | UPI/card/netbanking top-up & partner payouts | Payment amount, order ref, user ref (card/UPI handled directly by Razorpay) | Configured keys optional in `.env`; server HMAC verification & idempotent webhook ready | India-regulated payment aggregator | Signature verification mandatory; raw card data never hits FitNex DB |
| **PostgreSQL Database** | Core relational data store | All FitNex operational & financial records | **Active locally** (`localhost:5432`, 37 tables) | Must be hosted in India region (e.g., Mumbai/Hyderabad cloud region) for production | Parameterized Drizzle ORM, strict role privileges, SSL/encryption at rest needed in prod |
| **OpenAI API (`gpt-4o-mini`)** | AI content copy, ticket summary, recommendation assist | Anonymized metrics, campaign briefs, redacted ticket text (no phones/passwords/PAN) | Optional (`OPENAI_API_KEY`); `₹0` deterministic fallback active | US / Global processing unless regional enterprise endpoint used | Monthly hard cap, Emergency Stop, prompt PII minimization, Human Approval gate |
| **Google OAuth / OIDC** | Customer/Partner Sign-In | Verified Google email, subject `sub`, name (`tokeninfo` server validation) | **Missing `GOOGLE_OAUTH_CLIENT_ID`** (UI honest setup notice) | Global identity provider | Server-side audience (`aud`) verification + verified email account linking |
| **Apple Sign-In** | iOS/Web Apple authentication | Verified Apple `sub`, masked/relay email (JWKS RS256 verification) | **Missing `APPLE_CLIENT_ID`** | Global identity provider | Cryptographic JWKS signature verification via `jose` |
| **SMTP Email Provider** | Ticket updates, billing/sales alerts, passwordless notices | Recipient email, escaped HTML template text | Optional SMTP config (`email.ts`); graceful skip when unconfigured | Depends on chosen provider (prefer India/ISO-27001 vendor) | `escapeHtml()` XSS protection enforced on all dynamic fields |
| **WhatsApp Business API** | Transactional updates & **consent-only** marketing | Phone number, template parameters | **BLOCKED (`WHATSAPP_ACCESS_TOKEN` missing)** | Meta cloud servers (check cross-border & TRAI/Meta template rules) | Strictly requires `marketingOptIn = true` + Human Approval before bulk send |
| **SMS / OTP Gateway** | Mobile login & device-switch OTP | Mobile number + short-lived OTP | **Dev mock mode** (`SMS_PROVIDER_KEY` pending for production) | Must use DLT-registered Indian SMS provider (TRAI compliance) | Fail-closed check blocks mock OTP in `NODE_ENV=production` unless explicitly overridden |
| **Google Ads / Meta Marketing API** | Paid campaign publishing & attribution | Aggregate campaign specs, UTM tags | **BLOCKED (`GOOGLE_ADS_API_KEY` / Meta token missing)** | Global ad networks | No bulk PII uploads without explicit consent & DPA |
| **Cloud Host & Object Storage** | App hosting & `storage/support-attachments/` | Request logs, uploaded receipts | Local workspace dev mode | Host in India region for low latency & data residency | `storage/` gitignored; private authenticated download route only |
