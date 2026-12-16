# FitNex — Privacy Request Handling Workflow (Data Principal Rights)

> [!IMPORTANT]
> **Legal Review Required:** Verify turnaround SLAs and identity verification standards against final notified DPDP Rules 2025 operational mandates with legal counsel.

---

## 1. Supported Request Types

Available to all authenticated users via **Profile -> Privacy & Data Controls** (`PrivacyDashboard`) and persisted in `privacy_requests`:

1. **`access` (Summary & Export):** Users can inspect categories immediately via `GET /api/privacy/summary` and download their personal data JSON bundle via `GET /api/privacy/export`. Formal tracked access requests can also be logged via `POST /api/privacy/requests`.
2. **`correction` (Correction / Updating):** Users submit corrected field descriptions; Admin updates verified user records while auditing before/after history.
3. **`deletion` (Erasure / Anonymisation):** Users request account personal-data erasure. System & Admin apply **restricted retention** for statutory financial ledgers (`wallets`, `credit_ledger`, `payments`, `payouts`) while anonymising profile PII and disabling all active sessions/devices.
4. **`grievance` (Privacy Complaint):** Formal complaint submitted directly to FitNex's Grievance Officer queue (`status: SUBMITTED` -> `IN_REVIEW` -> `COMPLETED` / `REJECTED`).

---

## 2. Step-by-Step Admin Handling Procedure

| Step | Action | System Endpoint / Screen | Safeguards |
| :--- | :--- | :--- | :--- |
| 1. Submission | User logs request (`type`, `details`) from `/profile` | `POST /api/privacy/requests` | Only authenticated account owner can submit for their `userId` |
| 2. Triage | Admin views pending queue in **Admin Panel -> Privacy & Breaches** | `GET /api/privacy/admin/overview` | Role-gated (`ADMIN` only; partners/support blocked) |
| 3. Verification & Pre-Check | Admin checks for active upcoming bookings, pending partner payouts, or open safety/payment disputes | Linked DB inspection | Prevents fraudulent deletion mid-dispute |
| 4. Execution & Closure | Admin updates status (`IN_REVIEW` / `COMPLETED` / `REJECTED`) with `resolutionNotes` | `PATCH /api/privacy/admin/requests/:id` | Financial ledger rows preserved intact; resolution note timestamped (`resolvedAt`) |
| 5. Notification | User sees live request status & `resolutionNotes` in `/profile` | `GET /api/privacy/summary` | Transparent audit trail for potential Data Protection Board review |
