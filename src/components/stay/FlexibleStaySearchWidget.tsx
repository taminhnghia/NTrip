import { Link } from 'react-router-dom';
import {
  Bath,
  Building2,
  Calendar,
  CalendarDays,
  Clock,
  Flame,
  Home,
  LocateFixed,
  Moon,
  Sparkles,
  Sun,
  Tv,
  Zap,
} from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import type { StayBookingMode } from '@/types';

const MODE_ITEMS: Array<{ mode: StayBookingMode; to: string; labelKey: string; icon: typeof Clock }> = [
  { mode: 'hourly', to: '/stays/hourly', labelKey: 'stay.modeHourly', icon: Clock },
  { mode: 'day_use', to: '/stays/day-use', labelKey: 'stay.modeDayUse', icon: Sun },
  { mode: 'overnight', to: '/stays/overnight', labelKey: 'stay.modeOvernight', icon: Moon },
  { mode: 'daily', to: '/stays', labelKey: 'stay.modeDaily', icon: Calendar },
  { mode: 'long_stay', to: '/stays/long-stay', labelKey: 'stay.modeLongStay', icon: CalendarDays },
];

export function FlexibleStaySearchWidget() {
  const { t, lp } = useI18n();

  const quickActions = [
    { to: '/stays/hourly?instant=1&dur=2', label: t('v15.qaCheckInNow'), icon: Zap },
    { to: '/stays/hourly?dur=2', label: t('v15.qaStay2h'), icon: Clock },
    { to: '/stays/hourly?dur=3', label: t('v15.qaStay3h'), icon: Clock },
    { to: '/stays/overnight', label: t('v15.qaOvernight'), icon: Moon },
    { to: '/stays/hourly?dur=24&mode=full_24h', label: t('v15.qaStay24h'), icon: Calendar },
    { to: '/stays/long-stay?unit=weekly', label: t('v15.qaWeekly'), icon: CalendarDays },
    { to: '/stays/long-stay?unit=monthly', label: t('v15.qaMonthly'), icon: Building2 },
    { to: '/stays/near-me', label: t('stay.qaNearMe'), icon: LocateFixed },
    { to: '/stays/day-use', label: t('stay.qaMidday'), icon: Sun },
    { to: '/stays/staycation', label: t('stay.qaStaycation'), icon: Sparkles },
    { to: '/stays/deals', label: t('stay.qaDeals'), icon: Flame },
    { to: '/stays/collections/jacuzzi', label: t('stay.qaBathtub'), icon: Bath },
    { to: '/stays/collections/cinema', label: t('stay.qaCinema'), icon: Tv },
    { to: '/stays/collections/family', label: t('stay.qaEntireHome'), icon: Home },
  ];

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-10" aria-label={t('stay.hubTitle')}>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[#10233F] tracking-tight">{t('stay.hubTitle')}</h2>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">{t('stay.hubSubtitle')}</p>
          </div>
          <Link to={lp('/my-bookings')} className="text-xs font-semibold text-[#0066FF] hover:underline whitespace-nowrap shrink-0">
            {t('stay.myBookingsTitle')}
          </Link>
        </div>

        {/* 5 Stay Modes */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {MODE_ITEMS.map(({ mode, to, labelKey, icon: Icon }) => (
            <Link
              key={mode}
              to={lp(to)}
              className="group flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] hover:border-[#0066FF] hover:bg-[#F0F7FF] px-3.5 py-3 transition-colors"
            >
              <Icon className="h-4 w-4 text-[#0066FF] shrink-0" strokeWidth={1.9} />
              <span className="text-xs sm:text-sm font-semibold text-[#10233F] group-hover:text-[#0066FF] truncate">
                {t(labelKey)}
              </span>
            </Link>
          ))}
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {quickActions.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={lp(to)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] hover:text-[#0066FF] px-3 py-1.5 text-xs font-medium text-[#172B4D] whitespace-nowrap shrink-0 transition-colors"
            >
              <Icon className="h-3.5 w-3.5 text-[#00B8A9] shrink-0" />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
