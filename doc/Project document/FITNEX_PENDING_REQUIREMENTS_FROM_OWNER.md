# FitNex — Pending Requirements From Business Owner

> [!IMPORTANT]
> Do **not** share passwords, API keys, or secrets in chat. Configure credentials directly in `.env` or your production secrets manager on deployment.

---

## 1. Operational, Brand & Policy Inputs Needed From You

| Item | Why FitNex Needs It | Where It Plugs In |
| :--- | :--- | :--- |
| **Official Legal Entity Details** | Legal company/LLP name, CIN/LLPIN, registered office address for invoices, GST & DPDP Privacy Notice | `FITNEX_PRIVACY_NOTICE_DRAFT.md` + Terms |
| **Grievance Officer / Privacy Contact** | Mandatory statutory contact name & `privacy@...` email under DPDP Act 2023 | `FITNEX_PRIVACY_NOTICE_DRAFT.md` + `/profile` |
| **Official Support Email & Phone/WhatsApp** | Customer-facing escalation contact & email Reply-To headers | `SMTP_FROM` & Support UI banners |
| **Support Operating Hours & Escalation SLA** | Real support availability (e.g., 8 AM – 10 PM IST) and response-time targets | Admin SLA Config (`PUT /api/support/sla-config`) |
| **Support Staff Accounts & Refund Caps** | Designating real support team logins & setting maximum INR refund limit agents can recommend without Director sign-off | User RBAC + Admin SOP |
| **Age Eligibility Policy Confirmation** | Confirming whether FitNex launches strictly as **`18+` adults only** (current implementation) or requires verifiable parental consent integration for minors | `FITNEX_DPDP_COMPLIANCE_GAP_ANALYSIS.md` |
| **Pilot Commercial Terms & Monthly Budget Cap** | Confirming `25%` commission pilot discounts (if any) & initial monthly AI (`monthlyAiBudgetInr`) + paid ads ceiling | `/growth` Budget Controls |

---

## 2. External Credentials Needed Prior to Live Production Launch

| Environment Key | Provider / Purpose | Priority |
| :--- | :--- | :--- |
| `SESSION_SECRET` | Cryptographically random >=32-byte production session secret | **P0 — Mandatory** |
| `DATABASE_URL` & DB TLS/Backups | Production PostgreSQL connection in India region with automated encrypted backups | **P0 — Mandatory** |
| `ALLOWED_ORIGINS` | Exact production frontend domains (`https://app.fitnex...`) for strict CORS | **P0 — Mandatory** |
| `SMS_PROVIDER_KEY` (TRAI DLT-registered) | Live OTP SMS delivery for customer login & device transfer (`NODE_ENV=production` refuses mock OTP without it) | **P0 — Mandatory** |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Live INR payments, top-ups & payout transfers | **P0 — Mandatory for real money** |
| `GOOGLE_OAUTH_CLIENT_ID`, `APPLE_CLIENT_ID` | Enabling live one-tap Google & Apple sign-in | **P1 — High** |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Ticket updates, sales alerts & approved emails | **P1 — High** |
| `OPENAI_API_KEY` | Live LLM generation (optional — `₹0` heuristic fallback works without it) | **P2** |
| `WHATSAPP_ACCESS_TOKEN`, `META_ACCESS_TOKEN`, `GOOGLE_ADS_API_KEY` | External marketing publishing channels | **P2** |

---

## 3. Legal Counsel Review Required

Before public launch, have a qualified **Indian privacy lawyer & Chartered Accountant** approve:
1. `FITNEX_PRIVACY_NOTICE_DRAFT.md` (and translations if needed)
2. `FITNEX_DATA_RETENTION_POLICY.md` (`8-year` tax/financial retention vs user erasure workflow)
3. Signed Data Processing Agreements (DPAs) with Razorpay, cloud host, SMS gateway, Email SMTP, and AI providers.
