# Fitnex — The Future of Fitness

## Overview

Fitnex is a full-stack fitness aggregator MVP designed to connect users with nearby gyms and yoga studios. Users can purchase "Bharat Credits" to book slots, manage their wallet, and check in using a rotating TOTP QR code. Partner gyms can list facilities, manage bookings, track earnings, and request payouts. The platform includes features such as a referral program, device fingerprinting for security, a comprehensive notification system, and an AI Content Studio for marketing. The project aims to capture a significant share of the fitness market by streamlining access to fitness services and empowering gym partners with effective management tools.

## User Preferences

I prefer iterative development with clear communication on major architectural changes.

## System Architecture

The project is built as a monorepo using `pnpm workspaces`. The backend API is developed with `Express 5`, `Zod` for validation, and `Orval` for codegen from OpenAPI. `PostgreSQL` with `Drizzle ORM` (schema-push workflow) serves as the database. The frontend is a `React` application utilizing `Vite`, `Tailwind CSS`, `shadcn/ui` for components, and `Leaflet` with `react-leaflet` for map functionalities. Authentication uses a mock OTP system with cookie-based sessions.

**Key Features and Design Decisions:**

- **User & Partner Roles**: Differentiated access for `USER`, `PARTNER`, `ADMIN`, and `MARKETING` roles with specific dashboards and functionalities.
- **Credit System**: "Bharat Credits" (₹10 = 1 credit) for all transactions, with bonuses for welcome and referrals.
- **Atomic Booking**: Ensures slot reservation and credit deduction are treated as a single, indivisible operation using row-level locking.
- **Device Lock**: Prevents unauthorized access by linking user accounts to specific devices via `deviceId`.
- **Geolocation**: Tracks user login locations for security and regional service optimization.
- **AI Content Studio**: Integrates AI (`gpt-4o-mini`) for generating marketing content and gym descriptions, streamed via Server-Sent Events (SSE).
- **Notification System**: Supports 7 types of in-app notifications and broadcast messages for users and partners.
- **Financial Audit**: Comprehensive audit system with commission logic (25% platform fee + 18% GST on commission), double-entry ledger, and partner settlement breakdowns.
- **OSM Facility Discovery**: Integrates OpenStreetMap (OSM) data for gym and yoga studio discovery, supporting search by coordinates, pincode, and city.
- **Frontend UI/UX**: Utilizes `shadcn/ui` for a consistent design language, `Leaflet` for interactive maps, and distinct dashboards for each user role (e.g., Partner Hub, Control Tower, Marketing Hub).

## External Dependencies

- **PostgreSQL**: Primary database for all application data.
- **Replit AI (OpenAI `gpt-4o-mini`)**: Used for the AI Content Studio feature to generate marketing copy and gym descriptions.
- **Overpass API**: Utilized for live synchronization and refreshing of OSM location data.
- **Nominatim Geocoding**: Used for pincode to coordinate conversion in the Marketing Hub.
- **Google Maps**: Integrated for displaying last login locations from the Admin Panel.