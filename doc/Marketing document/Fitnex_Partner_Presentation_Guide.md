# Fitnex Partner Presentation & Onboarding Guide

**Deck File:** [Fitnex_Partner_Presentation.pptx](file:///C:/Projects/Github/RKS_GYM_Project/doc/Marketing%20document/Fitnex_Partner_Presentation.pptx)  
**Partner PDF Reference:** [12-fitnex-partner-deck.pdf](file:///C:/Projects/Github/RKS_GYM_Project/doc/Marketing%20document/partner-and-user-decks/12-fitnex-partner-deck.pdf)  
**Self-Registration URL:** `/partner-register`

---

## 1. Core Partner Value Proposition

Gym owners pay 100% of their fixed rent, electricity, equipment EMI, and trainer salaries every month, yet floors are typically **60–75% empty between 10:00 AM and 4:00 PM** and after 9:00 PM.

Fitnex does **not** discount or replace a gym's existing annual memberships. Instead, it allows owners to:
- Publish only selected **off-peak slots** with custom capacity and credit pricing.
- Attract nearby pay-per-visit fitness seekers via Bharat Credits (`1 Credit = ₹10`).
- Verify check-ins securely via **30-second rotating TOTP QR codes** at `/partner`.
- Track gross earnings, commission, GST, and payout requests in `/admin`.

---

## 2. Transparent Financial Settlement Math

Based on the live settlement engine (`artifacts/api-server/src/routes/audit.ts`):

| Component | Rule | Example (100 Credits = ₹1,000 Gross) |
|---|---|---|
| **Gross Booking Value** | `1 Credit = ₹10` | 100 Credits (`₹1,000`) |
| **Platform Commission** | `25%` of Gross Credits | 25 Credits (`₹250`) |
| **GST on Commission** | `18%` of Commission (`Math.floor(commission * 0.18)`) | 4 Credits (`₹40`) |
| **Partner Net Payout** | `Gross − Commission − GST` | **71 Credits (`₹710`)** |

### Partner Off-Peak Revenue Projection Example
- Available afternoon slots (`12 PM – 4 PM`): `20`
- Conservative fill rate: `10 bookings/day` @ `₹50/booking`
- **Daily Gross:** `₹500` → **Monthly Gross:** `₹15,000` → **Annual Gross:** `₹1,80,000`
- **Zero** extra rent, **zero** extra machines, **zero** extra staff.

---

## 3. Common Partner Objections & Responses

| Objection | Response |
|---|---|
| *"Will this cannibalize my ₹15,000 annual members?"* | No — you only list off-peak slots (e.g., 12–4 PM) and control capacity per slot. Peak hours stay reserved for your regular members. |
| *"How do we stop people from sharing screenshots?"* | Every check-in uses a **30-second rotating TOTP QR code** verified live on your Partner Check-in Desk (`/partner`), plus 1-account-per-device locking on user phones. |
| *"Is there an onboarding or software fee?"* | **₹0 setup fee** and free map listing for Founding Partners. Fitnex only earns a commission when a verified booking happens. |
| *"Can I pause slots or change prices?"* | Yes — 100% control from your Partner Hub (`/admin`) at any time. |
