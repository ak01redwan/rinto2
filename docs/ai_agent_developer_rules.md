# AI Coding Agent & Developer Instructions (Rinto Project)

This file serves as the single source of truth for AI coding assistants (Cursor, Copilot, Windsurf, Claude, Gemini) and human engineers working on **Rinto**.

---

## 1. Mandatory UI/UX Excellence & Benchmarking Directive

**CRITICAL RULE:** Never generate generic, boilerplate, or uninspired UI. Every screen in Flutter and Next.js must look and feel like a top-tier global consumer product.

Before designing or coding any UI feature, you **MUST**:
1. **Research & Benchmark Online Professional Sites:** Actively reference and learn from industry-leading platforms:
   - **Vehicle Rental & Inspection Flows:** *Turo*, *Getaround*, *Sixt* (study their vehicle cards, booking breakdown, and step-by-step photo inspection UX).
   - **Map-First Mobility & Live Tracking:** *Uber*, *Lime*, *Bird*, *Careem* (study their bottom sheets, map pins, status pills, and active trip HUDs).
   - **Trust, Verification & Marketplace Listings:** *Airbnb* (study their identity verification flows, host dashboards, and clean typography).
   - **UI Pattern Libraries & Inspiration:** *Mobbin.com*, *Dribbble*, *Awwwards*, *Linear.app*, *Stripe Dashboard* (for the Next.js Admin Command Center).
2. **Follow `docs/DESIGN_SYSTEM_AND_UI_GUIDE.md`:** Strictly use the defined spacing, typography, color tokens, micro-interactions, and empty/loading/error states.
3. **Arabic-First RTL Excellence:** Al Mukalla is an Arabic-speaking market. Every layout must natively support **RTL (Right-to-Left)** using logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*` in Tailwind; `EdgeInsetsDirectional` in Flutter). Never hardcode `left`/`right` margins.

---

## 2. Non-Negotiable Domain Invariants

Never violate these business rules in code or database design:
- **Strict Verification Gate:** A renter **cannot** create a booking unless `user.verification_status === 'verified'` (via a registered known guarantor OR direct Admin approval).
- **Mandatory 6-Photo Inspection:** Handover (`confirmed -> active`) and Return (`active -> completed/under_review`) **cannot** proceed without all 6 required camera-captured photos (no gallery uploads allowed), odometer reading, fuel level, and immutable GPS/timestamp metadata.
- **Offline-First Field Operations:** The Delivery Rider app must cache inspection photos and handover payloads locally (SQLite/Hive) and sync reliably when connectivity returns.
- **Strict Ledger Isolation:** Never mix funds. Maintain separate ledger accounts for:
  1. Owned Fleet Rental Revenue
  2. Partner Owner Revenue Split (**70% Owner / 30% Platform**)
  3. Cash Security Deposits (held as refundable liabilities, never counted as revenue)
  4. Delivery Logistics Budget (completely isolated from rental revenue)
- **20% Misuse Risk Cap:** Continuously calculate `(unrecovered_misuse_repair_costs / total_rental_revenue)`. Trigger an Amber Admin Warning at **15%** and a Red Critical Alert at **20%**.

---

## 3. Coding Standards & Conventions

- **API Payload Naming:** Strictly `snake_case` for all JSON request/response keys, database columns, and query parameters.
- **Architecture:** Clean Architecture / Modular Monolith. Keep controllers thin; place business logic in dedicated Domain Services (`BookingService`, `InspectionService`, `LedgerService`, `GeofenceService`).
- **Auditability:** Every Admin approval, deposit deduction, invoice edit, or geofence modification must write an immutable record to `audit_logs`.
- **Testing:** Write unit tests for pricing calculations (hourly vs. distance), 70/30 revenue splits, and state machine transitions.