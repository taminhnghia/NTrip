import { useMemo } from 'react';
import { getStorefrontConfigV50 } from '@/services/v50SuperCoreService';
import type { Locale } from '@/types';
import type { IndustryKindV50 } from '@/types/v50';

interface IndustryStorefrontViewProps {
  industry: IndustryKindV50;
  locale: Locale;
  activeLabel: string;
  modesLabel: string;
}

export function IndustryStorefrontView({
  industry,
  locale,
  activeLabel,
  modesLabel,
}: IndustryStorefrontViewProps) {
  const cfg = useMemo(() => getStorefrontConfigV50(industry), [industry]);

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold text-[#10233F]">{cfg.title[locale]}</div>
        <div className="text-[11px] font-medium text-[#0066FF]">
          {modesLabel}: {cfg.commerceModes.join(' · ')}
        </div>
      </div>
      <div className="text-[11px] font-semibold text-[#64748B]">
        {activeLabel} ({cfg.sections.length})
      </div>
      <div className="flex flex-wrap gap-1.5">
        {cfg.sections.map((sec) => (
          <span
            key={sec}
            className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#172B4D]"
          >
            {sec.replace(/_/g, ' ')}
          </span>
        ))}
      </div>
    </div>
  );
}
