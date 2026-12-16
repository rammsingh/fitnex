# FitNex — DPDP Act 2023 & Rules 2025 Implementation Roadmap

> [!IMPORTANT]
> **Legal Disclaimer:** Phased milestones reflect our verified technical understanding of MeitY G.S.R. 846(E) (13 Nov 2025). **Schedule and legal interpretations must be validated by FitNex's Indian privacy counsel.**

---

## 1. Completed Technical Foundation (V4 Engineering Done)

- [x] Unbundled registration consent (`marketingOptIn: false` default) + versioned `consent_records` audit table.
- [x] Self-service **Privacy & Data Controls** dashboard (`/profile`) with JSON export (`GET /api/privacy/export`), consent toggle, correction/deletion/grievance tracker.
- [x] Admin **Privacy & Breaches** console (`/admin-panel`) for request triage and `data_breach_incidents` lifecycle tracking.
- [x] Registration adult (`18+`) eligibility confirmation check.
- [x] Technical reasonable security safeguards: CORS allowlist, HTTP security headers, OTP rate limits (`429`), single-active-device enforcement, IP prefix truncation (`/24`/`/48`), OSM PII redaction, HTML email escaping, PAN/OTP redaction in support text.
- [x] Verified MeitY phased compliance gap documentation & Data Inventory.

---

## 2. Roadmap Across Statutory Phases

| Milestone | Target Timing | Owner | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Stage 1: Pre-Launch Legal & Infra Readiness** | Before public launch | Owner + Legal Counsel + DevOps | Sign off Privacy Notice & T&C; appoint Grievance Officer (`privacy@fitnex...`); execute DPAs (Razorpay, cloud host, SMS DLT, SMTP); deploy TLS 1.2+, PostgreSQL disk/backup encryption, and production secrets manager |
| **Stage 2: Retention Automation Job** | Month 1–2 post-launch | Engineering | Add scheduled cron script executing Tiered Retention Matrix (expire stale sessions/logs; enforce statutory `8-year` ledger preservation on approved account anonymisations) |
| **Stage 3: Consent Manager Adapter** | Before **13 Nov 2026** (Rule 4 effective date) | Engineering + Legal | Integrate certified Indian Consent Manager interoperable APIs once MeitY/Board registration ecosystem launches |
| **Stage 4: Full Rights SLA, Vernacular Notices & Age Verification** | Before **13 May 2027** (Rules 3, 5–16, 22–23 effective date) | Product + Legal | Ship Eighth-Schedule translated notices where needed; finalize grievance `<90 day` automated SLA alerts; add verifiable DigiLocker/parental consent **only if** product expands to minors `<18` |
