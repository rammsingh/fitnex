# FitNex Customer & Partner Support Centre — Technical Specification

## 1. Architecture & Database Schema
Implemented inside the existing `@workspace/db` + `@workspace/api-server` + `@workspace/fitbharat` monorepo (`lib/db/src/schema/support.ts`, migration `lib/db/migrations/0001_v4_support_and_ai_marketing.sql`).

### Tables Created (10)
1. `support_categories` — Seeded with **14 Customer** categories (`LOGIN_OTP`, `ACCOUNT_PROFILE`, `GYM_DISCOVERY`, `BOOKING`, `CANCELLATION`, `PAYMENT`, `WALLET_CREDITS`, `REFUND`, `QR_CHECKIN`, `REFERRAL`, `OFFERS`, `SAFETY_COMPLAINT`, `TECHNICAL_ISSUE`, `OTHER`) and **13 Partner** categories (`PARTNER_REGISTRATION_KYC`, `PARTNER_FACILITY_LISTING`, `PARTNER_SLOT_MANAGEMENT`, `PARTNER_BOOKING`, `PARTNER_CHECKIN`, `PARTNER_EARNINGS`, `PARTNER_COMMISSION`, `PARTNER_PAYOUT`, `PARTNER_SETTLEMENT`, `PARTNER_CUSTOMER_DISPUTE`, `PARTNER_ACCOUNT`, `PARTNER_TECHNICAL_ISSUE`, `PARTNER_OTHER`).
2. `support_tickets` — Unique ticket number (`FNX-YYYYMMDD-XXXXXX`), requester & department routing, optimistic concurrency `version`, linked booking/facility/ledger/payout/payment references, AI triage metadata.
3. `support_messages` — Customer/Partner and Support Agent conversation history.
4. `support_internal_notes` — Physically separated staff-only private notes (never queried or exposed on non-admin API responses).
5. `support_attachments` — Validated file uploads (`PNG`, `JPEG`, `WEBP`, `PDF` <= 5 MB verified by magic bytes; stored by UUID `storageKey` inside gitignored `storage/support-attachments/`).
6. `support_assignments` — Agent and department assignment trail.
7. `support_status_history` — Full workflow transitions (`OPEN` → `ASSIGNED` → `IN_PROGRESS` → `WAITING_ON_REQUESTER` → `ESCALATED` → `RESOLVED` → `CLOSED` + controlled reopen).
8. `support_satisfaction` — Post-resolution 1–5★ CSAT feedback.
9. `support_audit_logs` — Immutable event tracking (`TICKET_CREATED`, `AGENT_REPLIED`, `INTERNAL_NOTE_ADDED`, `ATTACHMENT_UPLOADED`, `TICKET_ASSIGNED`, `TICKET_ESCALATED`, `TICKET_REOPENED`, `STATUS_CHANGED`, `SATISFACTION_RATED`).
10. `support_sla_configs` — Admin-configurable response & resolution targets per priority (no hardcoded SLA guarantees).

## 2. REST API Endpoints (`artifacts/api-server/src/routes/support.ts`)
- `GET /api/support/categories` — Audience-filtered categories.
- `GET /api/support/context-links` — Current user's recent bookings, ledger transactions, owned facilities, and payouts for 1-click ticket linking.
- `POST /api/support/tickets` — Validated creation with secret/PAN redaction (`sanitizeSupportText`), ownership check on linked records, AI triage tagging, and notifications.
- `GET /api/support/tickets` — Paginated, searchable (`ticketNumber`, name, phone, payment ref), role-scoped ticket queue.
- `GET /api/support/tickets/:id` — Ticket thread detail (strips `internalNotes` and `auditLogs` for non-admin requesters).
- `POST /api/support/tickets/:id/messages` — Conversation replies + `firstRespondedAt` tracking + notifications.
- `POST /api/support/tickets/:id/notes` — Admin-only internal notes.
- `POST /api/support/tickets/:id/attachments` & `GET /api/support/attachments/:attachmentId` — Magic-byte validated upload & authorized download.
- `PATCH /api/support/tickets/:id/assign` — Admin assignment & department routing.
- `PATCH /api/support/tickets/:id/status` — Optimistic `version` lock (`409` on conflict), escalation, resolution, customer close confirmation & controlled reopen.
- `POST /api/support/tickets/:id/satisfaction` — CSAT rating (1–5★) on resolved/closed tickets.
- `POST /api/support/tickets/:id/ai-assist` — Admin-only AI triage, duplicate detection, KB matching & editable reply draft (`SupportIntelligenceAgent`).
- `GET /api/support/analytics` & `PUT /api/support/sla-config` — Support analytics & configurable SLA targets.
