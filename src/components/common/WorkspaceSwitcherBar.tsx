import { Link } from 'react-router-dom';
import { Compass, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { BUSINESS_OS_COPY, toUnifiedLocaleCode } from '@/core/v8/businessOsI18n';
import { APP_CONFIG } from '@/config/appConfig';

export type CanonicalWorkspaceKey = 'travel' | 'business' | 'creator' | 'admin';

export function WorkspaceSwitcherBar({ active }: { active: CanonicalWorkspaceKey }) {
  const { uiLocale, lp } = useI18n();
  const user = useNTripStore((s) => s.user);
  const copy = BUSINESS_OS_COPY[toUnifiedLocaleCode(uiLocale)];
  const canSeeAdmin = APP_CONFIG.isDemoLike || user.role === 'super_admin' || user.role === 'admin';

  const items: Array<{ key: CanonicalWorkspaceKey; to: string; label: string; icon: typeof Compass; show: boolean }> = [
    { key: 'travel', to: '/', label: copy.wsTravel, icon: Compass, show: true },
    { key: 'business', to: '/business', label: copy.wsBusiness, icon: Store, show: true },
    { key: 'creator', to: '/creator', label: copy.wsCreator, icon: Sparkles, show: true },
    { key: 'admin', to: '/admin', label: copy.wsAdmin, icon: ShieldCheck, show: canSeeAdmin },
  ];

  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl bg-[#F1F5F9] p-1 overflow-x-auto max-w-full"
      role="navigation"
      aria-label={copy.workspaceLabel}
    >
      {items
        .filter((item) => item.show)
        .map(({ key, to, label, icon: Icon }) => {
          const isActive = key === active;
          return (
            <Link
              key={key}
              to={lp(to)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 min-h-[36px] text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'bg-white text-[#10233F] shadow-sm font-semibold'
                  : 'text-[#475569] hover:text-[#10233F]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
    </div>
  );
}
