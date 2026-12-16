# Fitnex (RKS GYM) — B2C & B2B Fitness Aggregator Platform

**Fitnex** is a full-stack credit-based fitness aggregator built by **RKS Global AI Consulting Pvt Ltd**. Users purchase **Bharat Credits** (`₹10 = 1 Credit`) to discover nearby gyms, yoga studios, and clubs, book time slots atomically, and check in with a 30-second rotating TOTP QR pass. Gym partners monetize empty off-peak capacity with full slot, pricing, and payout control.

---

## Repository Structure

```text
.
├── artifacts/
│   ├── api-server/              # Express 5 + Drizzle REST API (@workspace/api-server)
│   ├── fitbharat/               # React + Vite + Tailwind + Leaflet SPA (@workspace/fitbharat)
│   ├── fitnex-partners-deck/    # Interactive web slide deck for Partners
│   ├── fitnex-users-deck/       # Interactive web slide deck for Users
│   └── mockup-sandbox/          # Component preview sandbox
├── lib/
│   ├── db/                      # Drizzle ORM PostgreSQL schema & push config
│   ├── api-spec/                # OpenAPI 3.0 contract & Orval codegen config
│   ├── api-zod/                 # Generated Zod validation schemas
│   └── api-client-react/        # Generated TanStack React Query hooks
├── scripts/                     # DB seeders & CSV/XLSX facility importers
├── data/                        # 10k CSV + 10k XLSX India gym/yoga/club datasets
├── doc/
│   ├── Project document/        # Architecture, design, deployment, specs, PDFs & setup guides
│   └── Marketing document/      # Investor PPTX, Partner PPTX, User PPTX & Launch Marketing Kit
├── .env.example                 # Environment variable template
├── package.json                 # Root monorepo scripts
└── pnpm-workspace.yaml
```

---

## Core B2C & B2B Modules

- **B2C User Pass (`/`, `/wallet`, `/bookings`, `/profile`)**: Interactive Leaflet discovery map, Bharat Credit wallet (`100` welcome bonus + `+10/+10` referrals), atomic slot booking/refunds, 30s rotating TOTP QR check-in, and 1-account-per-device anti-fraud locking.
- **B2B Partner Hub & Desk (`/admin`, `/partner`, `/partner-register`)**: Self-onboarding, slot & capacity management, dynamic credit pricing, live QR check-in terminal, earnings dashboard, and payout requests.
- **Admin Control Tower (`/admin-panel`)**: Facility CRUD, user role management, device lock resets, payout approvals, login geolocation audit, and automated Financial Audit & Settlement Engine (`25%` platform commission + `18%` GST on commission).
- **Marketing & Supply Engine (`/marketing`)**: City & pincode discovery across 20,000+ seeded facilities + live OpenStreetMap Overpass sync, Lead CRM (`DISCOVERED` → `INVITED` → `REGISTERED`), branded SMTP outreach, and AI Content Studio.

---

## Quick Start

See [LOCAL_SETUP_AND_RUN_GUIDE.md](file:///C:/Projects/Github/RKS_GYM_Project/doc/Project%20document/LOCAL_SETUP_AND_RUN_GUIDE.md) for full setup instructions.

```bash
pnpm install
pnpm run db:push
pnpm run test
pnpm run typecheck
pnpm run dev:api
pnpm run dev:web
```

---

## Documentation Index

- **Technical & Engineering Docs**: [`doc/Project document/`](doc/Project%20document/)
  - [LOCAL_SETUP_AND_RUN_GUIDE.md](doc/Project%20document/LOCAL_SETUP_AND_RUN_GUIDE.md)
  - [DESIGN.md](doc/Project%20document/DESIGN.md)
  - [PROJECT_DESIGN.md](doc/Project%20document/PROJECT_DESIGN.md)
  - [DEVELOPER_GUIDE.md](doc/Project%20document/DEVELOPER_GUIDE.md)
  - [DEPLOYMENT.md](doc/Project%20document/DEPLOYMENT.md)
  - [ARCHITECTURE_OVERVIEW.md](doc/Project%20document/ARCHITECTURE_OVERVIEW.md)
- **Investor, Partner & Marketing Docs**: [`doc/Marketing document/`](doc/Marketing%20document/)
  - [Fitnex_Investor_Pitch_Deck.pptx](doc/Marketing%20document/Fitnex_Investor_Pitch_Deck.pptx)
  - [Fitnex_Partner_Presentation.pptx](doc/Marketing%20document/Fitnex_Partner_Presentation.pptx)
  - [Fitnex_User_Overview_Deck.pptx](doc/Marketing%20document/Fitnex_User_Overview_Deck.pptx)
  - [Fitnex_Start_Marketing_Playbook.md](doc/Marketing%20document/Fitnex_Start_Marketing_Playbook.md)
  - [Fitnex_Partner_Presentation_Guide.md](doc/Marketing%20document/Fitnex_Partner_Presentation_Guide.md)
  - `Sales_and_Marketing_Kit/` (17 print banners, standees, flyers, QR tent cards, sales scripts & social ad copy)
