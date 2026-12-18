# Rinto (رينتو) — Hybrid Motorcycle Rental Platform

**Region:** Al Mukalla, Hadhramaut, Yemen  
**Engineering Team:** Novixa (`Novixa-dev/rinto`)

## Implemented Architecture & Features

- **Mobile-First Bilingual Web Application (`ar-YE` RTL default + `en` LTR)** with dynamic `<html lang dir>`, Dark/Light mode (`@custom-variant dark`), and full **SEO + OpenGraph + Twitter Cards + Schema.org JSON-LD** (`AutoRental`, `WebApplication`, `FAQPage`).
- **Pure Domain Services (`src/domain/`)** verified by automated `node:test` unit tests (`npm test`):
  - `pricing.ts` — Hourly (`1,000 YER/hr` pilot benchmark) & distance (`per km`) quotes, isolated delivery fee (`1,500 YER`), refundable cash security deposit, and exact `70/30` owner/platform split.
  - `booking_state.ts` — Strict KYC verification gate (`verification_status === 'verified'`), booking lifecycle state machine, and mandatory 6-angle live-camera inspection validator (`front`, `rear`, `left`, `right`, `odometer`, `tires` — gallery uploads forbidden).
  - `ledger.ts` — Strictly isolated double-entry accounting (`owned_fleet_revenue`, `owner_payable`, `platform_commission`, `security_deposits_liability`, `delivery_budget`), Certified Workshop fault settlement (`normal_wear` vs `misuse`), and live `15%` Amber / `20%` Red misuse-to-revenue profitability guardrail.
  - `geofence.ts` — Ray-casting Al Mukalla municipal geofence evaluator (Fuwwah, Al-Sharj, Al-Dis, Old Mukalla, Khalaf, Corniche).
- **Express REST API v1 (`server.ts`)** using strict `snake_case` JSON contracts:
  - `GET /api/v1/bootstrap`, `GET /api/v1/motorcycles`, `POST /api/v1/auth/register`, `PATCH /api/v1/admin/users/:id/verify`
  - `POST /api/v1/bookings`, `POST /api/v1/bookings/:id/inspections`
  - `POST /api/v1/workshop/tickets`, `GET /api/v1/admin/finance/risk-metrics`
  - `POST /api/v1/webhooks/gps/traccar`, `POST /api/v1/owner/motorcycles`
- **4 Core Operational Modules**:
  1. **Al Mukalla Fleet Marketplace** (Turo/Airbnb-inspired cards, live filters, Verification Gate switcher & KYC registration).
  2. **Guided 6-Photo Field Inspection** (live-camera silhouettes, GPS/timestamp watermarks, Offline-First `localStorage` queue & sync, digital sign-off).
  3. **Bike Owner Partner Portal (70/30)** (live earnings accruals and motorcycle onboarding).
  4. **Operations Command Center & Certified Workshop** (live Al Mukalla SVG geofence map, KYC approval queue, isolated double-entry ledger, workshop fault grading, and immutable Audit Log).

## Scripts

```bash
npm test      # Run domain unit tests (node:test via tsx)
npm run lint  # TypeScript strict typecheck
npm run build # Production Vite build
npm run dev   # Full-stack Express + Vite server on port 3000
```
