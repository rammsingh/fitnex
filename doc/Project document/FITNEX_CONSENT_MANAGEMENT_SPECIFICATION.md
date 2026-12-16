# FitNex — Consent Management Specification

> [!IMPORTANT]
> **Legal Review Required:** Technical specification aligned with DPDP Act Sec. 6 and DPDP Rules 2025. Consent wording and notice versions must be finalized by legal counsel.

---

## 1. Core Consent Rules Implemented in Code

1. **Unbundled & Opt-In by Default:**
   - In `artifacts/api-server/src/routes/auth.ts`, new customer registrations set `marketingOptIn: false` by default unless the user explicitly toggles optional marketing consent (`Boolean(parsed.data.marketingOptIn)`).
   - The frontend `/login` registration form renders an **unchecked** marketing consent checkbox and a mandatory adult age-eligibility / privacy notice acknowledgment.
   - Users can complete registration and book gyms **without** consenting to marketing communication.

2. **Immutable Audit Trail (`consent_records` table):**
   Every consent grant or withdrawal writes an append-only row with:
   - `userId`
   - `noticeVersion` (e.g., `"v2026-dpdp-1"`)
   - `purpose` (`"core_service"`, `"marketing_communications"`, `"location_discovery"`, `"ai_personalization"`)
   - `granted` (`true` / `false`)
   - `ipPrefix` (anonymized `/24` or `/48` IP prefix)
   - `userAgent`
   - `createdAt`

3. **Zero-Friction Withdrawal & Preference Enforcement:**
   - Users toggle `marketingOptIn` and `preferredLanguage` via **Profile -> Privacy & Data Controls** (`PrivacyDashboard`) or `/api/me/preferences` and `/api/privacy/consent`.
   - Every dynamic segment query (`growthEngine.ts`) filters strictly on `users.marketingOptIn = true`. Withdrawing consent immediately removes the user from all promotional segments and campaign target audiences.

4. **Future Consent Manager Interoperability (DPDP Rule 4 — effective Nov 13, 2026):**
   - `consent_records` schema and API endpoints are structured with explicit `purpose` and `noticeVersion` metadata so future standardized Consent Manager webhook adapters can emit and revoke consents cleanly without re-architecting core user tables.
