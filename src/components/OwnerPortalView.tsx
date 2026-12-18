import { useState } from 'react';
import { CheckCircle2, PlusCircle } from 'lucide-react';
import type { LedgerAccount, Motorcycle } from '../domain/types';
import type { Locale } from '../i18n/translations';
import { UI_COPY } from '../i18n/translations';

interface OwnerPortalViewProps {
  locale: Locale;
  motorcycles: Motorcycle[];
  ledgerAccounts: LedgerAccount[];
  onListMotorcycle: (payload: {
    owner_name: string;
    brand: string;
    model: string;
    plate_number: string;
    hourly_rate: number;
    km_rate: number;
    district_ar: string;
    district_en: string;
    transmission: 'automatic' | 'manual';
  }) => Promise<void>;
}

export function OwnerPortalView({
  locale,
  motorcycles,
  ledgerAccounts,
  onListMotorcycle,
}: OwnerPortalViewProps) {
  const t = UI_COPY[locale];
  const isRtl = locale === 'ar';

  const partnerBikes = motorcycles.filter((m) => m.owner_id !== null);
  const ownerPayable =
    ledgerAccounts.find((a) => a.account_type === 'owner_payable')?.balance ?? 0;
  const platformComm =
    ledgerAccounts.find((a) => a.account_type === 'platform_commission')
      ?.balance ?? 0;

  const [ownerName, setOwnerName] = useState(
    isRtl ? 'م. ناصر علي العمودي' : 'Eng. Nasser Ali Al-Amoudi'
  );
  const [brand, setBrand] = useState('Honda');
  const [model, setModel] = useState('Click 160i');
  const [plate, setPlate] = useState('HD-8810');
  const [hourlyRate, setHourlyRate] = useState(1150);
  const [kmRate, setKmRate] = useState(135);
  const [district, setDistrict] = useState(
    isRtl ? 'الشرج — شارع الستين' : 'Al-Sharj — 60th Street'
  );
  const [transmission, setTransmission] = useState<'automatic' | 'manual'>(
    'automatic'
  );
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!brand.trim() || !model.trim() || !plate.trim()) {
      setErrorMsg(
        isRtl
          ? 'يرجى إدخال الشركة والموديل ورقم اللوحة.'
          : 'Please fill in brand, model, and plate number.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onListMotorcycle({
        owner_name: ownerName.trim(),
        brand: brand.trim(),
        model: model.trim(),
        plate_number: plate.trim(),
        hourly_rate: hourlyRate,
        km_rate: kmRate,
        district_ar: district.trim(),
        district_en: district.trim(),
        transmission,
      });
      setPlate(`HD-${Math.floor(8000 + Math.random() * 1900)}`);
      setSuccessMsg(t.owners.listedSuccess);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to list bike');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-10 pb-24 md:pb-16 space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t.owners.title}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
          {t.owners.subtitle}
        </p>
      </div>

      {/* 3-Column Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.owners.earningsCard}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono-num text-teal-700 dark:text-teal-400">
            {ownerPayable.toLocaleString()} {t.currency}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.owners.platformCard}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
            {platformComm.toLocaleString()} {t.currency}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.owners.partnerBikesCard}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
            {partnerBikes.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Onboarding Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <PlusCircle
              className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0"
              aria-hidden="true"
            />
            <span>{t.owners.listBikeTitle}</span>
          </h2>

          {successMsg && (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label
                htmlFor="own-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.owners.ownerName}
              </label>
              <input
                id="own-name"
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="own-brand"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.owners.brand}
              </label>
              <input
                id="own-brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="own-model"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.owners.model}
              </label>
              <input
                id="own-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="own-plate"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.owners.plate}
              </label>
              <input
                id="own-plate"
                type="text"
                dir="ltr"
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                required
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-start"
              />
            </div>

            <div>
              <label
                htmlFor="own-trans"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.owners.transmission}
              </label>
              <select
                id="own-trans"
                value={transmission}
                onChange={(e) =>
                  setTransmission(
                    e.target.value === 'manual' ? 'manual' : 'automatic'
                  )
                }
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              >
                <option value="automatic">{t.fleet.automatic}</option>
                <option value="manual">{t.fleet.manual}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="own-hr"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.owners.hourlyRate}
              </label>
              <input
                id="own-hr"
                type="number"
                min={800}
                step={50}
                value={hourlyRate}
                onChange={(e) => setHourlyRate(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="own-km"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.owners.kmRate}
              </label>
              <input
                id="own-km"
                type="number"
                min={80}
                step={10}
                value={kmRate}
                onChange={(e) => setKmRate(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm font-mono-num bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="own-dist"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                {t.owners.district}
              </label>
              <input
                id="own-dist"
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors"
          >
            {t.owners.listBtn}
          </button>
        </form>

        {/* Partner Fleet List */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {t.owners.partnerFleetTitle}
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {partnerBikes.map((bike) => (
              <div
                key={bike.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={bike.image_url}
                    alt={`${bike.brand} ${bike.model}`}
                    referrerPolicy="no-referrer"
                    className="w-20 h-15 object-cover rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {bike.brand} {bike.model}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {bike.plate_number} ·{' '}
                      {isRtl ? bike.district_ar : bike.district_en} ·{' '}
                      {bike.trips_count} {t.fleet.tripsUnit}
                    </p>
                  </div>
                </div>

                <div className="text-start sm:text-end tabular-nums">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {bike.hourly_rate.toLocaleString()} {t.currency}/{t.perHour}
                  </p>
                  <p className="text-xs text-teal-700 dark:text-teal-400 font-medium">
                    70% ({Math.round(bike.hourly_rate * 0.7).toLocaleString()}{' '}
                    {t.currency})
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
