# FitNex — Data Breach Response & Incident Management Plan

> [!IMPORTANT]
> **Legal Review Required:** Notification timelines and regulatory notice formats under DPDP Rules 2025 (Rule 7) must be verified with Indian privacy counsel and updated once Data Protection Board portals are active.

---

## 1. Incident Lifecycle Implemented in FitNex

FitNex provides database-backed breach tracking via `data_breach_incidents` (`lib/db/src/schema/dpdpAndReviews.ts`) and Admin UI controls under **Admin Panel -> Privacy & Breaches** (`admin-privacy-tab.tsx`).

**Workflow States:** `INVESTIGATING` -> `CONTAINED` -> `NOTIFIED_AUTHORITIES` -> `CLOSED`

---

## 2. Step-by-Step Response Procedure

1. **Detection & Preservation (Hour 0–2):**
   - Triggers: `auth_security_events` anomalies (`DEVICE_CONFLICT`, burst OTP failures, CORS/RBAC alerts), DB integrity mismatch (`wallet_float != ledger_sum`), file-storage unauthorized access, or third-party processor alert.
   - Preserve PostgreSQL logs, API access logs, and affected rows without overwriting forensic evidence.
2. **Assessment & Containment (Hour 2–6):**
   - Log incident via `POST /api/privacy/admin/breaches` with `title`, `severity` (`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`), `affectedUsersCount`, and `description`.
   - Execute immediate containment: revoke compromised user sessions (`POST /api/auth/logout-all` or DB session purge), trigger **AI Emergency Stop** if growth subsystem involved, rotate compromised keys/secrets, or isolate vulnerable endpoint.
3. **Notification Evaluation & Execution (DPDP Sec. 8(6) & Rule 7):**
   - **Affected Data Principals (Users):** Notify without unreasonable delay in clear, plain language stating what happened, likely impact, containment actions taken, protective steps users should take (e.g., review registered devices, beware phishing), and FitNex Grievance Officer contact.
   - **Data Protection Board of India (DPB):** File required initial intimation (facts, nature, timing, extent) without delay, followed by updated root-cause and mitigation report within the statutory Rule 7 timeline (72 hours or as prescribed/extended by DPB).
4. **Remediation & Post-Mortem:**
   - Update `data_breach_incidents` status via `PATCH /api/privacy/admin/breaches/:id` recording `boardNotifiedAt`, `usersNotifiedAt`, and `remediationSummary`.
   - Patch root cause, add automated regression security tests, and brief leadership.
