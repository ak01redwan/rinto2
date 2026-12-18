import { useState } from 'react';
import { Lock, ShieldAlert, X } from 'lucide-react';
import { calculateRentalQuote } from '../domain/pricing';
import type {
  FulfillmentType,
  Motorcycle,
  PricingMode,
  User,
  VerificationPath,
} from '../domain/types';
import type { Locale } from '../i18n/translations';
import { UI_COPY } from '../i18n/translations';

const MUKALLA_DISTRICTS = [
  { ar: 'كورنيش المكلا', en: 'Al-Mukalla Corniche' },
  { ar: 'الشرج — شارع الستين', en: 'Al-Sharj — 60th Street' },
  { ar: 'فوة — الإنشاءات', en: 'Fuwwah — Al-Inshaat' },
  { ar: 'الديس — جولة الديس', en: 'Al-Dis Roundabout' },
  { ar: 'المكلا القديمة', en: 'Old Al-Mukalla' },
  { ar: 'خلف — الميناء', en: 'Khalaf — Port Road' },
];

interface BookingModalProps {
  locale: Locale;
  bike: Motorcycle | null;
  activeRenter: User | undefined;
  onClose: () => void;
  onOpenKyc: () => void;
  onGoToAdminKyc: () => void;
  onConfirmBooking: (payload: {
    renter_id: string;
    motorcycle_id: string;
    pricing_mode: PricingMode;
    estimated_units: number;
    fulfillment_type: FulfillmentType;
    delivery_district_ar: string;
    delivery_district_en: string;
  }) => Promise<void>;
}

export function BookingModal({
  locale,
  bike,
  activeRenter,
  onClose,
  onOpenKyc,
  onGoToAdminKyc,
  onConfirmBooking,
}: BookingModalProps) {
  const t = UI_COPY[locale];
  const isRtl = locale === 'ar';
  const [pricingMode, setPricingMode] = useState<PricingMode>('hourly');
  const [units, setUnits] = useState<number>(3);
  const [fulfillment, setFulfillment] =
    useState<FulfillmentType>('station_pickup');
  const [districtIdx, setDistrictIdx] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!bike || !activeRenter) return null;

  const isVerified = activeRenter.verification_status === 'verified';
  const quote = calculateRentalQuote({
    motorcycle: bike,
    pricing_mode: pricingMode,
    units,
    fulfillment_type: fulfillment,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!bike || !activeRenter || !isVerified) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const dist = MUKALLA_DISTRICTS[districtIdx] || MUKALLA_DISTRICTS[0];
      await onConfirmBooking({
        renter_id: activeRenter.id,
        motorcycle_id: bike.id,
        pricing_mode: pricingMode,
        estimated_units: units,
        fulfillment_type: fulfillment,
        delivery_district_ar: dist.ar,
        delivery_district_en: dist.en,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Booking error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl">
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="booking-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {t.bookingModal.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {bike.brand} {bike.model} · {bike.plate_number}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.bookingModal.close}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Strict Verification Gate Check */}
          {!isVerified ? (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <Lock
                  className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    {t.bookingModal.gateLockedTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-300 leading-relaxed">
                    {t.bookingModal.gateLockedDesc}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenKyc();
                  }}
                  className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
                >
                  {t.bookingModal.goToKyc}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToAdminKyc();
                  }}
                  className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl"
                >
                  {t.bookingModal.goToAdminApprove}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Pricing Mode Toggle */}
              <div className="space-y-2">
                <span className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {t.bookingModal.pricingMode}
                </span>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setPricingMode('hourly');
                      setUnits(3);
                    }}
                    className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                      pricingMode === 'hourly'
                        ? 'bg-white dark:bg-slate-950 text-teal-700 dark:text-teal-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.bookingModal.hourly} ({bike.hourly_rate.toLocaleString()}{' '}
                    {t.currency})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPricingMode('distance');
                      setUnits(20);
                    }}
                    className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                      pricingMode === 'distance'
                        ? 'bg-white dark:bg-slate-950 text-teal-700 dark:text-teal-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.bookingModal.distance} ({bike.km_rate.toLocaleString()}{' '}
                    {t.currency})
                  </button>
                </div>
              </div>

              {/* Units Input */}
              <div className="space-y-2">
                <label
                  htmlFor="booking-units"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  {pricingMode === 'hourly'
                    ? t.bookingModal.durationHours
                    : t.bookingModal.distanceKm}
                </label>
                <input
                  id="booking-units"
                  type="number"
                  min={1}
                  max={pricingMode === 'hourly' ? 72 : 250}
                  value={units}
                  onChange={(e) => setUnits(Math.max(1, Number(e.target.value)))}
                  className="w-full min-h-[44px] px-4 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              {/* Fulfillment Toggle */}
              <div className="space-y-2">
                <span className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {t.bookingModal.fulfillment}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFulfillment('station_pickup')}
                    className={`min-h-[44px] px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border text-start transition-colors ${
                      fulfillment === 'station_pickup'
                        ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t.bookingModal.stationPickup}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillment('field_delivery')}
                    className={`min-h-[44px] px-3.5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border text-start transition-colors ${
                      fulfillment === 'field_delivery'
                        ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t.bookingModal.fieldDelivery}
                  </button>
                </div>
              </div>

              {fulfillment === 'field_delivery' && (
                <div className="space-y-2">
                  <label
                    htmlFor="booking-district"
                    className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
                  >
                    {t.bookingModal.deliveryDistrict}
                  </label>
                  <select
                    id="booking-district"
                    value={districtIdx}
                    onChange={(e) => setDistrictIdx(Number(e.target.value))}
                    className="w-full min-h-[44px] px-4 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  >
                    {MUKALLA_DISTRICTS.map((d, idx) => (
                      <option key={d.en} value={idx}>
                        {isRtl ? d.ar : d.en}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Transparent Price & Ledger Breakdown */}
              <div className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5 text-sm">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {t.bookingModal.breakdownTitle}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">
                    {t.bookingModal.rentalSubtotal}
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                    {quote.rental_subtotal.toLocaleString()} {t.currency}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">
                    {t.bookingModal.deliveryFee}
                  </span>
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                    {quote.delivery_fee_amount.toLocaleString()} {t.currency}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-300">
                    {t.bookingModal.refundableDeposit}
                  </span>
                  <span className="font-mono-num font-semibold text-teal-700 dark:text-teal-400">
                    {quote.deposit_amount.toLocaleString()} {t.currency}
                  </span>
                </div>

                {bike.owner_id && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                    {t.bookingModal.ownerSplitNote} (
                    {quote.owner_share_amount.toLocaleString()} /{' '}
                    {quote.platform_share_amount.toLocaleString()} {t.currency})
                  </p>
                )}

                <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between font-bold text-base">
                  <span className="text-slate-900 dark:text-white">
                    {t.bookingModal.totalHandover}
                  </span>
                  <span className="font-mono-num text-teal-700 dark:text-teal-400">
                    {quote.total_payable_now.toLocaleString()} {t.currency}
                  </span>
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors"
              >
                {submitting
                  ? t.bookingModal.submitting
                  : t.bookingModal.confirmBtn}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

interface KycModalProps {
  locale: Locale;
  open: boolean;
  onClose: () => void;
  onSubmitKyc: (payload: {
    full_name: string;
    phone: string;
    national_id_number: string;
    license_number: string;
    verification_path: VerificationPath;
    guarantor_name?: string;
    guarantor_phone?: string;
    guarantor_national_id?: string;
    guarantor_relationship?: string;
  }) => Promise<void>;
}

export function KycModal({
  locale,
  open,
  onClose,
  onSubmitKyc,
}: KycModalProps) {
  const t = UI_COPY[locale];
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+967 77');
  const [nationalId, setNationalId] = useState('');
  const [licenseNo, setLicenseNo] = useState('');
  const [path, setPath] = useState<VerificationPath>('known_guarantor');
  const [guarantorName, setGuarantorName] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('+967 77');
  const [guarantorId, setGuarantorId] = useState('');
  const [guarantorRel, setGuarantorRel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (
      !fullName.trim() ||
      !phone.trim() ||
      !nationalId.trim() ||
      !licenseNo.trim()
    ) {
      setError(
        locale === 'ar'
          ? 'يرجى تعبئة جميع الحقول الإلزامية للهوية والرخصة.'
          : 'Please complete all required ID and license fields.'
      );
      return;
    }
    if (
      path === 'known_guarantor' &&
      (!guarantorName.trim() || !guarantorPhone.trim())
    ) {
      setError(
        locale === 'ar'
          ? 'يرجى إدخال اسم ورقم جوال الضامن المعروف.'
          : 'Please enter the known guarantor name and phone number.'
      );
      return;
    }

    setSaving(true);
    try {
      await onSubmitKyc({
        full_name: fullName.trim(),
        phone: phone.trim(),
        national_id_number: nationalId.trim(),
        license_number: licenseNo.trim(),
        verification_path: path,
        guarantor_name: guarantorName.trim(),
        guarantor_phone: guarantorPhone.trim(),
        guarantor_national_id: guarantorId.trim(),
        guarantor_relationship: guarantorRel.trim(),
      });
      setFullName('');
      setNationalId('');
      setLicenseNo('');
      setGuarantorName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'KYC submission failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kyc-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl">
        <div className="sticky top-0 z-10 bg-white dark:bg-slate-900 px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2
              id="kyc-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {t.kycModal.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.kycModal.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.bookingModal.close}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label
                htmlFor="kyc-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.kycModal.fullName}
              </label>
              <input
                id="kyc-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="kyc-phone"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.kycModal.phone}
              </label>
              <input
                id="kyc-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-start"
              />
            </div>

            <div>
              <label
                htmlFor="kyc-id"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.kycModal.nationalId}
              </label>
              <input
                id="kyc-id"
                type="text"
                dir="ltr"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                placeholder="YE-HD-0948211"
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-start"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="kyc-license"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.kycModal.licenseNo}
              </label>
              <input
                id="kyc-license"
                type="text"
                dir="ltr"
                value={licenseNo}
                onChange={(e) => setLicenseNo(e.target.value)}
                placeholder="LIC-MK-55120"
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-start"
              />
            </div>
          </div>

          {/* Verification Path Selector */}
          <div className="space-y-2 pt-1">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.kycModal.pathLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPath('known_guarantor')}
                className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                  path === 'known_guarantor'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.kycModal.pathGuarantor}
              </button>
              <button
                type="button"
                onClick={() => setPath('admin_evaluation')}
                className={`min-h-[44px] px-3 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                  path === 'admin_evaluation'
                    ? 'border-teal-700 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.kycModal.pathAdmin}
              </button>
            </div>
          </div>

          {path === 'known_guarantor' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div>
                <label
                  htmlFor="gua-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t.kycModal.guarantorName}
                </label>
                <input
                  id="gua-name"
                  type="text"
                  value={guarantorName}
                  onChange={(e) => setGuarantorName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="gua-phone"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t.kycModal.guarantorPhone}
                </label>
                <input
                  id="gua-phone"
                  type="tel"
                  dir="ltr"
                  value={guarantorPhone}
                  onChange={(e) => setGuarantorPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-start"
                />
              </div>
              <div>
                <label
                  htmlFor="gua-id"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t.kycModal.guarantorId}
                </label>
                <input
                  id="gua-id"
                  type="text"
                  dir="ltr"
                  value={guarantorId}
                  onChange={(e) => setGuarantorId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-start"
                />
              </div>
              <div>
                <label
                  htmlFor="gua-rel"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t.kycModal.guarantorRel}
                </label>
                <input
                  id="gua-rel"
                  type="text"
                  value={guarantorRel}
                  onChange={(e) => setGuarantorRel(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors"
          >
            {t.kycModal.submit}
          </button>
        </form>
      </div>
    </div>
  );
}
