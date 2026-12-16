# FitNex — Gym Partner Acquisition Strategy (25 -> 50 -> 100 Partners)

> [!NOTE]
> Funnel targets and conversion assumptions require validation during live field outreach and Owner commercial sign-off (e.g., commission/pilot terms).

---

## 1. Core Partner Value Proposition

Most independent gyms and yoga/Zumba studios face **40%–65% empty floor capacity during non-peak windows (11 AM – 4 PM)**. Rent, trainer retainers, and AC/electricity are fixed costs. FitNex fills unused off-peak slots with zero upfront listing cost, automated QR attendance verification, transparent `25%` commission (+ `18%` GST on commission), and auditable bank settlement.

---

## 2. FitNex B2B Funnel (Implemented in `/growth` -> Partner Acquisition)

`Prospect (OSM Lead DB: 20,252 Indian venues)` -> `Contacted (AI Personalized WhatsApp/Email Pitch)` -> `Interested` -> `Live App Demo` -> `Registered (/partner-register)` -> `Facility Listed & Admin Approved` -> `First Customer Booking` -> `Active Repeat Partner`

---

## 3. Staged Onboarding Roadmap

### Stage 1: First 25 Anchor Gyms (Cluster Density Strategy)
- **Rule:** Never spread 25 gyms across 25 distant cities. Concentrate all 25 gyms within **3–4 micro-clusters** so customers reliably find `3+` walkable/nearby options.
- **Execution:** Use `partner_acquisition_leads` seeded from FitNex OSM listings (`osm_locations`), run personalized pitches (`/api/growth/leads/:id/pitch`), deliver 10-minute tablet demos showing the Partner QR Scanner + Earnings ledger, and offer **White-Glove Onboarding** (FitNex ops creates initial slots/pricing for owner sign-off).

### Stage 2: 25 -> 50 Partners (Proof + Referral Loop)
- Showcase anonymized pilot payout stories ("Gym X earned extra off-peak revenue with zero marketing spend").
- Launch **Gym-Owner Referral Incentive** (e.g., fee credit or priority home-page spotlight when an active partner introduces another studio owner in a neighbouring category like Yoga/Pilates/CrossFit).

### Stage 3: 50 -> 100 Partners (Category Diversity & Multi-Zone Expansion)
- Expand beyond standard weight-training gyms into higher-margin boutique slots (Yoga, Boxing, Badminton/Turf warmups, Zumba, Recovery/Ice-Bath).
- Maintain strict SLA: review new partner KYC/facility submissions within 24–48 business hours so momentum never stalls.
