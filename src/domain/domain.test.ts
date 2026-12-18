import test from 'node:test';
import assert from 'node:assert/strict';

import { calculateRentalQuote, FIELD_DELIVERY_FEE_YER } from './pricing';
import {
  assertRenterEligibleForBooking,
  canTransitionBookingStatus,
  REQUIRED_INSPECTION_ANGLES,
  validateInspectionPayload,
} from './booking_state';
import {
  calculateMisuseRiskMetrics,
  evaluateWorkshopFaultLiability,
  findAccountByType,
  settleTripLedger,
} from './ledger';
import { AL_MUKALLA_GEOFENCE, evaluateTelemetryGeofence } from './geofence';
import { createInitialRintoState } from './seed';
import type { InspectionPhoto } from './types';

function makeValidSixPhotos(booking_id: string): InspectionPhoto[] {
  return REQUIRED_INSPECTION_ANGLES.map((angle, idx) => ({
    id: `photo_${idx}`,
    angle,
    source: 'live_camera',
    captured_at: '2026-12-17T10:00:00Z',
    lat: 14.528,
    lng: 49.124,
    booking_id,
    watermark_hash: `WM-${angle}`,
  }));
}

test('Pricing Engine: hourly benchmark (1,000 YER/hr) & isolated delivery fee', () => {
  const quote = calculateRentalQuote({
    motorcycle: {
      owner_id: null,
      hourly_rate: 1000,
      km_rate: 120,
      deposit_required: 15000,
    },
    pricing_mode: 'hourly',
    units: 3,
    fulfillment_type: 'field_delivery',
  });

  assert.equal(quote.rental_subtotal, 3000);
  assert.equal(quote.delivery_fee_amount, FIELD_DELIVERY_FEE_YER);
  assert.equal(quote.deposit_amount, 15000);
  assert.equal(quote.owner_share_amount, 0);
  assert.equal(quote.platform_share_amount, 3000);
  assert.equal(quote.total_payable_now, 3000 + FIELD_DELIVERY_FEE_YER + 15000);
});

test('Pricing Engine: partner motorcycle calculates exact 70/30 revenue split', () => {
  const quote = calculateRentalQuote({
    motorcycle: {
      owner_id: 'usr_owner_1',
      hourly_rate: 1300,
      km_rate: 150,
      deposit_required: 20000,
    },
    pricing_mode: 'distance',
    units: 20,
    fulfillment_type: 'station_pickup',
  });

  assert.equal(quote.rental_subtotal, 3000);
  assert.equal(quote.delivery_fee_amount, 0);
  assert.equal(quote.owner_share_amount, 2100); // 70%
  assert.equal(quote.platform_share_amount, 900); // 30%
});

test('Verification Gate: strictly blocks unverified renters and permits verified renters', () => {
  const pendingResult = assertRenterEligibleForBooking({
    id: 'u1',
    role: 'renter',
    verification_status: 'pending',
  });
  assert.equal(pendingResult.valid, false);
  assert.equal(pendingResult.error_code, 'RENTER_NOT_VERIFIED');

  const verifiedResult = assertRenterEligibleForBooking({
    id: 'u2',
    role: 'renter',
    verification_status: 'verified',
  });
  assert.equal(verifiedResult.valid, true);
});

test('Booking State Machine: allows valid lifecycle transitions and blocks invalid skips', () => {
  assert.equal(canTransitionBookingStatus('pending', 'confirmed'), true);
  assert.equal(canTransitionBookingStatus('confirmed', 'active'), true);
  assert.equal(canTransitionBookingStatus('active', 'completed'), true);
  assert.equal(canTransitionBookingStatus('active', 'under_review'), true);
  assert.equal(canTransitionBookingStatus('pending', 'active'), false);
  assert.equal(canTransitionBookingStatus('completed', 'active'), false);
});

test('6-Photo Inspection Protocol: blocks missing angles and gallery uploads, accepts valid live 6-photo set', () => {
  const validPhotos = makeValidSixPhotos('bk_1');

  // Missing 1 angle -> blocked
  const incomplete = validateInspectionPayload({
    booking_id: 'bk_1',
    stage: 'pre_handover',
    odometer_reading: 4200,
    fuel_level_percent: 85,
    renter_signature: 'Salem Bawazir',
    photos: validPhotos.slice(0, 5),
  });
  assert.equal(incomplete.valid, false);
  assert.equal(incomplete.error_code, 'INCOMPLETE_SIX_PHOTO_SET');

  // Gallery upload -> blocked
  const withGallery = validPhotos.map((p, idx) =>
    idx === 2 ? { ...p, source: 'gallery' as const } : p
  );
  const galleryAttempt = validateInspectionPayload({
    booking_id: 'bk_1',
    stage: 'pre_handover',
    odometer_reading: 4200,
    fuel_level_percent: 85,
    renter_signature: 'Salem Bawazir',
    photos: withGallery,
  });
  assert.equal(galleryAttempt.valid, false);
  assert.equal(galleryAttempt.error_code, 'GALLERY_UPLOAD_FORBIDDEN');

  // Complete live camera set -> passes
  const validResult = validateInspectionPayload({
    booking_id: 'bk_1',
    stage: 'pre_handover',
    odometer_reading: 4200,
    fuel_level_percent: 85,
    renter_signature: 'Salem Bawazir',
    photos: validPhotos,
  });
  assert.equal(validResult.valid, true);
});

test('Ledger Isolation: partner 70/30 split and delivery budget never mix into owned fleet revenue', () => {
  const initial = createInitialRintoState();
  const ownedBefore = findAccountByType(
    initial.ledger_accounts,
    'owned_fleet_revenue'
  ).balance;
  const ownerBefore = findAccountByType(
    initial.ledger_accounts,
    'owner_payable'
  ).balance;
  const commBefore = findAccountByType(
    initial.ledger_accounts,
    'platform_commission'
  ).balance;
  const deliveryBefore = findAccountByType(
    initial.ledger_accounts,
    'delivery_budget'
  ).balance;

  const settled = settleTripLedger({
    accounts: initial.ledger_accounts,
    entries: initial.ledger_entries,
    booking_id: 'bk_test_partner',
    is_partner_bike: true,
    rental_amount: 10000,
    delivery_fee_amount: 1500,
    created_at: '2026-12-17T12:00:00Z',
  });

  assert.equal(
    findAccountByType(settled.accounts, 'owned_fleet_revenue').balance,
    ownedBefore
  );
  assert.equal(
    findAccountByType(settled.accounts, 'owner_payable').balance,
    ownerBefore + 7000
  );
  assert.equal(
    findAccountByType(settled.accounts, 'platform_commission').balance,
    commBefore + 3000
  );
  assert.equal(
    findAccountByType(settled.accounts, 'delivery_budget').balance,
    deliveryBefore + 1500
  );
});

test('Workshop Fault Matrix & 15%/20% Misuse Risk Cap Guardrail', () => {
  // Normal wear: 0 renter liability
  const wear = evaluateWorkshopFaultLiability({
    classification: 'normal_wear',
    repair_cost: 9000,
    held_deposit_amount: 15000,
  });
  assert.equal(wear.deposit_deducted, 0);
  assert.equal(wear.deposit_refunded, 15000);
  assert.equal(wear.unrecovered_cost, 0);

  // Misuse exceeding deposit: deduct full deposit, escalate remainder to guarantor
  const misuse = evaluateWorkshopFaultLiability({
    classification: 'misuse',
    repair_cost: 40000,
    held_deposit_amount: 15000,
  });
  assert.equal(misuse.deposit_deducted, 15000);
  assert.equal(misuse.guarantor_balance_due, 25000);
  assert.equal(misuse.unrecovered_cost, 25000);

  // Risk metrics threshold verification (15% Amber, 20% Red)
  const base = createInitialRintoState();
  // Seed total rental revenue = 218,000 + 64,400 + 27,600 = 310,000 YER
  // Seed unrecovered misuse = 22,000 YER (~7.1% => safe)
  assert.equal(base.risk_metrics.status, 'safe');

  const amberMetrics = calculateMisuseRiskMetrics(base.ledger_accounts, [
    ...base.workshop_tickets,
    {
      ...base.workshop_tickets[1],
      id: 'wt_amber',
      unrecovered_cost: 28000, // 50,000 / 310,000 = 16.1% => warning_15
    },
  ]);
  assert.equal(amberMetrics.status, 'warning_15');

  const redMetrics = calculateMisuseRiskMetrics(base.ledger_accounts, [
    ...base.workshop_tickets,
    {
      ...base.workshop_tickets[1],
      id: 'wt_red',
      unrecovered_cost: 45000, // 67,000 / 310,000 = 21.6% => critical_20
    },
  ]);
  assert.equal(redMetrics.status, 'critical_20');
});

test('Al Mukalla Geofence: Corniche is inside, Highway outside Al Mukalla triggers breach alert', () => {
  const inside = evaluateTelemetryGeofence(
    { lat: 14.528, lng: 49.124 },
    AL_MUKALLA_GEOFENCE
  );
  assert.equal(inside.inside, true);
  assert.equal(inside.alert_triggered, false);

  // Outside east toward Ash-Shihr highway
  const breach = evaluateTelemetryGeofence(
    { lat: 14.615, lng: 49.280 },
    AL_MUKALLA_GEOFENCE
  );
  assert.equal(breach.inside, false);
  assert.equal(breach.alert_triggered, true);
});
