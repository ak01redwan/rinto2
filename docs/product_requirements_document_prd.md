# Product Requirements Document (PRD) — Rinto

## 1. Executive Summary
**Rinto** (alternative brand: *MotoHadhramaut*) is a hybrid motorcycle rental platform launching in **Al Mukalla, Hadhramaut, Yemen**. It combines a small platform-owned fleet (up to **5 motorcycles**) with a peer-to-peer marketplace for local motorcycle owners (**70% owner / 30% platform** revenue share).

### Key Business Parameters
- **Pricing Model:** Flexible **Hourly** or **Distance-based (per km)** pricing. Pilot benchmark rate: **1,000 YER / hour** to validate mass-market accessibility.
- **Delivery Logistics:** Dedicated field delivery service staffed by **2 delivery riders**, operated under a **strictly separated budget and financial ledger** from core rental revenue.
- **Profitability Guardrail:** Unrecovered repair costs caused by renter misuse must **never exceed 20% of total rental revenue** (automated alert at 15%).

---

## 2. User Roles & Permissions (RBAC)

| Role | Primary Responsibilities | Interface |
|---|---|---|
| **Super Admin** | Manage owned fleet, approve/reject renters & guarantors, configure Al Mukalla GPS geofences, review workshop fault reports, manage 70/30 payouts, release/deduct cash deposits. | Next.js Admin Dashboard |
| **Renter** | Register & upload ID/license, submit guarantor or request Admin approval, browse bikes, choose pricing (hourly/distance) & pickup/delivery, sign digital inspection reports, view invoices. | Flutter Mobile App / Web |
| **Bike Owner** | Register bike & ownership docs, manage availability calendar, track trips & 70% earnings, view inspection & maintenance logs. | Flutter Owner Mode / Web |
| **Delivery Rider (x2)** | Receive delivery/pickup dispatches, execute 6-photo inspection protocol, record odometer & fuel, collect cash security deposit & delivery fee. | Flutter Rider App (Offline-First) |
| **Certified Workshop** | Receive fault tickets from Admin, submit technical diagnosis classifying **Normal Wear** vs. **Misuse**, attach official repair invoice. | Next.js Workshop Portal |

---

## 3. End-to-End Booking & Handover Flow

1. **Registration & Eligibility Gate:**
   - Renter uploads National ID and Driver's License.
   - Renter selects verification path: **(A) Known Guarantor** (registered in system) OR **(B) Direct Admin Evaluation**.
   - Booking button remains locked until `verification_status = verified`.
2. **Discovery & Configuration:**
   - Browse available bikes in Al Mukalla.
   - Select pricing mode (`hourly` or `distance`).
   - Select fulfillment: `station_pickup` or `field_delivery` (displays separate delivery fee + required cash security deposit).
3. **Confirmation & Dispatch:**
   - Bike availability locks (`status = confirmed`).
   - If `field_delivery`, task is dispatched to one of the 2 Delivery Riders with customer GPS pin.
4. **Pre-Handover Inspection & Deposit Collection:**
   - Rider/Staff captures **6 mandatory live camera photos**, records `odometer_start` and `fuel_level_start`, and collects the **cash security deposit**.
   - Renter digitally signs handover receipt → Booking transitions to `active`; timer/distance tracking starts.
5. **Active Trip & GPS Geofencing:**
   - Real-time GPS tracking monitors the bike.
   - Approaching or crossing Al Mukalla's geofence boundary triggers an instant push/SMS alert to the renter and a critical alarm on the Admin map.
6. **Return, Post-Inspection & Settlement:**
   - Upon return, Rider/Staff captures matching **6 mandatory post-trip photos** and records `odometer_end` and `fuel_level_end`.
   - **No Damage:** Final invoice generated; cash deposit refunded immediately; 70/30 split credited if partner bike.
   - **Damage Detected:** Deposit held (`under_review`); bike routed to Certified Workshop.

---

## 4. Inspection & Fault Grading Protocol

### Mandatory 6-Angle Live Photo Capture
App blocks submission unless all 6 angles are captured via live camera (gallery disabled):
1. Front view
2. Rear view
3. Left side
4. Right side
5. Instrument cluster (odometer + fuel gauge clearly visible)
6. Tires & undercarriage

*Every photo is automatically stamped with immutable `timestamp`, `lat/lng`, and `booking_id`.*

### Workshop Fault Classification Matrix
| Classification | Examples | Financial Liability | System Action |
|---|---|---|---|
| **Normal Wear** | Gradual tire wear, routine oil/filter change, natural battery degradation, internal mechanical failure not caused by impact. | **Platform** (owned fleet) or **Owner/Shared** per contract. Renter pays 0. | Refund full cash deposit; log under maintenance expense. |
| **Misuse / Negligence** | Body scratches/cracks, collision damage, burnt clutch/brakes from aggressive riding, lost key/helmet, geofence breach damage. | **Renter (100%)**; escalate to **Guarantor** if cost exceeds deposit. | Deduct from deposit; issue balance invoice if needed; update renter risk score. |