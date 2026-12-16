# FitNex — Privacy Notice Draft (Customer & Partner)

> [!IMPORTANT]
> **Legal Review Required:** This Privacy Notice is a **structured engineering/product draft** aligned with the Digital Personal Data Protection Act, 2023 and DPDP Rules, 2025. **It must be reviewed, localized (including applicable Indian Eighth Schedule language versions if required), and formally approved by FitNex's Indian legal counsel before public launch.**

**Effective Version:** `v2026-v4-draft`  
**Data Fiduciary:** FitNex *(Legal entity name, CIN/LLPIN, and registered office address to be inserted by Owner)*  
**Grievance Officer / Privacy Contact:** *(Official name, `privacy@...` email, and address to be inserted by Owner)*

---

## 1. What Personal Data We Collect & Why (Itemised Description)

FitNex processes only the personal data necessary to provide our fitness marketplace services:

1. **Account & Authentication Data** (`Name`, `Mobile Number`, optional `Email`, `OAuth subject ID` if you choose Google or Apple Sign-In): To create and verify your account, prevent duplicate accounts, and link your login methods.
2. **Device & Security Metadata** (`Cryptographic device identifier`, `Device type`, `Operating system`, `Browser family`, truncated `IP prefix` `/24` or `/48`): To enforce our one-active-device security rule, alert you of new device logins, and protect your wallet from unauthorized access.
3. **Booking, QR Check-In & Referral Data** (`Selected facility`, `Slot timing`, `Attendance confirmation`, `Referral code`): To confirm gym reservations, validate check-in via rotating QR codes, and credit verified referral rewards.
4. **Wallet & Transaction Records** (`Bharat Credits balance`, `Ledger entries`, `Razorpay payment references`, `Refund records`, and Partner `Settlement/GST payout records`): To process wallet top-ups, bookings, refunds, and statutory financial/tax compliance.
5. **Customer & Partner Support Data** (`Ticket descriptions`, uploaded `screenshots/receipts`, `satisfaction ratings`): To resolve booking, payment, technical, and safety issues. Sensitive numbers accidentally typed into messages are masked automatically where detectable.
6. **Optional Location Access** (`Device GPS` or searched city/locality): Used strictly when you search for nearby fitness facilities. You can disable location permission anytime in your browser/device settings and search by city name instead.
7. **Optional Marketing & Promotional Preferences** (`Opt-in flag`, `Preferred language`): Used **only if you explicitly opt in** to receive tailored gym offers, win-back reminders, or referral campaigns via WhatsApp, email, or in-app notifications.

---

## 2. Age Eligibility & Children's Data

FitNex marketplace accounts are intended for **adults aged 18 years and above**. Individuals under 18 years of age are not permitted to register without verifiable parental/legal guardian consent under applicable Indian law. FitNex does not knowingly engage in behavioural monitoring or targeted advertising directed at children.

---

## 3. Who We Share Data With

FitNex does not sell your personal data. Data is shared strictly on a need-to-know basis with:
- **Gym & Studio Partners:** Only booking attendance details (`Customer name`, `booking ID`, `slot time`) needed to admit you at check-in. Partners cannot see your full wallet ledger or other customers' data.
- **Payment Processors (`Razorpay`):** To process wallet top-ups and verified payouts.
- **Communication & Cloud Infrastructure Providers:** Hosting, PostgreSQL storage, and configured transactional SMS/Email/WhatsApp gateways.
- **AI Assistance Services (where enabled):** Prompts avoid unnecessary raw personal identifiers (phone numbers, credentials, full addresses) and use aggregated metrics or masked context.
- **Regulatory or Law Enforcement Authorities:** Only when required under applicable Indian law.

---

## 4. Data Retention

- Active account profile data is retained while your account remains active.
- Financial, wallet ledger, tax, GST, and settlement records are retained for legally mandated accounting and audit periods even if you request account deletion (your personal profile is anonymized/restricted while statutory financial audit trails remain intact).
- Support records, security logs, and consent logs follow defined operational retention schedules.

---

## 5. Your Rights Under Indian Law (Privacy & Data Controls)

You can exercise your rights anytime from **Profile -> Privacy & Data Controls** (`/profile`) or by contacting our Grievance Officer:
- **Access Summary & Export:** View what categories of data we hold and download a portable JSON copy of your account summary.
- **Correction & Updating:** Request correction or completion of inaccurate personal data.
- **Withdraw Consent:** Turn off optional marketing communications or notifications at any time without affecting core booking functionality.
- **Erasure / Account Deletion:** Request deletion or anonymisation of personal identifiers (subject to statutory financial retention obligations).
- **Grievance Redressal:** Submit a tracked privacy grievance; if unresolved within statutory timelines, you may escalate to the **Data Protection Board of India** as applicable once operationalized under the Rules.
