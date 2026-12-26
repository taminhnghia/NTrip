import { Link } from 'react-router-dom';
import { AlertCircle, CalendarX2, Clock3, Compass, SearchX, WifiOff } from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';

interface BaseStateProps {
  title?: string;
  description?: string;
  primaryTo?: string;
  primaryLabel?: string;
  secondaryTo?: string;
  secondaryLabel?: string;
  compact?: boolean;
}

function StateShell({
  icon,
  title,
  description,
  primaryTo = '/',
  primaryLabel,
  secondaryTo,
  secondaryLabel,
  compact = false,
}: BaseStateProps & { icon: React.ReactNode; title: string; description: string }) {
  const { t, lp } = useI18n();
  return (
    <div
      className={`mx-auto flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-center shadow-xs ${
        compact ? 'px-5 py-8' : 'my-10 px-6 py-12'
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF4FF] text-[#0066FF]">
        {icon}
      </div>
      <h2 className="text-lg font-bold text-[#172B4D]">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[#64748B]">{description}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to={lp(primaryTo)}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0066FF] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0052CC]"
        >
          {primaryLabel ?? t('statesUi.backHome')}
        </Link>
        {secondaryTo && secondaryLabel && (
          <Link
            to={lp(secondaryTo)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#172B4D] transition-colors hover:bg-[#F8FAFC]"
          >
            {secondaryLabel}
          </Link>
        )}
      </div>
    </div>
  );
}

export function EntityNotFound(props: BaseStateProps) {
  const { t } = useI18n();
  return (
    <StateShell
      icon={<SearchX className="h-6 w-6 text-[#FF681F]" />}
      title={props.title ?? t('statesUi.notFoundTitle')}
      description={props.description ?? t('statesUi.notFoundDesc')}
      primaryTo={props.primaryTo ?? '/explore'}
      primaryLabel={props.primaryLabel ?? t('statesUi.notFoundPrimary')}
      secondaryTo={props.secondaryTo ?? '/'}
      secondaryLabel={props.secondaryLabel ?? t('statesUi.backHome')}
      compact={props.compact}
    />
  );
}

export function ServiceUnavailable(props: BaseStateProps) {
  const { t } = useI18n();
  return (
    <StateShell
      icon={<WifiOff className="h-6 w-6 text-[#64748B]" />}
      title={props.title ?? t('statesUi.unavailTitle')}
      description={props.description ?? t('statesUi.unavailDesc')}
      primaryTo={props.primaryTo ?? '/directory'}
      primaryLabel={props.primaryLabel ?? t('statesUi.unavailPrimary')}
      secondaryTo={props.secondaryTo ?? '/'}
      secondaryLabel={props.secondaryLabel ?? t('statesUi.backHome')}
      compact={props.compact}
    />
  );
}

export function BookingNotFound(props: BaseStateProps) {
  const { t } = useI18n();
  return (
    <StateShell
      icon={<CalendarX2 className="h-6 w-6 text-[#FF681F]" />}
      title={props.title ?? t('statesUi.bookingNotFoundTitle')}
      description={props.description ?? t('statesUi.bookingNotFoundDesc')}
      primaryTo={props.primaryTo ?? '/my-bookings'}
      primaryLabel={props.primaryLabel ?? t('statesUi.bookingNotFoundPrimary')}
      secondaryTo={props.secondaryTo ?? '/explore'}
      secondaryLabel={props.secondaryLabel ?? t('statesUi.bookingNotFoundSecondary')}
      compact={props.compact}
    />
  );
}

export function InvalidBookingContext(props: BaseStateProps) {
  const { t } = useI18n();
  return (
    <StateShell
      icon={<AlertCircle className="h-6 w-6 text-[#FF681F]" />}
      title={props.title ?? t('statesUi.invalidCtxTitle')}
      description={props.description ?? t('statesUi.invalidCtxDesc')}
      primaryTo={props.primaryTo ?? '/explore'}
      primaryLabel={props.primaryLabel ?? t('statesUi.invalidCtxPrimary')}
      secondaryTo={props.secondaryTo ?? '/'}
      secondaryLabel={props.secondaryLabel ?? t('statesUi.backHome')}
      compact={props.compact}
    />
  );
}

export function ExpiredOffer(props: BaseStateProps) {
  const { t } = useI18n();
  return (
    <StateShell
      icon={<Clock3 className="h-6 w-6 text-[#0066FF]" />}
      title={props.title ?? t('statesUi.expiredTitle')}
      description={props.description ?? t('statesUi.expiredDesc')}
      primaryTo={props.primaryTo ?? '/stays'}
      primaryLabel={props.primaryLabel ?? t('statesUi.expiredPrimary')}
      secondaryTo={props.secondaryTo ?? '/vouchers'}
      secondaryLabel={props.secondaryLabel ?? t('statesUi.expiredSecondary')}
      compact={props.compact}
    />
  );
}

export function RouteMissingState() {
  const { t } = useI18n();
  return (
    <StateShell
      icon={<Compass className="h-6 w-6 text-[#0066FF]" />}
      title={t('statesUi.routeMissingTitle')}
      description={t('statesUi.routeMissingDesc')}
      primaryTo="/"
      primaryLabel={t('statesUi.backHome')}
      secondaryTo="/directory"
      secondaryLabel={t('statesUi.routeMissingSecondary')}
    />
  );
}
