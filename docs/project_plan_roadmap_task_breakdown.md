# Project Plan, Phased Roadmap & Task Breakdown — Rinto

## Phase 1: MVP Launch (Owned Fleet of 5 Bikes in Al Mukalla)
**Goal:** Launch end-to-end rental operations with strict verification, 6-photo inspection, isolated delivery budget, and GPS geofencing.

### Sprint 1: Foundation, UI Design System & Auth (Weeks 1–2)
- [ ] **UI/UX Research & Design System:** Benchmark Turo, Uber, Lime, and Airbnb; create Figma/design tokens following `docs/DESIGN_SYSTEM_AND_UI_GUIDE.md` with full Arabic RTL support.
- [ ] **Repo & CI/CD Setup:** Initialize Backend (Laravel/Node.js), Next.js Admin, and Flutter monorepo with linting and automated tests.
- [ ] **Database & Auth:** Implement `users`, `guarantors`, `audit_logs` migrations and JWT/Sanctum authentication with RBAC middleware.
- [ ] **Verification Flow:** Build Renter KYC upload screen + Guarantor submission + Admin approval queue.

### Sprint 2: Fleet Management, Booking Engine & GPS (Weeks 3–4)
- [ ] **Fleet Module:** Admin CRUD for the 5 owned motorcycles (hourly/km rates, availability calendar).
- [ ] **Booking State Machine:** Implement `pending -> confirmed -> active -> completed/under_review` with strict verification gate.
- [ ] **Pricing Engine:** Unit-tested calculator for hourly (1,000 YER/hr benchmark) and distance-based pricing + separate delivery fee.
- [ ] **GPS & Geofencing:** Integrate Traccar webhook, configure Al Mukalla geofence polygon, and build live Admin tracking map with breach alerts.

### Sprint 3: Offline-First Inspection & Rider App (Weeks 5–6)
- [ ] **Guided 6-Photo Camera (Flutter):** Build live camera capture with angle overlays, disabled gallery uploads, and automatic GPS/timestamp watermarking.
- [ ] **Offline-First Sync:** Implement local queue (SQLite/Hive) for Delivery Riders to complete handovers in weak-network areas and auto-sync later.
- [ ] **Digital Sign-off:** Capture renter signature on handover/return and generate PDF inspection receipts.
- [ ] **Delivery Dispatch:** Assign delivery/pickup tasks to the 2 field riders and track cash deposit collection.

### Sprint 4: Isolated Ledger, Risk Dashboard & Pilot Launch (Weeks 7–8)
- [ ] **Double-Entry Ledger:** Implement isolated accounts for Rental Revenue, Security Deposits (Liability), and Delivery Budget.
- [ ] **20% Misuse Cap Monitor:** Build Admin KPI widget tracking `unrecovered_misuse_cost / total_revenue` with 15% Amber and 20% Red alerts.
- [ ] **End-to-End QA & Pilot:** Conduct field testing in Al Mukalla with 5 bikes and 2 delivery riders; fix edge cases.

---

## Phase 2: Hybrid Marketplace (70/30) & Workshop Automation (Weeks 9–12)
- [ ] **Owner Onboarding Portal:** Allow local bike owners to register bikes, upload ownership docs, and set availability.
- [ ] **Automated 70/30 Split Engine:** Automatically credit 70% to `owner_payable` and 30% to `platform_commission` on trip completion.
- [ ] **Owner Statements:** Monthly payout reports and trip/inspection history in the Flutter Owner mode.
- [ ] **Certified Workshop Portal:** Dedicated Next.js portal for mechanics to classify `normal_wear` vs. `misuse`, upload repair invoices, and trigger automated deposit deductions or refunds.

---

## Phase 3: Growth & Optimization (Weeks 13+)
- [ ] **Dynamic Trust Scoring:** Automatically lower cash deposit requirements for repeat renters with high scores.
- [ ] **Subscription Bundles:** Weekly and monthly commuter packages.
- [ ] **Regional Expansion:** Multi-city geofencing and fleet scaling beyond Al Mukalla.

---

## Definition of Done (DoD) for Every Task
1. Code adheres to `AI_INSTRUCTIONS.md` and `snake_case` API contracts.
2. UI reviewed against benchmark standards (RTL verified, empty/loading/error states included).
3. Unit/integration tests pass for all business logic and ledger calculations.
4. Security and audit logging verified for all Admin/financial actions.