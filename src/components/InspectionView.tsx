import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudOff,
  RefreshCw,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import {
  REQUIRED_INSPECTION_ANGLES,
  validateInspectionPayload,
} from '../domain/booking_state';
import type {
  Booking,
  InspectionAngle,
  InspectionPhoto,
  Motorcycle,
} from '../domain/types';
import type { Locale } from '../i18n/translations';
import { UI_COPY } from '../i18n/translations';

const OFFLINE_QUEUE_KEY = 'rinto_offline_inspection_queue_v1';

interface QueuedInspection {
  booking_id: string;
  stage: 'pre_handover' | 'post_return';
  odometer_reading: number;
  fuel_level_percent: number;
  renter_signature: string;
  damage_reported: boolean;
  damage_notes: string;
  photos: InspectionPhoto[];
  idempotency_key: string;
  queued_at: string;
}

interface InspectionViewProps {
  locale: Locale;
  bookings: Booking[];
  motorcycles: Motorcycle[];
  onSubmitInspection: (
    bookingId: string,
    payload: Omit<QueuedInspection, 'booking_id' | 'queued_at'>
  ) => Promise<void>;
  onGoToFleet: () => void;
}

function AngleSilhouette({ angle }: { angle: InspectionAngle }) {
  return (
    <svg
      viewBox="0 0 120 64"
      fill="none"
      aria-hidden="true"
      className="w-24 h-12 text-slate-400 dark:text-slate-500"
    >
      {angle === 'front' && (
        <>
          <circle cx="60" cy="24" r="10" stroke="currentColor" strokeWidth="2" />
          <path
            d="M36 20H84M50 34L46 54H74L70 34"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
      {angle === 'rear' && (
        <>
          <rect
            x="48"
            y="14"
            width="24"
            height="12"
            rx="3"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="52"
            y="30"
            width="16"
            height="24"
            rx="4"
            stroke="currentColor"
            strokeWidth="2"
          />
        </>
      )}
      {(angle === 'left' || angle === 'right') && (
        <>
          <circle cx="32" cy="44" r="12" stroke="currentColor" strokeWidth="2" />
          <circle cx="88" cy="44" r="12" stroke="currentColor" strokeWidth="2" />
          <path
            d={
              angle === 'left'
                ? 'M32 44L52 22H78L88 44M48 28H72'
                : 'M88 44L68 22H42L32 44M72 28H48'
            }
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {angle === 'odometer' && (
        <>
          <circle cx="48" cy="34" r="16" stroke="currentColor" strokeWidth="2" />
          <path
            d="M48 34L57 24"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect
            x="72"
            y="22"
            width="20"
            height="24"
            rx="3"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path d="M76 38H88" stroke="currentColor" strokeWidth="2" />
        </>
      )}
      {angle === 'tires' && (
        <>
          <circle cx="60" cy="32" r="20" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="60" cy="32" r="10" stroke="currentColor" strokeWidth="2" />
          <path
            d="M60 12V22M60 42V52M40 32H50M70 32H80"
            stroke="currentColor"
            strokeWidth="2"
          />
        </>
      )}
    </svg>
  );
}

export function InspectionView({
  locale,
  bookings,
  motorcycles,
  onSubmitInspection,
  onGoToFleet,
}: InspectionViewProps) {
  const t = UI_COPY[locale];
  const isRtl = locale === 'ar';

  const actionableBookings = bookings.filter(
    (b) => b.status === 'confirmed' || b.status === 'active'
  );

  const [selectedBookingId, setSelectedBookingId] = useState<string>(
    actionableBookings[0]?.id || ''
  );
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineQueue, setOfflineQueue] = useState<QueuedInspection[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as QueuedInspection[]) : [];
    } catch {
      return [];
    }
  });

  const [capturedPhotos, setCapturedPhotos] = useState<
    Partial<Record<InspectionAngle, InspectionPhoto>>
  >({});
  const [odometer, setOdometer] = useState<number>(6840);
  const [fuelLevel, setFuelLevel] = useState<number>(85);
  const [signature, setSignature] = useState<string>('');
  const [damageReported, setDamageReported] = useState<boolean>(false);
  const [damageNotes, setDamageNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedBooking =
    actionableBookings.find((b) => b.id === selectedBookingId) ||
    actionableBookings[0] ||
    null;

  const selectedBike = selectedBooking
    ? motorcycles.find((m) => m.id === selectedBooking.motorcycle_id)
    : null;

  const stage: 'pre_handover' | 'post_return' =
    selectedBooking?.status === 'active' ? 'post_return' : 'pre_handover';

  useEffect(() => {
    if (selectedBooking && selectedBooking.id !== selectedBookingId) {
      setSelectedBookingId(selectedBooking.id);
    }
    if (selectedBike) {
      setOdometer(selectedBike.odometer_km + (stage === 'post_return' ? 18 : 0));
      setFuelLevel(selectedBike.fuel_level_percent);
    }
    if (selectedBooking) {
      setSignature(
        isRtl ? selectedBooking.renter_name_ar : selectedBooking.renter_name_en
      );
    }
    setCapturedPhotos({});
    setDamageReported(false);
    setDamageNotes('');
    setErrorMsg(null);
  }, [selectedBooking?.id]);

  function persistQueue(next: QueuedInspection[]) {
    setOfflineQueue(next);
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  }

  function handleCaptureAngle(angle: InspectionAngle) {
    if (!selectedBooking || !selectedBike) return;
    const now = new Date().toISOString();
    const photo: InspectionPhoto = {
      id: `live_${angle}_${Date.now().toString(36)}`,
      angle,
      source: 'live_camera',
      captured_at: now,
      lat: selectedBike.lat,
      lng: selectedBike.lng,
      booking_id: selectedBooking.id,
      watermark_hash: `MK-${selectedBooking.id.slice(-3)}-${angle.toUpperCase()}`,
    };
    setCapturedPhotos((prev) => ({ ...prev, [angle]: photo }));
    setErrorMsg(null);
  }

  function handleCaptureAllAngles() {
    REQUIRED_INSPECTION_ANGLES.forEach((angle) => handleCaptureAngle(angle));
  }

  const photosList = REQUIRED_INSPECTION_ANGLES.map(
    (angle) => capturedPhotos[angle]
  ).filter((p): p is InspectionPhoto => Boolean(p));

  const capturedCount = photosList.length;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBooking) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const validation = validateInspectionPayload({
      booking_id: selectedBooking.id,
      stage,
      odometer_reading: odometer,
      fuel_level_percent: fuelLevel,
      renter_signature: signature,
      photos: photosList,
    });

    if (!validation.valid) {
      setErrorMsg(isRtl ? validation.message_ar! : validation.message_en!);
      return;
    }

    const payload: Omit<QueuedInspection, 'booking_id' | 'queued_at'> = {
      stage,
      odometer_reading: odometer,
      fuel_level_percent: fuelLevel,
      renter_signature: signature.trim(),
      damage_reported: stage === 'post_return' ? damageReported : false,
      damage_notes: stage === 'post_return' ? damageNotes.trim() : '',
      photos: photosList,
      idempotency_key: `idem_${selectedBooking.id}_${stage}_${Date.now().toString(36)}`,
    };

    if (offlineMode) {
      const queued: QueuedInspection = {
        ...payload,
        booking_id: selectedBooking.id,
        queued_at: new Date().toISOString(),
      };
      persistQueue([queued, ...offlineQueue]);
      setCapturedPhotos({});
      setStatusMsg(
        isRtl
          ? 'تم حفظ تقرير الـ 6 صور محلياً في طابور عدم الاتصال. اضغط "مزامنة الطابور" عند عودة الشبكة.'
          : '6-photo inspection cached locally in Offline Queue. Tap Sync when network returns.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitInspection(selectedBooking.id, payload);
      setCapturedPhotos({});
      setStatusMsg(
        stage === 'pre_handover'
          ? isRtl
            ? 'تم اعتماد التسليم وتحصيل التأمين وتفعيل الرحلة بنجاح.'
            : 'Pre-handover inspection verified, cash deposit held, and trip activated.'
          : isRtl
            ? 'تم إغلاق فحص الإرجاع وتسوية الحسابات المعزولة بنجاح.'
            : 'Post-return inspection completed and isolated ledger settled.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSyncQueue() {
    if (offlineQueue.length === 0) return;
    setSubmitting(true);
    setErrorMsg(null);
    const remaining: QueuedInspection[] = [];
    for (const item of offlineQueue) {
      try {
        await onSubmitInspection(item.booking_id, {
          stage: item.stage,
          odometer_reading: item.odometer_reading,
          fuel_level_percent: item.fuel_level_percent,
          renter_signature: item.renter_signature,
          damage_reported: item.damage_reported,
          damage_notes: item.damage_notes,
          photos: item.photos,
          idempotency_key: item.idempotency_key,
        });
      } catch {
        remaining.push(item);
      }
    }
    persistQueue(remaining);
    setSubmitting(false);
    setStatusMsg(
      remaining.length === 0
        ? isRtl
          ? 'تمت مزامنة جميع تقارير الفحص المحلية مع الخادم بنجاح.'
          : 'All locally cached inspections synced to server.'
        : isRtl
          ? `تبقّى ${remaining.length} تقرير في الطابور المحلي.`
          : `${remaining.length} queued inspection(s) still pending.`
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-10 pb-24 md:pb-16 space-y-6">
      {/* Header + Offline-First Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.inspection.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
            {t.inspection.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setOfflineMode((prev) => !prev)}
            className={`min-h-[44px] px-4 py-2 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold rounded-xl border transition-colors ${
              offlineMode
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            {offlineMode ? (
              <CloudOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Wifi
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>
              {offlineMode ? t.inspection.offlineSaved : t.inspection.onlineSynced}
            </span>
          </button>

          {offlineQueue.length > 0 && (
            <button
              type="button"
              disabled={offlineMode || submitting}
              onClick={handleSyncQueue}
              className="min-h-[44px] px-4 py-2 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl"
            >
              <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {t.inspection.syncQueueBtn} ({offlineQueue.length})
              </span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl px-4 py-3 flex items-center gap-2.5 text-sm text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}

      {actionableBookings.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-4">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            {t.inspection.noBookings}
          </p>
          <button
            type="button"
            onClick={onGoToFleet}
            className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
          >
            {t.inspection.createFirstBooking}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left/Start Column: Booking Selector + Live 6-Angle Camera Grid */}
          <div className="lg:col-span-8 space-y-6">
            {/* Booking Picker */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 flex-1">
                <label
                  htmlFor="inspection-booking-select"
                  className="block text-xs font-semibold text-slate-500 dark:text-slate-400"
                >
                  {t.inspection.selectBooking}
                </label>
                <select
                  id="inspection-booking-select"
                  value={selectedBooking?.id || ''}
                  onChange={(e) => setSelectedBookingId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-medium bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                >
                  {actionableBookings.map((b) => {
                    const bike = motorcycles.find(
                      (m) => m.id === b.motorcycle_id
                    );
                    return (
                      <option key={b.id} value={b.id}>
                        {b.id} — {bike?.brand} {bike?.model} ({bike?.plate_number}) —{' '}
                        {b.status === 'confirmed'
                          ? t.inspection.stagePre
                          : t.inspection.stagePost}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="text-start sm:text-end shrink-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.inspection.angleProgress}
                </p>
                <p className="text-xl font-bold font-mono-num text-teal-700 dark:text-teal-400">
                  {capturedCount} / 6
                </p>
              </div>
            </div>

            {/* 6-Photo Guided Camera Grid */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <ShieldCheck
                    className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t.inspection.galleryDisabledNote}</span>
                </div>
                <button
                  type="button"
                  onClick={handleCaptureAllAngles}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline py-1"
                >
                  {isRtl
                    ? 'التقاط جميع الزوايا الـ 6 (تجريبي)'
                    : 'Capture All 6 Angles (Demo)'}
                </button>
              </div>

              {/* Stepper Bar */}
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-700 dark:bg-teal-500 transition-all duration-200"
                  style={{ width: `${(capturedCount / 6) * 100}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {REQUIRED_INSPECTION_ANGLES.map((angle) => {
                  const photo = capturedPhotos[angle];
                  const isCaptured = Boolean(photo);
                  return (
                    <div
                      key={angle}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                        isCaptured
                          ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/25'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {t.inspection.angles[angle]}
                        </span>
                        {isCaptured && (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </div>

                      <div className="py-2 flex items-center justify-center rounded-lg bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-700">
                        <AngleSilhouette angle={angle} />
                      </div>

                      {isCaptured && photo ? (
                        <div className="space-y-1 text-[11px] font-mono-num text-emerald-800 dark:text-emerald-300">
                          <p>{t.inspection.capturedLabel}</p>
                          <p className="text-slate-500 dark:text-slate-400 truncate">
                            {photo.lat.toFixed(3)}, {photo.lng.toFixed(3)} ·{' '}
                            {photo.watermark_hash}
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCaptureAngle(angle)}
                          className="w-full min-h-[44px] px-3 py-2 inline-flex items-center justify-center gap-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors"
                        >
                          <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{t.inspection.captureBtn}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right/End Column: Telemetry Form & Digital Sign-off */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {stage === 'pre_handover'
                ? t.inspection.stagePre
                : t.inspection.stagePost}
            </h2>

            {selectedBooking && (
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {selectedBooking.id} ·{' '}
                {isRtl
                  ? selectedBooking.renter_name_ar
                  : selectedBooking.renter_name_en}{' '}
                · {selectedBooking.deposit_amount.toLocaleString()} {t.currency}
              </p>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="insp-odometer"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t.inspection.odometerLabel}
              </label>
              <input
                id="insp-odometer"
                type="number"
                min={0}
                value={odometer}
                onChange={(e) => setOdometer(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="insp-fuel"
                className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                <span>{t.inspection.fuelLabel}</span>
                <span className="font-mono-num text-teal-700 dark:text-teal-400">
                  {fuelLevel}%
                </span>
              </label>
              <input
                id="insp-fuel"
                type="range"
                min={0}
                max={100}
                step={5}
                value={fuelLevel}
                onChange={(e) => setFuelLevel(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="insp-signature"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {t.inspection.signatureLabel}
              </label>
              <input
                id="insp-signature"
                type="text"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder={t.inspection.signaturePlaceholder}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            {stage === 'post_return' && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <label className="flex items-start gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={damageReported}
                    onChange={(e) => setDamageReported(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 accent-red-600"
                  />
                  <span>{t.inspection.damageToggle}</span>
                </label>

                {damageReported && (
                  <textarea
                    rows={2}
                    value={damageNotes}
                    onChange={(e) => setDamageNotes(e.target.value)}
                    placeholder={t.inspection.damageNotes}
                    className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                )}
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 text-xs text-red-600 dark:text-red-400">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] px-4 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors"
            >
              {stage === 'pre_handover'
                ? t.inspection.submitHandover
                : t.inspection.submitReturn}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
