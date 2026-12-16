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
│   ├── db/                      # Drizzle ORM PostgreSQL schema, push config & V4 migrations (0001–0003)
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

- **B2C User Pass (`/`, `/wallet`, `/bookings`, `/profile`, `/support`)**: Interactive Leaflet discovery map, Bharat Credit wallet (`100` welcome bonus + `+10/+10` referrals), atomic slot booking/refunds, 30s rotating TOTP QR check-in, verified session reviews, DPDP Privacy & Data Controls, and cryptographic single-active-device enforcement.
- **B2B Partner Hub & Desk (`/admin`, `/partner`, `/partner-register`, `/support`)**: Self-onboarding, slot & capacity management, dynamic credit pricing, live QR check-in terminal, earnings & GST commission settlement dashboard, payout requests, and dedicated partner support portal.
- **Admin Control Tower & Support Desk (`/admin-panel`)**: Facility CRUD, user role management, security events & active-device audit, DPDP privacy requests & breach workflow, payout approvals, Central Support Desk, and Financial Audit & Settlement Engine (`25%` platform commission + `18%` GST on commission).
- **Marketing & AI Growth Command Centre (`/marketing`, `/growth`)**: City & pincode discovery across 20,000+ seeded facilities + live OpenStreetMap Overpass sync, Lead CRM (`DISCOVERED` → `INVITED` → `REGISTERED`), branded SMTP outreach, consent-enforced customer segmentation, multi-language AI Content Studio, human approval gate, and budget/Emergency Stop controls.

---

## Quick Start

See [LOCAL_SETUP_AND_RUN_GUIDE.md](doc/Project%20document/LOCAL_SETUP_AND_RUN_GUIDE.md) for full setup instructions.

```bash
pnpm install
pnpm run db:push
pnpm run test
pnpm run typecheck
pnpm --filter @workspace/api-server run build
pnpm --filter @workspace/fitbharat run build
pnpm run dev:api
pnpm run dev:web
```

---

## Documentation Index

- **Technical & Engineering Docs**: [`doc/Project document/`](doc/Project%20document/)
  - [LOCAL_SETUP_AND_RUN_GUIDE.md](doc/Project%20document/LOCAL_SETUP_AND_RUN_GUIDE.md)
  - [FITNEX_V4_RELEASE_CHECKLIST.md](doc/Project%20document/FITNEX_V4_RELEASE_CHECKLIST.md)
  - [FITNEX_PRODUCTION_DEPLOYMENT_RUNBOOK.md](doc/Project%20document/FITNEX_PRODUCTION_DEPLOYMENT_RUNBOOK.md)
  - [FITNEX_FINAL_SECURITY_AUDIT.md](doc/Project%20document/FITNEX_FINAL_SECURITY_AUDIT.md)
  - [FITNEX_COMPLETE_FUNCTIONALITY_AUDIT.md](doc/Project%20document/FITNEX_COMPLETE_FUNCTIONALITY_AUDIT.md)
  - [DESIGN.md](doc/Project%20document/DESIGN.md)
  - [PROJECT_DESIGN.md](doc/Project%20document/PROJECT_DESIGN.md)
  - [DEVELOPER_GUIDE.md](doc/Project%20document/DEVELOPER_GUIDE.md)
  - [DEPLOYMENT.md](doc/Project%20document/DEPLOYMENT.md) *(legacy Phase 1 Replit guide; see `FITNEX_PRODUCTION_DEPLOYMENT_RUNBOOK.md` for V4 production)*
  - [ARCHITECTURE_OVERVIEW.md](doc/Project%20document/ARCHITECTURE_OVERVIEW.md)
- **Investor, Partner & Marketing Docs**: [`doc/Marketing document/`](doc/Marketing%20document/)
  - [Fitnex_Investor_Pitch_Deck.pptx](doc/Marketing%20document/Fitnex_Investor_Pitch_Deck.pptx)
  - [Fitnex_Partner_Presentation.pptx](doc/Marketing%20document/Fitnex_Partner_Presentation.pptx)
  - [Fitnex_User_Overview_Deck.pptx](doc/Marketing%20document/Fitnex_User_Overview_Deck.pptx)
  - [Fitnex_Start_Marketing_Playbook.md](doc/Marketing%20document/Fitnex_Start_Marketing_Playbook.md)
  - [Fitnex_Partner_Presentation_Guide.md](doc/Marketing%20document/Fitnex_Partner_Presentation_Guide.md)
  - `Sales_and_Marketing_Kit/` (17 print banners, standees, flyers, QR tent cards, sales scripts & social ad copy)
