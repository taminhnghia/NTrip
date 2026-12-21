import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Clock, Handshake, Sparkles, Users } from 'lucide-react';
import { buildPropertyServiceCapabilities } from '@/data/propertyCapabilitiesData';
import { useI18n } from '@/hooks/useI18n';
import type { Property } from '@/types';

export function PropertyServicesSection({ property }: { property: Property }) {
  const { locale, t, fmtPrice, lp } = useI18n();
  const services = useMemo(() => buildPropertyServiceCapabilities(property), [property]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#10233F] flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#00B8A9]" />
            {t('v15.propertyServicesTitle')}
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">{t('v15.propertyServicesSubtitle')}</p>
        </div>
        <span className="text-[11px] font-medium text-[#64748B]">{t('v15.propertyServicesDemoNote')}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {services.map((svc) => {
          const isActive = svc.publicationStatus === 'active' && svc.available;
          const isOwned = svc.fulfillmentMode === 'property_owned';
          return (
            <div
              key={svc.serviceId}
              className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                isActive ? 'bg-white border-[#E2E8F0] hover:border-[#0066FF]' : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] opacity-85'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#10233F] leading-snug">{svc.name[locale]}</h3>
                  <span
                    className={`text-[10px] font-semibold uppercase whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded ${
                      isActive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#E2E8F0] text-[#475569]'
                    }`}
                  >
                    {isActive ? t('v15.svcStatusActive') : t('v15.svcStatusComingSoon')}
                  </span>
                </div>

                <p className="text-xs text-[#64748B] leading-relaxed">{svc.description[locale]}</p>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#475569]">
                  <span className="inline-flex items-center gap-1">
                    {isOwned ? <Building2 className="h-3 w-3 text-[#0066FF]" /> : <Handshake className="h-3 w-3 text-[#00B8A9]" />}
                    {isOwned ? t('v15.fulfillOwned') : t('v15.fulfillPartner')}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3 w-3 text-[#64748B]" />
                    {svc.guestEligibility === 'staying_guests_only' ? t('v15.eligGuestsOnly') : t('v15.eligAllCustomers')}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3 w-3 text-[#64748B]" />
                    {svc.operatingHours}
                  </span>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs">
                <div className="tabular-nums">
                  {svc.unitPriceVnd > 0 ? (
                    <span className="font-bold text-[#10233F]">{fmtPrice(svc.unitPriceVnd)}</span>
                  ) : (
                    <span className="font-medium text-[#64748B]">{t('v15.customQuoteLabel')}</span>
                  )}
                </div>
                {isActive ? (
                  <Link
                    to={lp(`/stays/${property.slug}#flex-stay-widget`)}
                    className="font-semibold text-[#0066FF] hover:underline whitespace-nowrap"
                  >
                    {t('v15.svcRequestCta')}
                  </Link>
                ) : (
                  <span className="text-[11px] font-medium text-[#94A3B8]">{t('v15.svcSlotReserved')}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
