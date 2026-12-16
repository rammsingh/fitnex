# FitNex Admin Support Operations Guide

## 1. Support Analytics & Workload Monitoring
In **Control Tower (`/admin-panel`) → Support Desk**, Admins monitor:
- Total, Open, Unassigned, Urgent, Escalated, and Reopened ticket counts.
- Average First Response Time (minutes) and Average Resolution Time (minutes).
- Agent workload distribution (`assigned` and active `open` tickets per admin/marketing staff member).
- Customer Satisfaction (CSAT) average rating.

## 2. Configuring SLA Targets
- Response and resolution SLAs are **admin-configured** at the bottom of **Support Desk** (`PUT /api/support/sla-config`) per priority (`URGENT`, `HIGH`, `NORMAL`, `LOW`).
- FitNex does not invent external SLA guarantees; configure targets aligned with real staffing hours approved by the Business Owner.

## 3. Financial, Refund & Device Disputes
- Support tickets link directly to `bookingId`, `ledgerEntryId`, `payoutId`, or `facilityId` where selected by the requester.
- Verify booking cancellation bucket refunds (`paidCreditsUsed` + `bonusCreditsUsed`) and partner `ATTENDED` settlements (`25%` commission + `18%` GST on commission) in **Financial Audit** before authorizing manual adjustments.
- Review suspicious concurrent login blocks or device switch complaints under **Privacy & Breaches → Auth & Registered Device Activity Monitor**.
