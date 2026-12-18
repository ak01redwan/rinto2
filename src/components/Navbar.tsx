import {
  Camera,
  Globe,
  LayoutDashboard,
  Moon,
  Sun,
  UserCheck,
  Bike,
} from 'lucide-react';
import type { Locale } from '../i18n/translations';
import { UI_COPY } from '../i18n/translations';

export type ActiveTab = 'marketplace' | 'inspection' | 'owners' | 'operations';

interface NavbarProps {
  locale: Locale;
  onToggleLocale: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onQuickBook: () => void;
  pendingKycCount: number;
  activeAlertCount: number;
}

export function Navbar({
  locale,
  onToggleLocale,
  darkMode,
  onToggleDarkMode,
  activeTab,
  onSelectTab,
  onQuickBook,
  pendingKycCount,
  activeAlertCount,
}: NavbarProps) {
  const t = UI_COPY[locale];

  const navItems: { id: ActiveTab; label: string; icon: typeof Bike }[] = [
    { id: 'marketplace', label: t.nav.marketplace, icon: Bike },
    { id: 'inspection', label: t.nav.inspection, icon: Camera },
    { id: 'owners', label: t.nav.owners, icon: UserCheck },
    { id: 'operations', label: t.nav.operations, icon: LayoutDashboard },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 h-14 md:h-16 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('marketplace')}
            className="flex items-center gap-2.5 text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-lg py-1"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="32" height="32" rx="8" className="fill-teal-700" />
              <circle
                cx="11.5"
                cy="20.5"
                r="4"
                stroke="#FFFFFF"
                strokeWidth="2.2"
              />
              <circle
                cx="21.5"
                cy="20.5"
                r="4"
                stroke="#F59E0B"
                strokeWidth="2.2"
              />
              <path
                d="M11.5 20.5L15 12H20.5L21.5 20.5M14.5 15H20"
                stroke="#FFFFFF"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="text-xl font-bold tracking-tight">
              {t.brand}
            </span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Text Navigation Links (Desktop) */}
          <nav
            aria-label={locale === 'ar' ? 'التنقل الرئيسي' : 'Primary navigation'}
            className="hidden md:flex items-center gap-7"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const opsAlertCount =
                item.id === 'operations'
                  ? pendingKycCount + activeAlertCount
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-16 inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {opsAlertCount > 0 && (
                    <span className="ms-1.5 font-mono-num text-xs font-semibold text-amber-600 dark:text-amber-400">
                      ({opsAlertCount})
                    </span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-teal-700 dark:bg-teal-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Compact Language/Theme Utilities + 1 Primary CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onToggleLocale}
              aria-label={t.langAria}
              className="min-h-[40px] min-w-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.langToggle}</span>
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? t.themeLight : t.themeDark}
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onQuickBook}
              className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-700"
            >
              {t.nav.bookCta}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (56px header + 64px nav = 120px <= 15% of 844px viewport) */}
      <nav
        aria-label={locale === 'ar' ? 'شريط التنقل السفلي' : 'Mobile navigation'}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800"
      >
        <div className="grid grid-cols-4 h-full">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  isActive
                    ? 'text-teal-700 dark:text-teal-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] leading-none whitespace-nowrap truncate max-w-[82px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
