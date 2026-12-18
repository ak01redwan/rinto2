# Rinto (رينتو) — Hybrid Motorcycle Rental Platform

**Location:** Al Mukalla, Hadhramaut, Yemen  
**Business Model:** Hybrid Fleet (5 Platform-Owned Motorcycles + Peer-to-Peer Owner Marketplace at 70/30 Revenue Split)  
**Core Mission:** Provide flexible, affordable, and secure hourly/distance motorcycle rentals with strict risk mitigation, photo-verified inspections, and real-time GPS geofencing.

---

## Documentation Structure

Both human developers and AI coding assistants **must** read these files in order before writing code:

1. **`AI_INSTRUCTIONS.md`** — Mandatory rules, coding standards, UI benchmarking workflow, and domain invariants for AI agents and developers.
2. **`docs/PRD.md`** — Full Product Requirements Document, user roles (RBAC), booking/handover flows, inspection protocol, and business rules.
3. **`docs/DESIGN_SYSTEM_AND_UI_GUIDE.md`** — UI/UX excellence standards, mandatory competitive benchmarking (Turo, Uber, Lime, Airbnb, Mobbin), RTL Arabic-first design, and design tokens.
4. **`docs/ARCHITECTURE_AND_API.md`** — Tech stack (Flutter, Next.js, Laravel/Node.js), database schema, `snake_case` API contracts, GPS geofencing, offline-first sync, and accounting ledger isolation.
5. **`docs/PROJECT_PLAN_AND_TASKS.md`** — Phased roadmap (MVP → Hybrid → Growth), sprint breakdown, granular checklists, and Definition of Done (DoD).

---

## Tech Stack Summary

| Layer | Technology | Purpose |
|---|---|---|
| **Mobile Apps** | Flutter (Dart) | Renter App, Field Delivery Rider App, Owner Partner App |
| **Web & Admin** | Next.js (TypeScript + Tailwind CSS) | Admin Command Center, Live GPS Map, Workshop Portal, Landing Page |
| **Backend API** | Laravel (PHP) or Node.js (NestJS/Express) | Clean Architecture REST APIs (`snake_case`), Ledger Engine, Webhooks |
| **Database** | PostgreSQL + Redis | Relational data, strict ACID accounting ledger, caching & queues |
| **GPS Tracking** | Traccar / Local GPS Provider | Real-time telemetry, speed alerts, Al Mukalla Geofencing webhooks |
| **Storage** | S3-Compatible (MinIO / AWS S3 / R2) | Immutable inspection photos with EXIF/GPS/timestamp watermarks |

---

## Quick Start for Developers & AI Agents

1. **Read `AI_INSTRUCTIONS.md`** to align on architecture, naming conventions, and UI quality gates.
2. **Review `docs/DESIGN_SYSTEM_AND_UI_GUIDE.md`** and study the referenced benchmark sites before scaffolding any UI screen.
3. **Pick tasks from `docs/PROJECT_PLAN_AND_TASKS.md`** starting with **Phase 1: Sprint 1 (Foundation & Core Infrastructure)**.