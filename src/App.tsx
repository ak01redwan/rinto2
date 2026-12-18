import { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { BookingModal, KycModal } from './components/BookingAndKycModals';
import { InspectionView } from './components/InspectionView';
import { MarketplaceView } from './components/MarketplaceView';
import { Navbar, type ActiveTab } from './components/Navbar';
import { OperationsView, type OpsSubTab } from './components/OperationsView';
import { OwnerPortalView } from './components/OwnerPortalView';
import type {
  FaultClassification,
  FulfillmentType,
  InspectionPhoto,
  Motorcycle,
  PricingMode,
  RintoPlatformState,
  VerificationPath,
  VerificationStatus,
} from './domain/types';
import { SEO_META, UI_COPY, type Locale } from './i18n/translations';

export default function App() {
  const [locale, setLocale] = useState<Locale>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('lang') === 'en') return 'en';
    const saved = localStorage.getItem('rinto_locale');
    return saved === 'en' ? 'en' : 'ar';
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('rinto_theme') === 'dark';
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('marketplace');
  const [opsSubTab, setOpsSubTab] = useState<OpsSubTab>('geofence');
  const [platformState, setPlatformState] =
    useState<RintoPlatformState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRenterId, setActiveRenterId] = useState<string>(
    'usr_renter_verified_1'
  );
  const [bookingBike, setBookingBike] = useState<Motorcycle | null>(null);
  const [kycOpen, setKycOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    variant: 'success' | 'alert';
  } | null>(null);

  function selectTab(tab: ActiveTab) {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // Sync HTML lang, dir, SEO <title>, <meta description>, and OpenGraph tags dynamically
  useEffect(() => {
    const html = document.documentElement;
    html.lang = locale;
    html.dir = locale === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('rinto_locale', locale);

    const seo = SEO_META[locale];
    document.title = seo.title;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    setMeta('meta[name="description"]', seo.description);
    setMeta('meta[property="og:title"]', seo.title);
    setMeta('meta[property="og:description"]', seo.description);
    setMeta('meta[property="og:locale"]', seo.ogLocale);
    setMeta('meta[name="twitter:title"]', seo.title);
    setMeta('meta[name="twitter:description"]', seo.description);
  }, [locale]);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('rinto_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Bootstrap platform data from Express REST API v1
  useEffect(() => {
    let active = true;
    fetch('/api/v1/bootstrap')
      .then((res) => res.json())
      .then((data: RintoPlatformState) => {
        if (active) {
          setPlatformState(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function notify(message: string, variant: 'success' | 'alert' = 'success') {
    setToast({ message, variant });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4000);
  }

  async function handleConfirmBooking(payload: {
    renter_id: string;
    motorcycle_id: string;
    pricing_mode: PricingMode;
    estimated_units: number;
    fulfillment_type: FulfillmentType;
    delivery_district_ar: string;
    delivery_district_en: string;
  }) {
    const res = await fetch('/api/v1/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        locale === 'ar'
          ? data.message_ar || 'فشل إنشاء الحجز'
          : data.message_en || 'Booking failed'
      );
    }
    setPlatformState(data.state);
    notify(
      locale === 'ar'
        ? `تم تأكيد الحجز ${data.booking.id} وإرساله لفحص الـ 6 صور.`
        : `Booking ${data.booking.id} confirmed and queued for 6-photo inspection.`
    );
  }

  async function handleSubmitKyc(payload: {
    full_name: string;
    phone: string;
    national_id_number: string;
    license_number: string;
    verification_path: VerificationPath;
    guarantor_name?: string;
    guarantor_phone?: string;
    guarantor_national_id?: string;
    guarantor_relationship?: string;
  }) {
    const res = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        locale === 'ar'
          ? data.message_ar || 'تعذر إرسال طلب التوثيق'
          : data.message_en || 'KYC registration failed'
      );
    }
    setPlatformState(data.state);
    setActiveRenterId(data.user.id);
    notify(UI_COPY[locale].kycModal.success);
  }

  async function handleSubmitInspection(
    bookingId: string,
    payload: {
      stage: 'pre_handover' | 'post_return';
      odometer_reading: number;
      fuel_level_percent: number;
      renter_signature: string;
      damage_reported: boolean;
      damage_notes: string;
      photos: InspectionPhoto[];
      idempotency_key: string;
    }
  ) {
    const res = await fetch(`/api/v1/bookings/${bookingId}/inspections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        locale === 'ar'
          ? data.message_ar || 'تعذر حفظ الفحص'
          : data.message_en || 'Inspection failed'
      );
    }
    setPlatformState(data.state);
  }

  async function handleVerifyUser(
    userId: string,
    verification_status: VerificationStatus
  ) {
    const res = await fetch(`/api/v1/admin/users/${userId}/verify`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verification_status }),
    });
    const data = await res.json();
    if (res.ok) {
      setPlatformState(data.state);
      notify(
        locale === 'ar'
          ? verification_status === 'verified'
            ? 'تم اعتماد المستأجر وفتح صلاحية الحجز وتوثيق العملية في سجل التدقيق.'
            : 'تم رفض طلب التوثيق وتسجيل العملية في سجل التدقيق.'
          : verification_status === 'verified'
            ? 'Renter verified, booking unlocked, and logged in Audit Trail.'
            : 'Renter KYC rejected and recorded in Audit Trail.'
      );
    }
  }

  async function handleSimulateGps(payload: {
    motorcycle_id: string;
    lat: number;
    lng: number;
    district_label_ar: string;
    district_label_en: string;
  }) {
    const res = await fetch('/api/v1/webhooks/gps/traccar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok) {
      setPlatformState(data.state);
      notify(
        data.alert_triggered
          ? locale === 'ar'
            ? 'تنبيه حرج: تم رصد خروج الدراجة عن السياج الجغرافي لمدينة المكلا!'
            : 'Critical Alert: Motorcycle exited Al Mukalla geofence boundary!'
          : locale === 'ar'
            ? 'تم تحديث موقع الدراجة داخل نطاق كورنيش المكلا.'
            : 'Motorcycle GPS updated inside Al Mukalla Corniche zone.',
        data.alert_triggered ? 'alert' : 'success'
      );
    }
  }

  async function handleSubmitWorkshopTicket(payload: {
    booking_id: string;
    motorcycle_id: string;
    classification: FaultClassification;
    repair_cost: number;
    notes_ar: string;
    notes_en: string;
  }) {
    const res = await fetch('/api/v1/workshop/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok) {
      setPlatformState(data.state);
      notify(
        locale === 'ar'
          ? `تم تسجيل فاتورة الورشة ${data.ticket.invoice_code} وتحديث نسبة المخاطر.`
          : `Logged workshop invoice ${data.ticket.invoice_code} and updated risk metrics.`
      );
    }
  }

  async function handleListMotorcycle(payload: {
    owner_name: string;
    brand: string;
    model: string;
    plate_number: string;
    hourly_rate: number;
    km_rate: number;
    district_ar: string;
    district_en: string;
    transmission: 'automatic' | 'manual';
  }) {
    const res = await fetch('/api/v1/owner/motorcycles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        locale === 'ar'
          ? data.message_ar || 'فشل إدراج الدراجة'
          : data.message_en || 'Failed to list motorcycle'
      );
    }
    setPlatformState(data.state);
  }

  const renters =
    platformState?.users.filter((u) => u.role === 'renter') || [];
  const activeRenter =
    renters.find((u) => u.id === activeRenterId) || renters[0];
  const pendingKycCount = renters.filter(
    (u) => u.verification_status === 'pending'
  ).length;
  const activeAlertCount =
    platformState?.gps_alerts.filter((a) => !a.resolved_at).length || 0;

  const t = UI_COPY[locale];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        activeTab={activeTab}
        onSelectTab={selectTab}
        onQuickBook={() => {
          selectTab('marketplace');
          const firstAvail = platformState?.motorcycles.find(
            (m) => m.status === 'available'
          );
          if (firstAvail) setBookingBike(firstAvail);
        }}
        pendingKycCount={pendingKycCount}
        activeAlertCount={activeAlertCount}
      />

      {/* Live Action Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-20 end-4 z-50 max-w-sm bg-slate-900 dark:bg-slate-800 text-white border rounded-xl px-4 py-3 shadow-lg flex items-center gap-2.5 text-xs sm:text-sm ${
            toast.variant === 'alert'
              ? 'border-red-500/80'
              : 'border-slate-700'
          }`}
        >
          {toast.variant === 'alert' ? (
            <ShieldAlert
              className="w-4 h-4 text-red-400 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="w-4 h-4 text-emerald-400 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      <main className="flex-1">
        {loading || !platformState ? (
          /* Shimmer Skeleton Loader per Rinto UX Checklist */
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-6 animate-pulse">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6 h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
              <div className="lg:col-span-6 h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
              <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
              <div className="h-72 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'marketplace' && (
              <MarketplaceView
                locale={locale}
                motorcycles={platformState.motorcycles}
                renters={renters}
                activeRenterId={activeRenter?.id || ''}
                onChangeActiveRenter={setActiveRenterId}
                onOpenBooking={(bike) => setBookingBike(bike)}
                onOpenKyc={() => setKycOpen(true)}
                onGoInspection={() => selectTab('inspection')}
              />
            )}

            {activeTab === 'inspection' && (
              <InspectionView
                locale={locale}
                bookings={platformState.bookings}
                motorcycles={platformState.motorcycles}
                onSubmitInspection={handleSubmitInspection}
                onGoToFleet={() => selectTab('marketplace')}
              />
            )}

            {activeTab === 'owners' && (
              <OwnerPortalView
                locale={locale}
                motorcycles={platformState.motorcycles}
                ledgerAccounts={platformState.ledger_accounts}
                onListMotorcycle={handleListMotorcycle}
              />
            )}

            {activeTab === 'operations' && (
              <OperationsView
                locale={locale}
                state={platformState}
                initialSubTab={opsSubTab}
                onVerifyUser={handleVerifyUser}
                onSimulateGps={handleSimulateGps}
                onSubmitWorkshopTicket={handleSubmitWorkshopTicket}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="space-y-1">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              {t.footer.tagline}
            </p>
            <p>{t.footer.developedBy}</p>
          </div>
          <p>{t.footer.rights}</p>
        </div>
      </footer>

      <BookingModal
        locale={locale}
        bike={bookingBike}
        activeRenter={activeRenter}
        onClose={() => setBookingBike(null)}
        onOpenKyc={() => setKycOpen(true)}
        onGoToAdminKyc={() => {
          setOpsSubTab('kyc');
          selectTab('operations');
        }}
        onConfirmBooking={handleConfirmBooking}
      />

      <KycModal
        locale={locale}
        open={kycOpen}
        onClose={() => setKycOpen(false)}
        onSubmitKyc={handleSubmitKyc}
      />
    </div>
  );
}
