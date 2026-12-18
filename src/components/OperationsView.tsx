import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type {
  FaultClassification,
  RintoPlatformState,
  VerificationStatus,
} from '../domain/types';
import type { Locale } from '../i18n/translations';
import { UI_COPY } from '../i18n/translations';

export type OpsSubTab = 'geofence' | 'kyc' | 'ledger' | 'workshop';

interface OperationsViewProps {
  locale: Locale;
  state: RintoPlatformState;
  initialSubTab?: OpsSubTab;
  onVerifyUser: (userId: string, status: VerificationStatus) => Promise<void>;
  onSimulateGps: (payload: {
    motorcycle_id: string;
    lat: number;
    lng: number;
    district_label_ar: string;
    district_label_en: string;
  }) => Promise<void>;
  onSubmitWorkshopTicket: (payload: {
    booking_id: string;
    motorcycle_id: string;
    classification: FaultClassification;
    repair_cost: number;
    notes_ar: string;
    notes_en: string;
  }) => Promise<void>;
}

// Map lat/lng around Al Mukalla into an SVG viewport (600x340)
function projectMukallaCoord(lat: number, lng: number) {
  const minLng = 49.0;
  const maxLng = 49.3;
  const minLat = 14.47;
  const maxLat = 14.63;
  const x = ((lng - minLng) / (maxLng - minLng)) * 560 + 20;
  const y = 320 - ((lat - minLat) / (maxLat - minLat)) * 290;
  return {
    x: Math.max(24, Math.min(576, x)),
    y: Math.max(24, Math.min(316, y)),
  };
}

export function OperationsView({
  locale,
  state,
  initialSubTab = 'geofence',
  onVerifyUser,
  onSimulateGps,
  onSubmitWorkshopTicket,
}: OperationsViewProps) {
  const t = UI_COPY[locale];
  const isRtl = locale === 'ar';
  const [subTab, setSubTab] = useState<OpsSubTab>(initialSubTab);

  // Workshop form state
  const [wsBikeId, setWsBikeId] = useState(state.motorcycles[0]?.id || '');
  const [wsClassification, setWsClassification] =
    useState<FaultClassification>('misuse');
  const [wsRepairCost, setWsRepairCost] = useState<number>(36000);
  const [wsNotes, setWsNotes] = useState<string>('');
  const [wsSubmitting, setWsSubmitting] = useState(false);

  const { risk_metrics } = state;
  const renters = state.users.filter((u) => u.role === 'renter');
  const trackedBike =
    state.motorcycles.find((m) => m.id === 'moto_own_04') ||
    state.motorcycles[0];

  const polygonPoints = state.geofence_zone.polygon
    .map((p) => {
      const pt = projectMukallaCoord(p.lat, p.lng);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const riskBarWidth = Math.min(100, (risk_metrics.misuse_ratio_percent / 25) * 100);
  const riskStatusConfig =
    risk_metrics.status === 'critical_20'
      ? {
          label: t.operations.riskRed,
          textClass: 'text-red-700 dark:text-red-400',
          barClass: 'bg-red-600',
          borderClass: 'border-red-300 dark:border-red-800',
          Icon: AlertOctagon,
        }
      : risk_metrics.status === 'warning_15'
        ? {
            label: t.operations.riskAmber,
            textClass: 'text-amber-700 dark:text-amber-400',
            barClass: 'bg-amber-500',
            borderClass: 'border-amber-300 dark:border-amber-800',
            Icon: AlertTriangle,
          }
        : {
            label: t.operations.riskSafe,
            textClass: 'text-emerald-700 dark:text-emerald-400',
            barClass: 'bg-emerald-600',
            borderClass: 'border-slate-200 dark:border-slate-800',
            Icon: CheckCircle2,
          };

  const RiskIcon = riskStatusConfig.Icon;

  async function handleWorkshopSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!wsBikeId || wsRepairCost <= 0) return;
    setWsSubmitting(true);
    try {
      const matchingBooking = state.bookings.find(
        (b) => b.motorcycle_id === wsBikeId
      );
      await onSubmitWorkshopTicket({
        booking_id: matchingBooking?.id || state.bookings[0]?.id || 'bk_2026_103',
        motorcycle_id: wsBikeId,
        classification: wsClassification,
        repair_cost: wsRepairCost,
        notes_ar: wsNotes.trim(),
        notes_en: wsNotes.trim(),
      });
      setWsNotes('');
    } finally {
      setWsSubmitting(false);
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-10 pb-24 md:pb-16 space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t.operations.title}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-3xl">
          {t.operations.subtitle}
        </p>
      </div>

      {/* Persistent 20% Misuse Risk Cap Guardrail Banner */}
      <div
        className={`bg-white dark:bg-slate-900 border ${riskStatusConfig.borderClass} rounded-2xl p-5 space-y-4`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RiskIcon
              className={`w-5 h-5 shrink-0 ${riskStatusConfig.textClass}`}
              aria-hidden="true"
            />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {t.operations.riskMonitorTitle}
            </h2>
          </div>
          <span
            className={`text-xs sm:text-sm font-bold ${riskStatusConfig.textClass}`}
          >
            {riskStatusConfig.label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm tabular-nums">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.operations.totalRevenue}
            </p>
            <p className="mt-1 text-lg font-bold font-mono-num text-slate-900 dark:text-white">
              {risk_metrics.total_rental_revenue.toLocaleString()} {t.currency}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.operations.unrecoveredMisuse}
            </p>
            <p className="mt-1 text-lg font-bold font-mono-num text-slate-900 dark:text-white">
              {risk_metrics.unrecovered_misuse_cost.toLocaleString()}{' '}
              {t.currency}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.operations.misuseRatio}
            </p>
            <p
              className={`mt-1 text-lg font-bold font-mono-num ${riskStatusConfig.textClass}`}
            >
              {risk_metrics.misuse_ratio_percent.toFixed(1)}%
            </p>
          </div>
        </div>

        {/* Visual Threshold Gauge (LTR scale: 15% Amber mark at 60%, 20% Red mark at 80% of 25% scale) */}
        <div dir="ltr" className="space-y-2">
          <div className="relative h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full ${riskStatusConfig.barClass} transition-all duration-200`}
              style={{ width: `${riskBarWidth}%` }}
            />
            <div
              title="15%"
              className="absolute top-0 bottom-0 left-[60%] w-0.5 bg-amber-500"
            />
            <div
              title="20%"
              className="absolute top-0 bottom-0 left-[80%] w-0.5 bg-red-600"
            />
          </div>
          <div className="relative h-4 text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
            <span className="absolute left-0">0%</span>
            <span className="absolute left-[60%] -translate-x-1/2 text-amber-700 dark:text-amber-400 whitespace-nowrap">
              {isRtl ? '15% تحذير' : '15% Warn'}
            </span>
            <span className="absolute left-[80%] -translate-x-1/2 text-red-600 dark:text-red-400 whitespace-nowrap">
              {isRtl ? '20% سقف' : '20% Cap'}
            </span>
            <span className="absolute right-0">25%</span>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div
        role="tablist"
        aria-label={isRtl ? 'أقسام مركز العمليات' : 'Operations sections'}
        className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto"
      >
        {(
          [
            { id: 'geofence', label: t.operations.tabs.geofence },
            { id: 'kyc', label: t.operations.tabs.kyc },
            { id: 'ledger', label: t.operations.tabs.ledger },
            { id: 'workshop', label: t.operations.tabs.workshop },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={subTab === tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              subTab === tab.id
                ? 'bg-white dark:bg-slate-950 text-teal-700 dark:text-teal-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: LIVE AL MUKALLA GPS GEOFENCE MAP */}
      {subTab === 'geofence' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {t.operations.geofenceTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isRtl
                    ? state.geofence_zone.name_ar
                    : state.geofence_zone.name_en}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    trackedBike &&
                    onSimulateGps({
                      motorcycle_id: trackedBike.id,
                      lat: 14.612,
                      lng: 49.265,
                      district_label_ar: 'خارج نطاق المكلا — طريق الشحر',
                      district_label_en: 'Outside Al Mukalla — Ash-Shihr Highway',
                    })
                  }
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl whitespace-nowrap"
                >
                  {t.operations.simulateBreachBtn}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    trackedBike &&
                    onSimulateGps({
                      motorcycle_id: trackedBike.id,
                      lat: 14.534,
                      lng: 49.128,
                      district_label_ar: 'كورنيش المكلا (داخل النطاق)',
                      district_label_en: 'Al-Mukalla Corniche (Inside Zone)',
                    })
                  }
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl whitespace-nowrap"
                >
                  {t.operations.returnInsideBtn}
                </button>
              </div>
            </div>

            {/* Interactive Geographic SVG Map of Al Mukalla */}
            <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950">
              <svg
                viewBox="0 0 600 340"
                role="img"
                aria-label={t.operations.geofenceTitle}
                className="w-full h-auto block"
              >
                {/* Land & Arabian Sea Coastline */}
                <rect width="600" height="340" fill="#0F172A" />
                <path
                  d="M0 245 Q150 265 290 250 T600 225 L600 340 L0 340 Z"
                  fill="#0C4A6E"
                  opacity="0.55"
                />
                <text
                  x="300"
                  y="312"
                  textAnchor="middle"
                  fill="#7DD3FC"
                  fontSize="11"
                  fontFamily="IBM Plex Sans Arabic, Plus Jakarta Sans, sans-serif"
                >
                  {isRtl ? 'البحر العربي — ساحل المكلا' : 'Arabian Sea — Al Mukalla Coast'}
                </text>

                {/* Approved Al Mukalla Geofence Polygon */}
                <polygon
                  points={polygonPoints}
                  fill="rgba(15, 118, 110, 0.22)"
                  stroke="#14B8A6"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />

                {/* Key District Reference Labels positioned cleanly away from pins */}
                <text x="86" y="168" fill="#94A3B8" fontSize="10" fontWeight="600">
                  {isRtl ? 'فوة' : 'Fuwwah'}
                </text>
                <text x="198" y="138" fill="#94A3B8" fontSize="10" fontWeight="600">
                  {isRtl ? 'الشرج' : 'Al-Sharj'}
                </text>
                <text x="276" y="106" fill="#94A3B8" fontSize="10" fontWeight="600">
                  {isRtl ? 'الديس' : 'Al-Dis'}
                </text>
                <text x="394" y="158" fill="#94A3B8" fontSize="10" fontWeight="600">
                  {isRtl ? 'خلف' : 'Khalaf'}
                </text>
                <text
                  x="512"
                  y="112"
                  fill="#FCA5A5"
                  fontSize="10"
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {isRtl ? 'طريق الشحر (خارج السياج)' : 'Ash-Shihr Rd (Outside)'}
                </text>

                {/* Live Motorcycle Markers with crisp non-overlapping plate badges */}
                {state.motorcycles.map((bike, idx) => {
                  const pt = projectMukallaCoord(bike.lat, bike.lng);
                  const isOut = bike.lng > 49.19 || bike.lat > 14.585;
                  const fill = isOut
                    ? '#EF4444'
                    : bike.status === 'in_trip'
                      ? '#F59E0B'
                      : '#10B981';
                  const labelOffsetY = idx % 2 === 0 ? -18 : 14;

                  return (
                    <g key={bike.id}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isOut ? 8 : 5.5}
                        fill={fill}
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                      />
                      <rect
                        x={pt.x - 24}
                        y={pt.y + labelOffsetY - 8}
                        width="48"
                        height="13"
                        rx="3"
                        fill="#0F172A"
                        fillOpacity="0.88"
                      />
                      <text
                        x={pt.x}
                        y={pt.y + labelOffsetY + 1.5}
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="8.5"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {bike.plate_number}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Traccar GPS Alert Feed */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.operations.alertsTitle}
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.gps_alerts.map((alert) => {
                const bike = state.motorcycles.find(
                  (m) => m.id === alert.motorcycle_id
                );
                const isBreach = alert.alert_type === 'geofence_exit';
                return (
                  <div key={alert.id} className="py-3.5 first:pt-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`font-bold flex items-center gap-1.5 ${
                          isBreach
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{alert.alert_type}</span>
                      </span>
                      <span className="font-mono-num text-slate-500">
                        {bike?.plate_number}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>
                        {isRtl
                          ? alert.district_label_ar
                          : alert.district_label_en}
                      </span>
                    </p>
                    <p className="text-[11px] font-mono-num text-slate-400">
                      {alert.lat.toFixed(3)}, {alert.lng.toFixed(3)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: KYC VERIFICATION QUEUE */}
      {subTab === 'kyc' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.operations.kycTitle}
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {renters.map((renter) => (
              <div
                key={renter.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {isRtl ? renter.full_name : renter.full_name_en}
                    </h3>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span
                      className={`text-xs font-semibold ${
                        renter.verification_status === 'verified'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : renter.verification_status === 'rejected'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {renter.verification_status}
                    </span>
                  </div>
                  <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                    {renter.phone} · ID: {renter.national_id_number} · LIC:{' '}
                    {renter.license_number}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {renter.guarantor
                      ? `${isRtl ? 'الضامن' : 'Guarantor'}: ${renter.guarantor.full_name} (${renter.guarantor.phone})`
                      : isRtl
                        ? 'مسار التقييم المباشر من الإدارة'
                        : 'Direct Admin Evaluation path'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {renter.verification_status !== 'verified' && (
                    <button
                      type="button"
                      onClick={() => onVerifyUser(renter.id, 'verified')}
                      aria-label={`${t.operations.approveBtn} ${renter.full_name_en}`}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl whitespace-nowrap"
                    >
                      {t.operations.approveBtn}
                    </button>
                  )}
                  {renter.verification_status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => onVerifyUser(renter.id, 'rejected')}
                      aria-label={`${t.operations.rejectBtn} ${renter.full_name_en}`}
                      className="min-h-[44px] px-4 py-2 text-xs font-semibold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-xl whitespace-nowrap"
                    >
                      {t.operations.rejectBtn}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ISOLATED DOUBLE-ENTRY LEDGER */}
      {subTab === 'ledger' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.ledger_accounts
              .filter((a) => a.account_type !== 'cash_clearing')
              .map((acc) => (
                <div
                  key={acc.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5"
                >
                  <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                    {acc.account_type}
                  </p>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                    {isRtl ? acc.label_ar : acc.label_en}
                  </h3>
                  <p className="mt-3 text-xl font-bold font-mono-num text-teal-700 dark:text-teal-400">
                    {acc.balance.toLocaleString()} {t.currency}
                  </p>
                </div>
              ))}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {t.operations.ledgerEntriesTitle}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 text-start font-semibold">
                      {isRtl ? 'المرجع' : 'Ref'}
                    </th>
                    <th className="py-3 px-4 text-start font-semibold">
                      {isRtl ? 'النوع' : 'Type'}
                    </th>
                    <th className="py-3 px-4 text-start font-semibold">
                      {isRtl ? 'البيان' : 'Description'}
                    </th>
                    <th className="py-3 px-4 text-end font-semibold">
                      {isRtl ? 'المبلغ' : 'Amount'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {state.ledger_entries.slice(0, 10).map((entry) => (
                    <tr
                      key={entry.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-500">
                        {entry.reference_id}
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs text-slate-700 dark:text-slate-300">
                        {entry.reference_type}
                      </td>
                      <td className="py-3 px-4 text-xs sm:text-sm text-slate-800 dark:text-slate-200">
                        {isRtl ? entry.description_ar : entry.description_en}
                      </td>
                      <td className="py-3 px-4 text-end font-mono-num font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {entry.amount.toLocaleString()} {t.currency}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: CERTIFIED WORKSHOP PORTAL + AUDIT LOG */}
      {subTab === 'workshop' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleWorkshopSubmit}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wrench
                className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0"
                aria-hidden="true"
              />
              <span>{t.operations.workshopFormTitle}</span>
            </h2>

            <div>
              <label
                htmlFor="ws-bike"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.operations.selectBike}
              </label>
              <select
                id="ws-bike"
                value={wsBikeId}
                onChange={(e) => setWsBikeId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              >
                {state.motorcycles.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.brand} {m.model} ({m.plate_number})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setWsClassification('normal_wear')}
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-xs font-semibold rounded-xl border text-start transition-colors ${
                  wsClassification === 'normal_wear'
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {t.operations.normalWear}
              </button>
              <button
                type="button"
                onClick={() => setWsClassification('misuse')}
                className={`w-full min-h-[44px] px-3.5 py-2.5 text-xs font-semibold rounded-xl border text-start transition-colors ${
                  wsClassification === 'misuse'
                    ? 'border-red-600 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {t.operations.misuse}
              </button>
            </div>

            <div>
              <label
                htmlFor="ws-cost"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.operations.repairCost}
              </label>
              <input
                id="ws-cost"
                type="number"
                min={500}
                step={500}
                value={wsRepairCost}
                onChange={(e) => setWsRepairCost(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="ws-notes"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.operations.diagnosisNotes}
              </label>
              <textarea
                id="ws-notes"
                rows={2}
                value={wsNotes}
                onChange={(e) => setWsNotes(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={wsSubmitting}
              className="w-full min-h-[48px] px-4 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors"
            >
              {t.operations.submitTicket}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-6">
            {/* Workshop Tickets History */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {t.operations.workshopTitle}
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.workshop_tickets.map((ticket) => (
                  <div key={ticket.id} className="p-5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                        {ticket.invoice_code} · {ticket.booking_id}
                      </span>
                      <span
                        className={`font-bold ${
                          ticket.classification === 'misuse'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {ticket.classification === 'misuse'
                          ? isRtl
                            ? 'سوء استخدام'
                            : 'Misuse'
                          : isRtl
                            ? 'استهلاك طبيعي'
                            : 'Normal Wear'}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {isRtl ? ticket.notes_ar : ticket.notes_en}
                    </p>
                    <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      {isRtl ? 'التكلفة' : 'Cost'}:{' '}
                      {ticket.repair_cost.toLocaleString()} {t.currency} ·{' '}
                      {isRtl ? 'خصم التأمين' : 'Deposit Deducted'}:{' '}
                      {ticket.deposit_deducted.toLocaleString()} {t.currency} ·{' '}
                      {isRtl ? 'تصعيد للضامن' : 'Guarantor Due'}:{' '}
                      {ticket.guarantor_balance_due.toLocaleString()}{' '}
                      {t.currency}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Immutable Audit Log */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {t.operations.auditTitle}
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {state.audit_logs.slice(0, 8).map((log) => (
                  <div key={log.id} className="px-6 py-3.5 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-num font-semibold text-teal-700 dark:text-teal-400">
                        {log.action}
                      </span>
                      <span className="text-slate-400 font-mono-num">
                        {log.actor_name}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      {isRtl ? log.summary_ar : log.summary_en}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
