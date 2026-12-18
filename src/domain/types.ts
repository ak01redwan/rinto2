/**
 * Rinto (رينتو) — Core Domain Types
 * Strictly adheres to snake_case naming per docs/technical_architecture_api_spec.md
 */

export type UserRole =
  | 'super_admin'
  | 'renter'
  | 'bike_owner'
  | 'delivery_rider'
  | 'certified_workshop';

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export type VerificationPath = 'known_guarantor' | 'admin_evaluation';

export type MotorcycleStatus =
  | 'available'
  | 'booked'
  | 'in_trip'
  | 'maintenance'
  | 'suspended';

export type PricingMode = 'hourly' | 'distance';

export type FulfillmentType = 'station_pickup' | 'field_delivery';

export type DepositStatus = 'pending' | 'held' | 'refunded' | 'deducted';

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'active'
  | 'completed'
  | 'under_review'
  | 'cancelled';

export type InspectionStage = 'pre_handover' | 'post_return';

export type InspectionAngle =
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'odometer'
  | 'tires';

export type FaultClassification = 'normal_wear' | 'misuse';

export type LedgerAccountType =
  | 'owned_fleet_revenue'
  | 'owner_payable'
  | 'platform_commission'
  | 'security_deposits_liability'
  | 'delivery_budget'
  | 'cash_clearing';

export type GpsAlertType = 'geofence_exit' | 'overspeed' | 'tamper';

export interface Guarantor {
  id: string;
  renter_id: string;
  full_name: string;
  phone: string;
  national_id_number: string;
  relationship: string;
  approved_by_admin_id: string | null;
  status: VerificationStatus;
}

export interface User {
  id: string;
  full_name: string;
  full_name_en: string;
  phone: string;
  role: UserRole;
  verification_status: VerificationStatus;
  verification_path: VerificationPath;
  national_id_number: string;
  license_number: string;
  risk_score: number;
  guarantor?: Guarantor | null;
  created_at: string;
}

export interface Motorcycle {
  id: string;
  owner_id: string | null; // null = platform-owned fleet (5 bikes)
  owner_name_ar: string;
  owner_name_en: string;
  plate_number: string;
  brand: string;
  model: string;
  year: number;
  engine_cc: number;
  transmission: 'automatic' | 'manual';
  hourly_rate: number; // YER/hr (pilot benchmark 1,000 YER)
  km_rate: number; // YER/km
  deposit_required: number; // Cash security deposit in YER
  gps_device_id: string;
  district_ar: string;
  district_en: string;
  lat: number;
  lng: number;
  odometer_km: number;
  fuel_level_percent: number;
  rating: number;
  trips_count: number;
  image_url: string;
  status: MotorcycleStatus;
}

export interface InspectionPhoto {
  id: string;
  angle: InspectionAngle;
  source: 'live_camera' | 'gallery';
  captured_at: string;
  lat: number;
  lng: number;
  booking_id: string;
  watermark_hash: string;
}

export interface Inspection {
  id: string;
  booking_id: string;
  stage: InspectionStage;
  inspector_id: string;
  odometer_reading: number;
  fuel_level_percent: number;
  renter_signature: string;
  damage_reported: boolean;
  damage_notes: string;
  photos: InspectionPhoto[];
  idempotency_key: string;
  synced_at: string;
}

export interface Booking {
  id: string;
  renter_id: string;
  renter_name_ar: string;
  renter_name_en: string;
  motorcycle_id: string;
  pricing_mode: PricingMode;
  estimated_units: number; // hours or km
  fulfillment_type: FulfillmentType;
  delivery_district_ar: string;
  delivery_district_en: string;
  delivery_rider_id: string | null;
  deposit_amount: number;
  deposit_status: DepositStatus;
  status: BookingStatus;
  started_at: string | null;
  ended_at: string | null;
  total_rental_amount: number;
  delivery_fee_amount: number;
  created_at: string;
  inspections: Inspection[];
}

export interface WorkshopTicket {
  id: string;
  booking_id: string;
  motorcycle_id: string;
  renter_id: string;
  classification: FaultClassification;
  repair_cost: number;
  deposit_deducted: number;
  guarantor_balance_due: number;
  unrecovered_cost: number;
  invoice_code: string;
  notes_ar: string;
  notes_en: string;
  approved_by_admin_id: string;
  created_at: string;
}

export interface LedgerAccount {
  id: string;
  account_type: LedgerAccountType;
  label_ar: string;
  label_en: string;
  owner_id: string | null;
  balance: number; // YER
}

export interface LedgerEntry {
  id: string;
  debit_account_id: string;
  credit_account_id: string;
  amount: number;
  reference_type:
    | 'rental_settlement'
    | 'owner_split'
    | 'delivery_fee'
    | 'deposit_hold'
    | 'deposit_refund'
    | 'deposit_deduction';
  reference_id: string;
  description_ar: string;
  description_en: string;
  created_at: string;
}

export interface GeofencePoint {
  lat: number;
  lng: number;
}

export interface GeofenceZone {
  id: string;
  name_ar: string;
  name_en: string;
  polygon: GeofencePoint[];
  is_active: boolean;
}

export interface GpsAlert {
  id: string;
  motorcycle_id: string;
  booking_id: string | null;
  alert_type: GpsAlertType;
  lat: number;
  lng: number;
  district_label_ar: string;
  district_label_en: string;
  created_at: string;
  resolved_at: string | null;
}

export interface AuditLog {
  id: string;
  actor_id: string;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary_ar: string;
  summary_en: string;
  created_at: string;
}

export interface RiskMetrics {
  total_rental_revenue: number;
  unrecovered_misuse_cost: number;
  misuse_ratio_percent: number;
  status: 'safe' | 'warning_15' | 'critical_20';
}

export interface RintoPlatformState {
  users: User[];
  motorcycles: Motorcycle[];
  bookings: Booking[];
  workshop_tickets: WorkshopTicket[];
  ledger_accounts: LedgerAccount[];
  ledger_entries: LedgerEntry[];
  geofence_zone: GeofenceZone;
  gps_alerts: GpsAlert[];
  audit_logs: AuditLog[];
  risk_metrics: RiskMetrics;
}
