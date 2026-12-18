# Technical Architecture, Database Schema & API Specification — Rinto

## 1. System Architecture Overview

Rinto uses a **Modular Monolith (Clean Architecture)** backend serving Flutter mobile apps and a Next.js web/admin frontend.

```text
[Flutter Apps: Renter / Rider / Owner] ──┐
                                         ├──▶ [REST API (Laravel / NestJS)] ──▶ [PostgreSQL (ACID Ledger)]
[Next.js: Admin / Workshop / Web]     ──┘               │   ▲                 ──▶ [Redis (Queues / Cache)]
                                                        │   │                 ──▶ [S3 Storage (Photos)]
                                                        ▼   │
                                               [Traccar GPS Server] ◀── [Physical GPS Trackers on Bikes]
```

---

## 2. Core Database Schema (ERD Summary)

All tables and columns strictly use `snake_case`.

### Identity & Verification
- `users` (`id`, `full_name`, `phone`, `role`, `verification_status`, `national_id_url`, `license_url`, `risk_score`, `created_at`)
- `guarantors` (`id`, `renter_id`, `full_name`, `phone`, `national_id_number`, `relationship`, `approved_by_admin_id`, `status`)

### Fleet & Telemetry
- `motorcycles` (`id`, `owner_id` [nullable = platform owned], `plate_number`, `brand`, `model`, `year`, `hourly_rate`, `km_rate`, `gps_device_id`, `status` [`available`, `booked`, `in_trip`, `maintenance`, `suspended`])
- `geofence_zones` (`id`, `name`, `polygon_geojson`, `is_active`)
- `gps_alerts` (`id`, `motorcycle_id`, `booking_id`, `alert_type` [`geofence_exit`, `overspeed`, `tamper`], `lat`, `lng`, `resolved_at`)

### Bookings & Logistics
- `bookings` (`id`, `renter_id`, `motorcycle_id`, `pricing_mode` [`hourly`, `distance`], `fulfillment_type` [`station_pickup`, `field_delivery`], `delivery_rider_id`, `deposit_amount`, `deposit_status` [`pending`, `held`, `refunded`, `deducted`], `status`, `started_at`, `ended_at`, `total_rental_amount`, `delivery_fee_amount`)

### Inspection & Workshop
- `inspections` (`id`, `booking_id`, `stage` [`pre_handover`, `post_return`], `inspector_id`, `odometer_reading`, `fuel_level_percent`, `renter_signature_url`, `checklist_json`, `synced_at`)
- `inspection_photos` (`id`, `inspection_id`, `angle` [`front`, `rear`, `left`, `right`, `odometer`, `tires`], `photo_url`, `captured_at`, `lat`, `lng`)
- `workshop_tickets` (`id`, `booking_id`, `motorcycle_id`, `classification` [`normal_wear`, `misuse`], `repair_cost`, `invoice_url`, `notes`, `approved_by_admin_id`)

### Isolated Financial Ledger & Audit
- `ledger_accounts` (`id`, `account_type` [`owned_fleet_revenue`, `owner_payable`, `platform_commission`, `security_deposits_liability`, `delivery_budget`], `owner_id`, `balance`)
- `ledger_entries` (`id`, `debit_account_id`, `credit_account_id`, `amount`, `reference_type`, `reference_id`, `description`, `created_at`)
- `audit_logs` (`id`, `actor_id`, `action`, `entity_type`, `entity_id`, `old_values_json`, `new_values_json`, `ip_address`, `created_at`)

---

## 3. Key REST API Contracts (`snake_case`)

### Authentication & Verification
- `POST /api/v1/auth/register` — Register user & upload KYC docs.
- `POST /api/v1/verification/guarantor` — Submit guarantor details.
- `PATCH /api/v1/admin/users/{id}/verify` — Admin approves/rejects renter (writes `audit_logs`).

### Bookings & Inspections
- `GET /api/v1/motorcycles?status=available&lat=...&lng=...` — List available bikes.
- `POST /api/v1/bookings` — Create booking (enforces `verification_status == verified`).
- `POST /api/v1/bookings/{id}/inspections` — Upload 6-photo inspection payload + odometer + signature (supports idempotency key for offline-first sync).
- `POST /api/v1/bookings/{id}/complete` — Finalize trip, calculate hourly/km total, trigger ledger entries.

### Workshop, Finance & GPS
- `POST /api/v1/workshop/tickets` — Submit fault classification (`normal_wear` vs `misuse`) & repair cost.
- `GET /api/v1/admin/finance/risk-metrics` — Returns current misuse-to-revenue ratio (alerts at 15% / 20%).
- `POST /api/v1/webhooks/gps/traccar` — Receives real-time location & geofence breach events.