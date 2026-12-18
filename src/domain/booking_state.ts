/**
 * Rinto Booking State Machine, Verification Gate & 6-Photo Inspection Validator
 * Enforces non-negotiable domain invariants from docs/ai_agent_developer_rules.md.
 */

import type {
  BookingStatus,
  InspectionAngle,
  InspectionPhoto,
  InspectionStage,
  User,
} from './types';

export const REQUIRED_INSPECTION_ANGLES: readonly InspectionAngle[] = [
  'front',
  'rear',
  'left',
  'right',
  'odometer',
  'tires',
] as const;

export interface ValidationResult {
  valid: boolean;
  error_code?: string;
  message_en?: string;
  message_ar?: string;
}

/**
 * Invariant #1: Strict Verification Gate
 * A renter CANNOT create a booking unless verification_status === 'verified'.
 */
export function assertRenterEligibleForBooking(
  user: Pick<User, 'id' | 'role' | 'verification_status'>
): ValidationResult {
  if (user.verification_status !== 'verified') {
    return {
      valid: false,
      error_code: 'RENTER_NOT_VERIFIED',
      message_en:
        'Booking locked: renter identity must be verified via a known guarantor or Admin approval first.',
      message_ar:
        'الحجز مغلق: يجب توثيق هوية المستأجر عبر ضامن معروف أو موافقة الإدارة أولاً.',
    };
  }
  return { valid: true };
}

/**
 * Allowed booking state transitions:
 * pending -> confirmed | cancelled
 * confirmed -> active | cancelled
 * active -> completed | under_review
 * under_review -> completed
 */
const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['active', 'cancelled'],
  active: ['completed', 'under_review'],
  under_review: ['completed'],
  completed: [],
  cancelled: [],
};

export function canTransitionBookingStatus(
  from: BookingStatus,
  to: BookingStatus
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Invariant #2: Mandatory 6-Photo Live Inspection Protocol
 * Blocks submission unless all 6 angles are captured via live camera (gallery disabled),
 * with odometer reading, fuel level (0-100), GPS coordinates, timestamp, and renter signature.
 */
export function validateInspectionPayload(payload: {
  booking_id: string;
  stage: InspectionStage;
  odometer_reading: number;
  fuel_level_percent: number;
  renter_signature: string;
  photos: InspectionPhoto[];
}): ValidationResult {
  if (!payload.renter_signature || payload.renter_signature.trim().length < 2) {
    return {
      valid: false,
      error_code: 'SIGNATURE_REQUIRED',
      message_en: 'Renter digital signature is required before handover/return.',
      message_ar: 'التوقيع الرقمي للمستأجر إلزامي قبل إتمام التسليم أو الاستلام.',
    };
  }

  if (
    !Number.isFinite(payload.odometer_reading) ||
    payload.odometer_reading < 0
  ) {
    return {
      valid: false,
      error_code: 'INVALID_ODOMETER',
      message_en: 'Valid odometer reading is required.',
      message_ar: 'يرجى إدخال قراءة عداد مسافات صحيحة.',
    };
  }

  if (
    !Number.isFinite(payload.fuel_level_percent) ||
    payload.fuel_level_percent < 0 ||
    payload.fuel_level_percent > 100
  ) {
    return {
      valid: false,
      error_code: 'INVALID_FUEL_LEVEL',
      message_en: 'Fuel level must be between 0% and 100%.',
      message_ar: 'يجب أن تكون نسبة الوقود بين 0% و 100%.',
    };
  }

  const galleryPhoto = payload.photos.find((p) => p.source !== 'live_camera');
  if (galleryPhoto) {
    return {
      valid: false,
      error_code: 'GALLERY_UPLOAD_FORBIDDEN',
      message_en:
        'Gallery uploads are disabled. All 6 inspection photos must be captured via live camera.',
      message_ar:
        'رفع الصور من المعرض محظور. يجب التقاط جميع صور الفحص الست بالكاميرا المباشرة.',
    };
  }

  const capturedAngles = new Set(payload.photos.map((p) => p.angle));
  const missingAngles = REQUIRED_INSPECTION_ANGLES.filter(
    (angle) => !capturedAngles.has(angle)
  );

  if (missingAngles.length > 0) {
    return {
      valid: false,
      error_code: 'INCOMPLETE_SIX_PHOTO_SET',
      message_en: `All 6 mandatory angles are required. Missing: ${missingAngles.join(', ')}.`,
      message_ar: `يجب التقاط جميع الزوايا الست الإلزامية قبل المتابعة (المتبقي: ${missingAngles.length}).`,
    };
  }

  const missingGeo = payload.photos.find(
    (p) =>
      !Number.isFinite(p.lat) ||
      !Number.isFinite(p.lng) ||
      !p.captured_at ||
      p.booking_id !== payload.booking_id
  );
  if (missingGeo) {
    return {
      valid: false,
      error_code: 'MISSING_IMMUTABLE_WATERMARK',
      message_en:
        'Each inspection photo must contain immutable GPS coordinates, timestamp, and booking_id.',
      message_ar:
        'يجب أن تحتوي كل صورة فحص على إحداثيات GPS والوقت ورقم الحجز.',
    };
  }

  return { valid: true };
}
