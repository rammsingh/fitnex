# FitNex — Data Retention, Anonymisation & Deletion Policy

> [!IMPORTANT]
> **Legal & Tax Counsel Review Required:** Exact retention durations must be verified by an Indian Chartered Accountant and legal counsel against the Income Tax Act, GST regulations, Payment & Settlement guidelines, and DPDP Act 2023.

---

## 1. Guiding Principle: Legal Retention vs Erasure

Under DPDP Act Sec. 12(3), a Data Principal's erasure request must be honoured **unless retention is necessary for compliance with any law for the time being in force**. Therefore, FitNex uses **tiered retention & anonymisation** instead of destructive hard deletion of financial rows.

---

## 2. Retention Matrix (Proposed Policy Pending Owner/Legal Sign-Off)

| Record Category | Table(s) | Proposed Retention Window | Action at Expiry / Deletion Request | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| **Customer Profile & Contact** | `users` | Active lifetime + **3 years** inactivity notice *(configurable)* | Anonymise `name`, `phone`, `email`, unlink OAuth identities on approved `deletion` request | Purpose limitation (Sec. 8(7)) |
| **Financial Ledger, Payments, Payouts** | `wallets`, `credit_ledger`, `payments`, `payouts`, `bookings` (financial ref) | **8 financial years** | **RESTRICTED RETENTION — DO NOT DELETE** on user deletion request; keep ledger integrity (`wallet_float == ledger_sum`) | GST, Income Tax, corporate & partner settlement audit compliance |
| **Auth Sessions & Device Locks** | `sessions`, `registered_devices`, `auth_security_events` | Active session / **12–24 months** security log rolling purge | Revoke immediately on logout/device change; purge stale expired sessions | Security auditing vs data minimization |
| **Consent Audit Trail** | `consent_records` | Lifetime of relationship + **3 years** | Retain immutable proof of historical consent/withdrawal (anonymised user link after erasure) | Legal proof of lawful processing |
| **Support Tickets & Attachments** | `support_tickets`, `support_messages`, `support_attachments` | **3 years** after `CLOSED` *(safety disputes longer)* | Mask user identifiers & delete binary files from `storage/` after retention window | Dispute resolution & safety accountability |
| **Marketing Leads & Campaign Analytics** | `marketing_leads`, `partner_acquisition_leads`, `campaign_events` | **24 months** inactivity | Opt-out suppression list retained minimal hash; expire raw unused leads | Growth outreach & DND compliance |
| **AI Usage Logs** | `ai_usage_logs` | **24 months** | Aggregate monthly spend totals; purge prompt previews containing operational text | Cost & budget auditing |
| **Privacy Requests & Breach Incidents** | `privacy_requests`, `data_breach_incidents` | **5–8 years** | Retain compliance evidence log | Regulatory defense & Board accountability |

---

## 3. Operational Deletion Workflow (`privacy_requests`)

1. Customer submits a `deletion` request via `/profile` -> `Privacy & Data Controls` (`POST /api/privacy/requests`).
2. Admin reviews open bookings, pending payouts, or active disputes in **Admin Panel -> Privacy & Breaches**.
3. Upon approval:
   - Personal identifiers are slated for anonymisation and marketing flags forced `false`.
   - Financial ledgers (`credit_ledger`, `payments`, `bookings`) remain intact and reconciled.
   - Audit record is preserved in `privacy_requests`.
