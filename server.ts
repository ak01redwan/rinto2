import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

import {
  assertRenterEligibleForBooking,
  canTransitionBookingStatus,
  validateInspectionPayload,
} from './src/domain/booking_state';
import { evaluateTelemetryGeofence } from './src/domain/geofence';
import {
  calculateMisuseRiskMetrics,
  evaluateWorkshopFaultLiability,
  postDoubleEntry,
  settleTripLedger,
} from './src/domain/ledger';
import { calculateRentalQuote } from './src/domain/pricing';
import { ASSET_IMAGES, createInitialRintoState } from './src/domain/seed';
import type {
  Booking,
  FaultClassification,
  FulfillmentType,
  Inspection,
  InspectionPhoto,
  Motorcycle,
  PricingMode,
  RintoPlatformState,
  User,
  VerificationPath,
  VerificationStatus,
} from './src/domain/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Single-source in-memory state seeded with deterministic Al Mukalla operational data
let state: RintoPlatformState = createInitialRintoState();

function appendAudit(params: {
  actor_id: string;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary_ar: string;
  summary_en: string;
}) {
  state.audit_logs = [
    {
      id: `aud_${state.audit_logs.length + 1}_${Date.now().toString(36)}`,
      ...params,
      created_at: new Date().toISOString(),
    },
    ...state.audit_logs,
  ];
}

function recalculateRisk() {
  state.risk_metrics = calculateMisuseRiskMetrics(
    state.ledger_accounts,
    state.workshop_tickets
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // --- API v1 (Strictly snake_case contracts) ---

  app.get('/api/v1/health', (_req, res) => {
    res.json({ status: 'ok', service: 'rinto_api_v1', region: 'al_mukalla_ye' });
  });

  app.get('/api/v1/bootstrap', (_req, res) => {
    recalculateRisk();
    res.json(state);
  });

  app.get('/api/v1/motorcycles', (req, res) => {
    const { status, fleet_type } = req.query;
    let items = state.motorcycles;
    if (typeof status === 'string' && status !== 'all') {
      items = items.filter((m) => m.status === status);
    }
    if (fleet_type === 'owned') {
      items = items.filter((m) => m.owner_id === null);
    } else if (fleet_type === 'partner') {
      items = items.filter((m) => m.owner_id !== null);
    }
    res.json({ motorcycles: items });
  });

  // Register new renter KYC + optional known guarantor
  app.post('/api/v1/auth/register', (req, res) => {
    const body = req.body as {
      full_name?: string;
      phone?: string;
      national_id_number?: string;
      license_number?: string;
      verification_path?: VerificationPath;
      guarantor_name?: string;
      guarantor_phone?: string;
      guarantor_national_id?: string;
      guarantor_relationship?: string;
    };

    if (
      !body.full_name?.trim() ||
      !body.phone?.trim() ||
      !body.national_id_number?.trim() ||
      !body.license_number?.trim()
    ) {
      return res.status(400).json({
        error_code: 'MISSING_KYC_FIELDS',
        message_en:
          'Full name, phone, national ID, and driver license number are required.',
        message_ar:
          'الاسم الكامل ورقم الجوال والهوية الوطنية ورقم رخصة القيادة حقول إلزامية.',
      });
    }

    const verification_path: VerificationPath =
      body.verification_path === 'admin_evaluation'
        ? 'admin_evaluation'
        : 'known_guarantor';

    if (
      verification_path === 'known_guarantor' &&
      (!body.guarantor_name?.trim() || !body.guarantor_phone?.trim())
    ) {
      return res.status(400).json({
        error_code: 'GUARANTOR_REQUIRED',
        message_en:
          'Known guarantor name and phone are required for guarantor verification.',
        message_ar: 'اسم الضامن ورقم جواله مطلوبان لمسار التوثيق عبر ضامن معروف.',
      });
    }

    const id = `usr_renter_${Date.now().toString(36)}`;
    const newUser: User = {
      id,
      full_name: body.full_name.trim(),
      full_name_en: body.full_name.trim(),
      phone: body.phone.trim(),
      role: 'renter',
      verification_status: 'pending',
      verification_path,
      national_id_number: body.national_id_number.trim(),
      license_number: body.license_number.trim(),
      risk_score: 70,
      guarantor:
        verification_path === 'known_guarantor'
          ? {
              id: `gua_${Date.now().toString(36)}`,
              renter_id: id,
              full_name: body.guarantor_name!.trim(),
              phone: body.guarantor_phone!.trim(),
              national_id_number:
                body.guarantor_national_id?.trim() || 'YE-HD-PENDING',
              relationship: body.guarantor_relationship?.trim() || 'ضامن / Guarantor',
              approved_by_admin_id: null,
              status: 'pending',
            }
          : null,
      created_at: new Date().toISOString(),
    };

    state.users = [newUser, ...state.users];
    appendAudit({
      actor_id: id,
      actor_name: newUser.full_name,
      action: 'user.kyc_submitted',
      entity_type: 'user',
      entity_id: id,
      summary_ar: `تقديم طلب توثيق هوية جديد للمستأجر ${newUser.full_name}`,
      summary_en: `Submitted new KYC verification request for ${newUser.full_name}`,
    });

    return res.status(201).json({ user: newUser, state });
  });

  // Admin approves or rejects renter KYC (writes immutable audit log)
  app.patch('/api/v1/admin/users/:id/verify', (req, res) => {
    const { id } = req.params;
    const { verification_status } = req.body as {
      verification_status?: VerificationStatus;
    };

    if (
      verification_status !== 'verified' &&
      verification_status !== 'rejected'
    ) {
      return res.status(400).json({
        error_code: 'INVALID_STATUS',
        message_en: 'verification_status must be verified or rejected.',
        message_ar: 'يجب أن تكون حالة التوثيق معتمد أو مرفوض.',
      });
    }

    const idx = state.users.findIndex((u) => u.id === id);
    if (idx === -1) {
      return res.status(404).json({ error_code: 'USER_NOT_FOUND' });
    }

    const target = state.users[idx];
    const updatedUser: User = {
      ...target,
      verification_status,
      risk_score: verification_status === 'verified' ? Math.max(target.risk_score, 85) : 35,
      guarantor: target.guarantor
        ? {
            ...target.guarantor,
            status: verification_status,
            approved_by_admin_id: 'usr_admin_1',
          }
        : null,
    };

    state.users[idx] = updatedUser;
    appendAudit({
      actor_id: 'usr_admin_1',
      actor_name: 'Super Admin',
      action: `user.verify_${verification_status}`,
      entity_type: 'user',
      entity_id: id,
      summary_ar:
        verification_status === 'verified'
          ? `اعتماد توثيق المستأجر ${updatedUser.full_name} وفتح صلاحية الحجز`
          : `رفض طلب توثيق المستأجر ${updatedUser.full_name}`,
      summary_en:
        verification_status === 'verified'
          ? `Verified renter ${updatedUser.full_name_en} and unlocked booking eligibility`
          : `Rejected KYC application for ${updatedUser.full_name_en}`,
    });

    return res.json({ user: updatedUser, state });
  });

  // Create Booking — strictly enforces Verification Gate (verification_status === 'verified')
  app.post('/api/v1/bookings', (req, res) => {
    const body = req.body as {
      renter_id?: string;
      motorcycle_id?: string;
      pricing_mode?: PricingMode;
      estimated_units?: number;
      fulfillment_type?: FulfillmentType;
      delivery_district_ar?: string;
      delivery_district_en?: string;
    };

    const renter = state.users.find((u) => u.id === body.renter_id);
    if (!renter) {
      return res.status(404).json({
        error_code: 'RENTER_NOT_FOUND',
        message_en: 'Renter account not found.',
        message_ar: 'حساب المستأجر غير موجود.',
      });
    }

    const eligibility = assertRenterEligibleForBooking(renter);
    if (!eligibility.valid) {
      return res.status(403).json(eligibility);
    }

    const bikeIdx = state.motorcycles.findIndex(
      (m) => m.id === body.motorcycle_id
    );
    if (bikeIdx === -1) {
      return res.status(404).json({
        error_code: 'MOTORCYCLE_NOT_FOUND',
        message_en: 'Motorcycle not found.',
        message_ar: 'الدراجة النارية غير موجودة.',
      });
    }

    const bike = state.motorcycles[bikeIdx];
    if (bike.status !== 'available') {
      return res.status(409).json({
        error_code: 'MOTORCYCLE_UNAVAILABLE',
        message_en: 'This motorcycle is currently unavailable for booking.',
        message_ar: 'هذه الدراجة غير متاحة للحجز حالياً.',
      });
    }

    const pricing_mode: PricingMode =
      body.pricing_mode === 'distance' ? 'distance' : 'hourly';
    const fulfillment_type: FulfillmentType =
      body.fulfillment_type === 'field_delivery'
        ? 'field_delivery'
        : 'station_pickup';
    const estimated_units = Math.max(1, Number(body.estimated_units) || 2);

    const quote = calculateRentalQuote({
      motorcycle: bike,
      pricing_mode,
      units: estimated_units,
      fulfillment_type,
    });

    const riderId =
      fulfillment_type === 'field_delivery'
        ? state.bookings.length % 2 === 0
          ? 'usr_rider_1'
          : 'usr_rider_2'
        : null;

    const booking: Booking = {
      id: `bk_2026_${105 + state.bookings.length}`,
      renter_id: renter.id,
      renter_name_ar: renter.full_name,
      renter_name_en: renter.full_name_en,
      motorcycle_id: bike.id,
      pricing_mode,
      estimated_units: quote.units,
      fulfillment_type,
      delivery_district_ar:
        body.delivery_district_ar?.trim() || bike.district_ar,
      delivery_district_en:
        body.delivery_district_en?.trim() || bike.district_en,
      delivery_rider_id: riderId,
      deposit_amount: quote.deposit_amount,
      deposit_status: 'pending',
      status: 'confirmed',
      started_at: null,
      ended_at: null,
      total_rental_amount: quote.rental_subtotal,
      delivery_fee_amount: quote.delivery_fee_amount,
      created_at: new Date().toISOString(),
      inspections: [],
    };

    state.motorcycles[bikeIdx] = { ...bike, status: 'booked' };
    state.bookings = [booking, ...state.bookings];

    appendAudit({
      actor_id: renter.id,
      actor_name: renter.full_name,
      action: 'booking.confirmed',
      entity_type: 'booking',
      entity_id: booking.id,
      summary_ar: `تأكيد حجز ${bike.brand} ${bike.model} (${booking.id}) — بانتظار فحص الـ 6 صور`,
      summary_en: `Confirmed booking ${booking.id} for ${bike.brand} ${bike.model} — awaiting 6-photo inspection`,
    });

    return res.status(201).json({ booking, quote, state });
  });

  // Submit 6-photo inspection payload (pre_handover -> active; post_return -> completed or under_review)
  app.post('/api/v1/bookings/:id/inspections', (req, res) => {
    const { id } = req.params;
    const bookingIdx = state.bookings.findIndex((b) => b.id === id);
    if (bookingIdx === -1) {
      return res.status(404).json({ error_code: 'BOOKING_NOT_FOUND' });
    }

    const booking = state.bookings[bookingIdx];
    const bikeIdx = state.motorcycles.findIndex(
      (m) => m.id === booking.motorcycle_id
    );
    const bike = state.motorcycles[bikeIdx];

    const body = req.body as {
      stage?: 'pre_handover' | 'post_return';
      inspector_id?: string;
      odometer_reading?: number;
      fuel_level_percent?: number;
      renter_signature?: string;
      damage_reported?: boolean;
      damage_notes?: string;
      idempotency_key?: string;
      photos?: InspectionPhoto[];
    };

    const stage = body.stage === 'post_return' ? 'post_return' : 'pre_handover';
    const nextStatus =
      stage === 'pre_handover'
        ? 'active'
        : body.damage_reported
          ? 'under_review'
          : 'completed';

    if (!canTransitionBookingStatus(booking.status, nextStatus)) {
      return res.status(409).json({
        error_code: 'INVALID_BOOKING_TRANSITION',
        message_en: `Cannot transition booking from ${booking.status} to ${nextStatus}.`,
        message_ar: `لا يمكن نقل الحجز من حالة ${booking.status} إلى ${nextStatus}.`,
      });
    }

    const validation = validateInspectionPayload({
      booking_id: booking.id,
      stage,
      odometer_reading: Number(body.odometer_reading),
      fuel_level_percent: Number(body.fuel_level_percent),
      renter_signature: body.renter_signature || '',
      photos: Array.isArray(body.photos) ? body.photos : [],
    });

    if (!validation.valid) {
      return res.status(400).json(validation);
    }

    const now = new Date().toISOString();
    const inspection: Inspection = {
      id: `insp_${Date.now().toString(36)}`,
      booking_id: booking.id,
      stage,
      inspector_id: body.inspector_id || booking.delivery_rider_id || 'usr_rider_1',
      odometer_reading: Number(body.odometer_reading),
      fuel_level_percent: Number(body.fuel_level_percent),
      renter_signature: body.renter_signature!.trim(),
      damage_reported: Boolean(body.damage_reported),
      damage_notes: body.damage_notes?.trim() || '',
      photos: body.photos!,
      idempotency_key: body.idempotency_key || `idem_${Date.now().toString(36)}`,
      synced_at: now,
    };

    const updatedBooking: Booking = {
      ...booking,
      status: nextStatus,
      started_at: stage === 'pre_handover' ? now : booking.started_at,
      ended_at: stage === 'post_return' ? now : booking.ended_at,
      deposit_status:
        stage === 'pre_handover'
          ? 'held'
          : body.damage_reported
            ? 'held'
            : 'refunded',
      inspections: [...booking.inspections, inspection],
    };

    // Ledger accounting updates strictly respecting account isolation
    if (stage === 'pre_handover') {
      const heldLedger = postDoubleEntry({
        accounts: state.ledger_accounts,
        entries: state.ledger_entries,
        debit_type: 'cash_clearing',
        credit_type: 'security_deposits_liability',
        amount: booking.deposit_amount,
        reference_type: 'deposit_hold',
        reference_id: booking.id,
        description_ar: `استلام أمانة تأمين نقدي مستردة للرحلة ${booking.id}`,
        description_en: `Collected refundable cash security deposit for ${booking.id}`,
        created_at: now,
      });
      state.ledger_accounts = heldLedger.accounts;
      state.ledger_entries = heldLedger.entries;
      state.motorcycles[bikeIdx] = {
        ...bike,
        status: 'in_trip',
        odometer_km: inspection.odometer_reading,
        fuel_level_percent: inspection.fuel_level_percent,
      };
    } else {
      // Post-return settlement
      const settled = settleTripLedger({
        accounts: state.ledger_accounts,
        entries: state.ledger_entries,
        booking_id: booking.id,
        is_partner_bike: bike.owner_id !== null,
        rental_amount: booking.total_rental_amount,
        delivery_fee_amount: booking.delivery_fee_amount,
        created_at: now,
      });
      state.ledger_accounts = settled.accounts;
      state.ledger_entries = settled.entries;

      if (!body.damage_reported) {
        const refunded = postDoubleEntry({
          accounts: state.ledger_accounts,
          entries: state.ledger_entries,
          debit_type: 'security_deposits_liability',
          credit_type: 'cash_clearing',
          amount: booking.deposit_amount,
          reference_type: 'deposit_refund',
          reference_id: booking.id,
          description_ar: `استرداد كامل التأمين النقدي (لا توجد أضرار) — ${booking.id}`,
          description_en: `Full cash deposit refund (no damage) — ${booking.id}`,
          created_at: now,
        });
        state.ledger_accounts = refunded.accounts;
        state.ledger_entries = refunded.entries;
      }

      state.motorcycles[bikeIdx] = {
        ...bike,
        status: body.damage_reported ? 'maintenance' : 'available',
        odometer_km: inspection.odometer_reading,
        fuel_level_percent: inspection.fuel_level_percent,
        trips_count: bike.trips_count + 1,
      };
    }

    state.bookings[bookingIdx] = updatedBooking;
    recalculateRisk();

    appendAudit({
      actor_id: inspection.inspector_id,
      actor_name: 'Field Inspector',
      action:
        stage === 'pre_handover'
          ? 'inspection.handover_completed'
          : 'inspection.return_completed',
      entity_type: 'booking',
      entity_id: booking.id,
      summary_ar:
        stage === 'pre_handover'
          ? `إتمام فحص الـ 6 صور للتسليم وبدء الرحلة ${booking.id}`
          : body.damage_reported
            ? `تسجيل ضرر عند الاستلام وتحويل ${booking.id} للورشة المعتمدة`
            : `إغلاق الرحلة ${booking.id} واسترداد التأمين وتسوية الحسابات`,
      summary_en:
        stage === 'pre_handover'
          ? `Completed 6-photo pre-handover inspection and activated ${booking.id}`
          : body.damage_reported
            ? `Damage logged on return; routed ${booking.id} to Certified Workshop`
            : `Completed ${booking.id}, refunded deposit, and settled isolated ledger`,
    });

    return res.status(201).json({ inspection, booking: updatedBooking, state });
  });

  // Workshop Fault Classification Portal (normal_wear vs misuse)
  app.post('/api/v1/workshop/tickets', (req, res) => {
    const body = req.body as {
      booking_id?: string;
      motorcycle_id?: string;
      classification?: FaultClassification;
      repair_cost?: number;
      notes_ar?: string;
      notes_en?: string;
    };

    const classification: FaultClassification =
      body.classification === 'misuse' ? 'misuse' : 'normal_wear';
    const repair_cost = Math.max(0, Math.round(Number(body.repair_cost) || 0));

    if (!body.motorcycle_id || repair_cost <= 0) {
      return res.status(400).json({
        error_code: 'INVALID_TICKET',
        message_en: 'Motorcycle and positive repair cost are required.',
        message_ar: 'يرجى تحديد الدراجة وتكلفة الإصلاح بشكل صحيح.',
      });
    }

    const bookingIdx = state.bookings.findIndex((b) => b.id === body.booking_id);
    const heldDeposit =
      bookingIdx !== -1 ? state.bookings[bookingIdx].deposit_amount : 15000;
    const renterId =
      bookingIdx !== -1
        ? state.bookings[bookingIdx].renter_id
        : 'usr_renter_verified_1';

    const settlement = evaluateWorkshopFaultLiability({
      classification,
      repair_cost,
      held_deposit_amount: heldDeposit,
    });

    const now = new Date().toISOString();
    const ticket = {
      id: `wt_2026_0${state.workshop_tickets.length + 1}`,
      booking_id: body.booking_id || 'bk_2026_103',
      motorcycle_id: body.motorcycle_id,
      renter_id: renterId,
      classification,
      repair_cost,
      deposit_deducted: settlement.deposit_deducted,
      guarantor_balance_due: settlement.guarantor_balance_due,
      unrecovered_cost: settlement.unrecovered_cost,
      invoice_code: `WSH-MK-${1000 + state.workshop_tickets.length}`,
      notes_ar:
        body.notes_ar?.trim() ||
        (classification === 'normal_wear'
          ? 'صيانة دورية واستهلاك طبيعي — يُسترد التأمين للمستأجر.'
          : 'ضرر ناتج عن سوء استخدام — يتم الخصم من التأمين وتصعيد الفارق للضامن.'),
      notes_en:
        body.notes_en?.trim() ||
        (classification === 'normal_wear'
          ? 'Routine wear and tear — full deposit refunded to renter.'
          : 'Misuse damage verified — deposit deducted, remainder escalated to guarantor.'),
      approved_by_admin_id: 'usr_admin_1',
      created_at: now,
    };

    state.workshop_tickets = [ticket, ...state.workshop_tickets];

    if (bookingIdx !== -1) {
      state.bookings[bookingIdx] = {
        ...state.bookings[bookingIdx],
        status: 'completed',
        deposit_status:
          classification === 'misuse' ? 'deducted' : 'refunded',
      };
    }

    const bikeIdx = state.motorcycles.findIndex(
      (m) => m.id === body.motorcycle_id
    );
    if (bikeIdx !== -1 && state.motorcycles[bikeIdx].status === 'maintenance') {
      state.motorcycles[bikeIdx] = {
        ...state.motorcycles[bikeIdx],
        status: 'available',
      };
    }

    if (settlement.deposit_deducted > 0) {
      const deducted = postDoubleEntry({
        accounts: state.ledger_accounts,
        entries: state.ledger_entries,
        debit_type: 'security_deposits_liability',
        credit_type: 'cash_clearing',
        amount: settlement.deposit_deducted,
        reference_type: 'deposit_deduction',
        reference_id: ticket.id,
        description_ar: `خصم تأمين نقدي لتغطية أضرار سوء الاستخدام (${ticket.invoice_code})`,
        description_en: `Deposit deduction for workshop-verified misuse (${ticket.invoice_code})`,
        created_at: now,
      });
      state.ledger_accounts = deducted.accounts;
      state.ledger_entries = deducted.entries;
    }

    recalculateRisk();

    appendAudit({
      actor_id: 'usr_admin_1',
      actor_name: 'Certified Workshop & Admin',
      action: `workshop.classified_${classification}`,
      entity_type: 'workshop_ticket',
      entity_id: ticket.id,
      summary_ar:
        classification === 'misuse'
          ? `تصنيف عطل (${ticket.invoice_code}) كسوء استخدام بتكلفة ${repair_cost.toLocaleString()} ر.ي`
          : `تصنيف عطل (${ticket.invoice_code}) كاستهلاك طبيعي — مسؤولية المستأجر 0 ر.ي`,
      summary_en:
        classification === 'misuse'
          ? `Classified ${ticket.invoice_code} as Misuse (${repair_cost.toLocaleString()} YER)`
          : `Classified ${ticket.invoice_code} as Normal Wear — 0 YER renter liability`,
    });

    return res.status(201).json({ ticket, risk_metrics: state.risk_metrics, state });
  });

  // Live Risk Metrics endpoint
  app.get('/api/v1/admin/finance/risk-metrics', (_req, res) => {
    recalculateRisk();
    res.json(state.risk_metrics);
  });

  // Traccar GPS Geofencing Webhook
  app.post('/api/v1/webhooks/gps/traccar', (req, res) => {
    const body = req.body as {
      motorcycle_id?: string;
      lat?: number;
      lng?: number;
      district_label_ar?: string;
      district_label_en?: string;
    };

    const bikeIdx = state.motorcycles.findIndex(
      (m) => m.id === body.motorcycle_id
    );
    if (bikeIdx === -1 || !Number.isFinite(body.lat) || !Number.isFinite(body.lng)) {
      return res.status(400).json({ error_code: 'INVALID_TELEMETRY' });
    }

    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const evaluation = evaluateTelemetryGeofence(
      { lat, lng },
      state.geofence_zone
    );

    const bike = state.motorcycles[bikeIdx];
    state.motorcycles[bikeIdx] = {
      ...bike,
      lat,
      lng,
      district_ar: body.district_label_ar || bike.district_ar,
      district_en: body.district_label_en || bike.district_en,
    };

    let createdAlert = null;
    if (evaluation.alert_triggered) {
      const activeBooking = state.bookings.find(
        (b) => b.motorcycle_id === bike.id && b.status === 'active'
      );
      createdAlert = {
        id: `gps_al_${Date.now().toString(36)}`,
        motorcycle_id: bike.id,
        booking_id: activeBooking?.id || null,
        alert_type: 'geofence_exit' as const,
        lat,
        lng,
        district_label_ar:
          body.district_label_ar || 'خارج حدود المكلا (طريق الشحر)',
        district_label_en:
          body.district_label_en || 'Outside Al Mukalla Boundary (Ash-Shihr Rd)',
        created_at: new Date().toISOString(),
        resolved_at: null,
      };
      state.gps_alerts = [createdAlert, ...state.gps_alerts];

      appendAudit({
        actor_id: 'traccar_gps',
        actor_name: 'Traccar Geofence Engine',
        action: 'gps.geofence_exit_alert',
        entity_type: 'motorcycle',
        entity_id: bike.id,
        summary_ar: `تنبيه حرج: خروج الدراجة ${bike.plate_number} عن السياج الجغرافي للمكلا`,
        summary_en: `Critical alert: Bike ${bike.plate_number} exited Al Mukalla geofence`,
      });
    }

    return res.json({
      inside_geofence: evaluation.inside,
      alert_triggered: evaluation.alert_triggered,
      alert: createdAlert,
      state,
    });
  });

  // Partner Owner Onboarding — list new bike on 70/30 marketplace
  app.post('/api/v1/owner/motorcycles', (req, res) => {
    const body = req.body as {
      owner_name?: string;
      brand?: string;
      model?: string;
      plate_number?: string;
      year?: number;
      engine_cc?: number;
      transmission?: 'automatic' | 'manual';
      hourly_rate?: number;
      km_rate?: number;
      district_ar?: string;
      district_en?: string;
    };

    if (!body.brand?.trim() || !body.model?.trim() || !body.plate_number?.trim()) {
      return res.status(400).json({
        error_code: 'MISSING_BIKE_FIELDS',
        message_en: 'Brand, model, and plate number are required.',
        message_ar: 'الشركة والموديل ورقم اللوحة حقول إلزامية.',
      });
    }

    const hourly_rate = Math.max(800, Math.round(Number(body.hourly_rate) || 1100));
    const km_rate = Math.max(80, Math.round(Number(body.km_rate) || 130));

    const newBike: Motorcycle = {
      id: `moto_p2p_${Date.now().toString(36)}`,
      owner_id: 'usr_owner_1',
      owner_name_ar: `شريك: ${body.owner_name?.trim() || 'م. ناصر العمودي'} (70/30)`,
      owner_name_en: `Partner: ${body.owner_name?.trim() || 'Eng. Nasser Al-Amoudi'} (70/30)`,
      plate_number: body.plate_number.trim().toUpperCase(),
      brand: body.brand.trim(),
      model: body.model.trim(),
      year: Number(body.year) || 2025,
      engine_cc: Number(body.engine_cc) || 155,
      transmission: body.transmission === 'manual' ? 'manual' : 'automatic',
      hourly_rate,
      km_rate,
      deposit_required: 16000,
      gps_device_id: `TRAC-MK-0${state.motorcycles.length + 1}`,
      district_ar: body.district_ar?.trim() || 'فوة — المكلا',
      district_en: body.district_en?.trim() || 'Fuwwah — Al Mukalla',
      lat: 14.524,
      lng: 49.082,
      odometer_km: 1200,
      fuel_level_percent: 95,
      rating: 5.0,
      trips_count: 0,
      image_url:
        body.transmission === 'manual' ? ASSET_IMAGES.gixxer : ASSET_IMAGES.nmax,
      status: 'available',
    };

    state.motorcycles = [newBike, ...state.motorcycles];
    appendAudit({
      actor_id: 'usr_owner_1',
      actor_name: body.owner_name?.trim() || 'Partner Owner',
      action: 'owner.motorcycle_listed',
      entity_type: 'motorcycle',
      entity_id: newBike.id,
      summary_ar: `إدراج دراجة شريك جديدة ${newBike.brand} ${newBike.model} (${newBike.plate_number}) بنظام 70/30`,
      summary_en: `Listed partner bike ${newBike.brand} ${newBike.model} (${newBike.plate_number}) under 70/30 split`,
    });

    return res.status(201).json({ motorcycle: newBike, state });
  });

  // --- Frontend Serving (Vite Dev Middleware or Static Production Dist) ---
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rinto full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Rinto server:', err);
  process.exit(1);
});
