import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  UserPlus,
} from 'lucide-react';
import { ASSET_IMAGES } from '../domain/seed';
import type { Motorcycle, User } from '../domain/types';
import type { Locale } from '../i18n/translations';
import { UI_COPY } from '../i18n/translations';

interface MarketplaceViewProps {
  locale: Locale;
  motorcycles: Motorcycle[];
  renters: User[];
  activeRenterId: string;
  onChangeActiveRenter: (id: string) => void;
  onOpenBooking: (bike: Motorcycle) => void;
  onOpenKyc: () => void;
  onGoInspection: () => void;
}

type FleetFilter = 'all' | 'owned' | 'partner' | 'available';

export function MarketplaceView({
  locale,
  motorcycles,
  renters,
  activeRenterId,
  onChangeActiveRenter,
  onOpenBooking,
  onOpenKyc,
  onGoInspection,
}: MarketplaceViewProps) {
  const t = UI_COPY[locale];
  const isRtl = locale === 'ar';
  const [filter, setFilter] = useState<FleetFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeRenter =
    renters.find((u) => u.id === activeRenterId) || renters[0];

  const filteredBikes = useMemo(() => {
    return motorcycles.filter((bike) => {
      if (filter === 'owned' && bike.owner_id !== null) return false;
      if (filter === 'partner' && bike.owner_id === null) return false;
      if (filter === 'available' && bike.status !== 'available') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const searchable = [
          bike.brand,
          bike.model,
          bike.plate_number,
          bike.district_ar,
          bike.district_en,
        ]
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }
      return true;
    });
  }, [motorcycles, filter, searchQuery]);

  const DirectionalArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-14 pb-24 md:pb-16">
      {/* 1. Hero Section — Balanced 2-column items-stretch split + full-width 4-KPI strip below */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Editorial Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 lg:p-10">
            <div className="space-y-5">
              <p className="text-sm font-medium text-teal-700 dark:text-teal-400">
                {t.hero.kicker}
              </p>
              <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.18]">
                {t.hero.title}
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {t.hero.subtitle}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#fleet-catalog"
                className="min-h-[48px] px-6 py-3 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t.hero.primaryCta}</span>
                <DirectionalArrow className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onGoInspection}
                className="min-h-[48px] px-5 py-3 inline-flex items-center justify-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                {t.hero.secondaryCta}
              </button>
            </div>
          </div>

          {/* Dominant 16:9 Visual Anchor */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[260px] sm:min-h-[340px]">
            {!failedImages.hero ? (
              <img
                src={ASSET_IMAGES.hero}
                alt={
                  isRtl
                    ? 'دراجة نارية حديثة من أسطول رينتو على كورنيش المكلا بحضرموت'
                    : 'Modern Rinto commuter motorcycle along the Al Mukalla Corniche in Hadhramaut'
                }
                referrerPolicy="no-referrer"
                onError={() => setFailedImages((p) => ({ ...p, hero: true }))}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-teal-900 to-slate-950 text-white p-8">
                <span className="text-lg font-semibold">
                  {t.brand} — Al Mukalla
                </span>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-6 text-white">
              <p className="text-xs font-medium text-amber-300">
                {isRtl
                  ? 'كورنيش المكلا · تغطية فوة والشرج والديس وخلف'
                  : 'Al-Mukalla Corniche · Fuwwah, Al-Sharj, Al-Dis & Khalaf'}
              </p>
              <p className="mt-1 text-sm sm:text-base font-semibold">
                {isRtl
                  ? 'حماية كاملة للمستأجر والمالك عبر فحص الـ 6 صور والتأمين المسترد'
                  : 'End-to-end protection for renters & owners via 6-photo inspection & GPS'}
              </p>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Proof / Benchmark Strip Below Hero Split */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {t.hero.metrics.map((metric) => (
            <div
              key={metric.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-4"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {metric.label}
              </p>
              <p className="mt-1.5 text-base sm:text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {metric.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Verification Gate Utility Bar (Interactive Renter Selector + KYC Registration) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <label
              htmlFor="active-renter-select"
              className="text-sm font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
            >
              {t.renterBar.actingAs}
            </label>
            <select
              id="active-renter-select"
              value={activeRenter?.id || ''}
              onChange={(e) => onChangeActiveRenter(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {renters.map((r) => (
                <option key={r.id} value={r.id}>
                  {isRtl ? r.full_name : r.full_name_en} (
                  {r.verification_status === 'verified'
                    ? isRtl
                      ? 'موثّق'
                      : 'Verified'
                    : r.verification_status === 'pending'
                      ? isRtl
                        ? 'قيد المراجعة'
                        : 'Pending'
                      : isRtl
                        ? 'مرفوض'
                        : 'Rejected'}
                  )
                </option>
              ))}
            </select>

            {activeRenter && (
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
                {activeRenter.verification_status === 'verified' ? (
                  <>
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {t.renterBar.verified}
                    </span>
                  </>
                ) : (
                  <>
                    <Lock
                      className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-amber-700 dark:text-amber-400">
                      {activeRenter.verification_status === 'pending'
                        ? t.renterBar.pending
                        : t.renterBar.rejected}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenKyc}
            className="min-h-[44px] px-4 py-2 inline-flex items-center justify-center gap-2 text-sm font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/60 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.renterBar.newKycBtn}</span>
          </button>
        </div>
      </section>

      {/* 3. Al Mukalla Motorcycle Marketplace Catalog (Turo / Airbnb Inspired) */}
      <section
        id="fleet-catalog"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              {t.fleet.title}
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
              {t.fleet.subtitle}
            </p>
          </div>

          {/* Search + Interactive Segmented Filter Tabs */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.fleet.searchPlaceholder}
                aria-label={t.fleet.searchPlaceholder}
                className="w-full sm:w-64 min-h-[44px] ps-10 pe-3.5 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div
              role="group"
              aria-label={isRtl ? 'تصفية الأسطول' : 'Filter fleet'}
              className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl overflow-x-auto"
            >
              {(
                [
                  { id: 'all', label: t.fleet.filterAll },
                  { id: 'available', label: t.fleet.filterAvailable },
                  { id: 'owned', label: t.fleet.filterOwned },
                  { id: 'partner', label: t.fleet.filterPartner },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    filter === tab.id
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Empty State */}
        {filteredBikes.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-4">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              {t.fleet.emptyTitle}
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setSearchQuery('');
              }}
              className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
            >
              {t.fleet.emptyAction}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredBikes.map((bike) => {
              const isAvailable = bike.status === 'available';
              const statusText = t.fleet.statusLabels[bike.status];
              const statusColor =
                bike.status === 'available'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : bike.status === 'maintenance'
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-amber-700 dark:text-amber-400';

              return (
                <article
                  key={bike.id}
                  className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col transition-shadow hover:shadow-md"
                >
                  {/* 4:3 Catalog Photography with Zero-Broken-Image Fallback */}
                  <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
                    {!failedImages[bike.id] ? (
                      <img
                        src={bike.image_url}
                        alt={`${bike.brand} ${bike.model} (${bike.year})`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({
                            ...prev,
                            [bike.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-200 to-slate-100 dark:from-slate-800 dark:to-slate-900 text-slate-600 dark:text-slate-300 p-4">
                        <span className="font-bold text-base">
                          {bike.brand} {bike.model}
                        </span>
                        <span className="text-xs font-mono-num mt-1">
                          {bike.plate_number}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Body — Zero-Pill Clean Typography */}
                  <div className="p-5 flex flex-col flex-1 justify-between space-y-4">
                    <div className="space-y-2">
                      {/* Quiet 1-line kicker: Fleet Source · Status */}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500 dark:text-slate-400 truncate">
                          {isRtl ? bike.owner_name_ar : bike.owner_name_en}
                        </span>
                        <span
                          className={`font-semibold whitespace-nowrap shrink-0 ${statusColor}`}
                        >
                          {statusText}
                        </span>
                      </div>

                      {/* Primary Title + Rating */}
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                          {bike.brand} {bike.model}
                        </h3>
                        <div className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 tabular-nums pt-0.5">
                          <Star
                            className="w-3.5 h-3.5 fill-amber-400 text-amber-400"
                            aria-hidden="true"
                          />
                          <span>{bike.rating.toFixed(2)}</span>
                          <span className="text-slate-400">
                            ({bike.trips_count})
                          </span>
                        </div>
                      </div>

                      {/* Clean Unboxed Specs with · separators */}
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {bike.year} · {bike.engine_cc}cc ·{' '}
                        {bike.transmission === 'automatic'
                          ? t.fleet.automatic
                          : t.fleet.manual}{' '}
                        · {bike.plate_number}
                      </p>

                      <p className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <MapPin
                          className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isRtl ? bike.district_ar : bike.district_en}
                        </span>
                      </p>
                    </div>

                    {/* Price & Primary Action Row */}
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-end justify-between gap-3">
                      <div className="tabular-nums">
                        <p className="text-lg font-bold text-slate-900 dark:text-white leading-none">
                          {bike.hourly_rate.toLocaleString()}{' '}
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            {t.currency} / {t.perHour}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {bike.km_rate.toLocaleString()} {t.currency}/
                          {t.perKm} · {t.fleet.depositLabel}:{' '}
                          {bike.deposit_required.toLocaleString()}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!isAvailable}
                        onClick={() => onOpenBooking(bike)}
                        aria-label={`${t.fleet.bookNow} ${bike.brand} ${bike.model}`}
                        className={`min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                          isAvailable
                            ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isAvailable ? t.fleet.bookNow : t.fleet.unavailable}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Editorial 4-Step Rental Trust Protocol */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border-t border-slate-200 dark:border-slate-800 pt-12 space-y-8">
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              className="w-6 h-6 text-teal-700 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              {t.howItWorks.title}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {t.howItWorks.steps.map((step) => (
              <div
                key={step.num}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3"
              >
                <span className="font-mono-num text-sm font-bold text-teal-700 dark:text-teal-400">
                  {step.num}.
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
