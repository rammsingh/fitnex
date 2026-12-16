# FitNex — DPDP Personal Data Inventory

> [!IMPORTANT]
> **Legal Disclaimer:** This document is a technical and operational draft prepared for FitNex and **must be reviewed and approved by a qualified Indian privacy/legal professional**. It does not constitute legal advice or legal compliance certification.

**Framework Basis:** Digital Personal Data Protection Act, 2023 (DPDP Act) & Digital Personal Data Protection Rules, 2025 (G.S.R. 846(E), notified 13 November 2025).

---

## 1. Purpose & Data Minimization Principle

FitNex collects and processes personal data strictly to operate a digital fitness aggregation marketplace connecting customers (Data Principals) with partner gyms, studios, and fitness facilities across India. Collection follows purpose limitation and data minimization.

---

## 2. Personal Data Inventory by Module

| Data Category | Exact Fields / Tables (`PostgreSQL`) | Source | Collection Purpose & Dependent Features | Legal / Operational Ground (for Counsel Review) | Visibility & Sharing |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Account & Identity** | `users`: `id`, `name`, `phone`, `email`, `role`, `referralCode`, `referredById`, `createdAt` | Direct registration / OTP / OAuth | Account creation, customer/partner/admin RBAC, booking identification, referrals | Necessary for requested marketplace service; verifiable consent | Own user + authorized admins; partners see minimal attendee name only on active facility bookings |
| **Federated Identity** | `user_auth_identities`: `userId`, `provider`, `providerSubject`, `emailVerified` | Google OIDC / Apple JWKS | Cross-provider single account linking without duplicate accounts | Requested login action & security verification | Internal auth subsystem + admin audit overview |
| **Device & Session** | `sessions` (`deviceRecordId`, `rotatedAt`), `registered_devices` (`deviceIdentifierHash`, `deviceType`, `osName`, `browserName`, `ipPrefix` truncated `/24` or `/48`, `lastLoginAt`, `status`) | Browser / App auth session | Single-active-device enforcement, device-change OTP verification, session hijacking prevention | Security safeguard under DPDP Act Sec. 8(5) & Rules 2025 | User (`SecurityDevicesCard`) + Admin Security Events (`masked` full PII; `/24` `/48` IP prefix only) |
| **Customer Profile & Age** | `users.preferredLanguage`, age eligibility declaration (`18+` or guardian-verified status via privacy/login controls) | Profile / Login | Language preference (`en`/`hi`/`hinglish`), adult eligibility gate | Consent & children's data restriction compliance | User + Admin |
| **Marketing Consent** | `users.marketingOptIn` (unchecked `false` by default on signup), `consent_records` (`noticeVersion`, `purpose`, `granted`, `ipPrefix`, `userAgent`, `createdAt`) | Consent toggles / `/login` / `/profile` | Optional WhatsApp/email/AI marketing targeting; auditable consent proof & withdrawal | Explicit free, specific, informed consent (DPDP Sec. 6); zero bundled consent | User (`PrivacyDashboard`) + Admin Consent Audit; enforced strictly in Growth Engine segment queries |
| **Location & Discovery** | Live geolocation coordinates (browser prompt, transient query), user search city/area, `osm_locations` (public business listings: `20,252` records) | Browser GPS / Search bar | Nearby gym & slot discovery | Explicit OS/browser geolocation consent; transient search | Not persisted as continuous tracking history |
| **Wallet & Financial Ledger** | `wallets` (`mainBalance`, `bonusBalance`), `credit_ledger`, `payments` (Razorpay order/payment IDs), `payouts` | Top-up, booking, refund, partner settlement | Bharat Credits accounting, 25% commission + 18% GST on commission settlement, audit reconciliation | Statutory / tax / financial accounting & contractual fulfillment | User (own ledger), Partner (own facility settlements), Admin (audit) — **retained during account deletion** |
| **Bookings & Attendance** | `bookings` (`userId`, `facilityId`, `slotId`, `status`, `totpSecret`), QR verification timestamps | Customer checkout & Partner check-in | Slot reservation, capacity control, rotating TOTP QR check-in, verified review gate (`ATTENDED` only) | Service delivery & dispute resolution | Customer (own bookings), Partner (facility attendee bookings only), Admin |
| **Facility Reviews** | `facility_reviews` (`userId`, `facilityId`, `bookingId`, `rating`, `comment`, `moderationStatus`) | Post-`ATTENDED` booking submission | Verified marketplace trust ratings (no AI-generated reviews) | Express user submission | Public facility card (first name/masked label) + Admin moderation |
| **Support & Attachments** | `support_tickets`, `support_messages`, `support_attachments` (PNG/JPEG/WEBP/PDF <= 5MB, stored under gitignored `storage/`), `support_internal_notes` | Customer/Partner portal & Admin desk | Dispute resolution, refund investigation, safety complaints; automated PAN/token/OTP redaction (`sanitizeSupportText`) | Service support & grievance redressal | Requester (excludes internal notes), Assigned staff/Admin only |
| **Partner KYC & Leads** | `facilities`, `partners`, `marketing_leads`, `partner_acquisition_leads` | Partner onboarding & B2B prospecting | Gym onboarding, facility approval, payout bank settlement, sales outreach | Business onboarding & B2B legals | Partner (own), Admin |
| **Privacy & Breach Logs** | `privacy_requests`, `data_breach_incidents`, `auth_security_events` | Privacy Dashboard / Admin Security | Tracking access/correction/deletion/grievance SLA & Board/user breach notification workflow | Legal/regulatory compliance & security accountability | Data Principal (own requests), Admin/DPO |
| **AI Usage & Marketing Logs** | `ai_usage_logs`, `ai_marketing_campaigns`, `marketing_segments`, `campaign_events` | AI Command Centre | Budget cap accounting (`₹`), anonymized aggregate trend analytics, UTM attribution | Legitimate governance & explicit marketing opt-in for outreach | Admin only (no raw PII sent to external LLMs unless specifically required and permitted) |

---

## 3. Sensitive & Excluded Attributes Check

- FitNex **does not** collect Aadhaar numbers, biometric templates, health/medical diagnoses, religion, caste, or raw payment card numbers (Razorpay handles payment instruments externally).
- Support text sanitization (`sanitizeSupportText`) proactively masks accidental PAN numbers, card numbers, OTPs, and bearer tokens before ticket storage.
- IP addresses in device/consent security tables are truncated to `/24` (IPv4) or `/48` (IPv6) prefixes to minimize persistent network tracking while preserving abuse-detection utility.
