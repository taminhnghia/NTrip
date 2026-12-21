import { useNavigate } from 'react-router-dom';
import {
  BedDouble,
  Car,
  Compass,
  Package,
  PlaneLanding,
  Search,
  Ticket,
  UtensilsCrossed,
} from 'lucide-react';
import { useI18n } from '@/hooks/useI18n';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useNTripStore } from '@/stores/useNTripStore';
import { DESTINATIONS } from '@/data/destinations';
import type { SearchServiceTab } from '@/types';

const TAB_ITEMS: Array<{ id: SearchServiceTab; labelKey: string; icon: typeof BedDouble }> = [
  { id: 'accommodation', labelKey: 'mkt.tabStay', icon: BedDouble },
  { id: 'tour', labelKey: 'mkt.tabTour', icon: Compass },
  { id: 'ticket', labelKey: 'mkt.tabTicket', icon: Ticket },
  { id: 'rental', labelKey: 'mkt.tabRental', icon: Car },
  { id: 'transfer', labelKey: 'mkt.tabTransfer', icon: PlaneLanding },
  { id: 'dining', labelKey: 'mkt.tabDining', icon: UtensilsCrossed },
  { id: 'package', labelKey: 'mkt.tabPackage', icon: Package },
];

export function ServiceSearchPanel() {
  const { locale, t, lp } = useI18n();
  const navigate = useNavigate();
  const serviceSearch = useMarketplaceStore((s) => s.serviceSearch);
  const updateServiceSearch = useMarketplaceStore((s) => s.updateServiceSearch);
  const staySearch = useNTripStore((s) => s.search);
  const updateStaySearch = useNTripStore((s) => s.updateSearch);

  const activeTab = serviceSearch.activeTab;

  const handleTabSwitch = (nextTab: SearchServiceTab) => {
    // Preserve shared destination, dates, and guests when switching between tabs
    if (nextTab === 'accommodation') {
      updateStaySearch({
        destination: serviceSearch.destination || staySearch.destination,
        checkIn: serviceSearch.date || staySearch.checkIn,
        checkOut: serviceSearch.endDate || staySearch.checkOut,
        adults: serviceSearch.adults || staySearch.adults,
        children: serviceSearch.children,
      });
    } else if (activeTab === 'accommodation') {
      updateServiceSearch({
        destination: staySearch.destination || serviceSearch.destination,
        date: staySearch.checkIn || serviceSearch.date,
        endDate: staySearch.checkOut || serviceSearch.endDate,
        adults: staySearch.adults || serviceSearch.adults,
        children: staySearch.children,
      });
    }
    updateServiceSearch({ activeTab: nextTab });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const destParam = serviceSearch.destination ? `?dest=${encodeURIComponent(serviceSearch.destination)}` : '';
    switch (activeTab) {
      case 'accommodation':
        updateStaySearch({
          destination: serviceSearch.destination || staySearch.destination,
          checkIn: serviceSearch.date,
          checkOut: serviceSearch.endDate,
          adults: serviceSearch.adults,
          children: serviceSearch.children,
        });
        navigate(lp('/stays'));
        break;
      case 'tour':
        navigate(lp(`/tours${destParam}`));
        break;
      case 'ticket':
        navigate(lp(`/tickets${destParam}`));
        break;
      case 'rental': {
        const sub =
          serviceSearch.vehicleType === 'motorbike'
            ? '/rentals/motorbikes'
            : serviceSearch.vehicleType === 'car'
              ? '/rentals/cars'
              : '/rentals';
        navigate(lp(`${sub}${destParam}`));
        break;
      }
      case 'transfer':
        navigate(lp(`/transfers${destParam}`));
        break;
      case 'dining':
        navigate(lp(`/restaurants${destParam}`));
        break;
      case 'package':
        navigate(lp(`/packages${destParam}`));
        break;
    }
  };

  const destOptions = DESTINATIONS.slice(0, 14);

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm overflow-hidden">
      {/* Dynamic Service Category Tabs */}
      <div
        className="flex items-center gap-1 overflow-x-auto border-b border-[#E2E8F0] px-3 py-2 bg-[#F6F8FC]/60"
        role="tablist"
        aria-label={t('mkt.searchTabsAria')}
      >
        {TAB_ITEMS.map(({ id, labelKey, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabSwitch(id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-white text-[#0066FF] shadow-sm border border-[#E2E8F0]'
                  : 'text-[#64748B] hover:text-[#172B4D] hover:bg-white/60 border border-transparent'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t(labelKey)}</span>
            </button>
          );
        })}
      </div>

      {/* Dynamic Form Fields */}
      <form onSubmit={handleSubmit} className="p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        {/* Destination (shared across all categories) */}
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-[#64748B] mb-1">
            {activeTab === 'transfer' ? t('mkt.originOrDest') : t('mkt.destination')}
          </label>
          <select
            value={serviceSearch.destination}
            onChange={(e) => {
              const val = e.target.value;
              updateServiceSearch({ destination: val });
              updateStaySearch({ destination: val });
            }}
            className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#172B4D] focus:outline-none focus:border-[#0066FF]"
          >
            <option value="">{t('mkt.allDestinations')}</option>
            {destOptions.map((d) => (
              <option key={d.slug} value={d.slug}>
                {d.name[locale]}
              </option>
            ))}
          </select>
        </div>

        {/* Category-specific date/time controls */}
        {activeTab === 'accommodation' || activeTab === 'package' ? (
          <>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.checkIn')}</label>
              <input
                type="date"
                value={serviceSearch.date}
                onChange={(e) => updateServiceSearch({ date: e.target.value })}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums text-[#172B4D] focus:outline-none focus:border-[#0066FF]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.checkOut')}</label>
              <input
                type="date"
                value={serviceSearch.endDate}
                onChange={(e) => updateServiceSearch({ endDate: e.target.value })}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums text-[#172B4D] focus:outline-none focus:border-[#0066FF]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.guests')}</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={serviceSearch.adults}
                  onChange={(e) => updateServiceSearch({ adults: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
                  aria-label="Adults"
                />
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={serviceSearch.children}
                  onChange={(e) => updateServiceSearch({ children: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
                  aria-label="Children"
                />
              </div>
            </div>
          </>
        ) : activeTab === 'rental' ? (
          <>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.pickupDate')}</label>
              <input
                type="date"
                value={serviceSearch.date}
                onChange={(e) => updateServiceSearch({ date: e.target.value })}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.returnDate')}</label>
              <input
                type="date"
                value={serviceSearch.endDate}
                onChange={(e) => updateServiceSearch({ endDate: e.target.value })}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.vehicleType')}</label>
              <select
                value={serviceSearch.vehicleType}
                onChange={(e) => updateServiceSearch({ vehicleType: e.target.value as 'all' | 'motorbike' | 'car' })}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#172B4D]"
              >
                <option value="all">{t('mkt.allVehicles')}</option>
                <option value="motorbike">{t('mkt.motorbike')}</option>
                <option value="car">{t('mkt.car')}</option>
              </select>
            </div>
          </>
        ) : activeTab === 'transfer' ? (
          <>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.date')}</label>
              <input
                type="date"
                value={serviceSearch.date}
                onChange={(e) => updateServiceSearch({ date: e.target.value })}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.pickupTime')}</label>
              <input
                type="time"
                value={serviceSearch.startTime}
                onChange={(e) => updateServiceSearch({ startTime: e.target.value })}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.flightOrLuggage')}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="VN123"
                  value={serviceSearch.flightNumber}
                  onChange={(e) => updateServiceSearch({ flightNumber: e.target.value })}
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={serviceSearch.luggageCount}
                  onChange={(e) => updateServiceSearch({ luggageCount: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-20 h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
                  aria-label="Luggage"
                />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#64748B] mb-1">{t('mkt.date')}</label>
              <input
                type="date"
                value={serviceSearch.date}
                onChange={(e) => updateServiceSearch({ date: e.target.value })}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                {activeTab === 'dining' ? t('mkt.diningTime') : t('mkt.adults')}
              </label>
              {activeTab === 'dining' ? (
                <input
                  type="time"
                  value={serviceSearch.diningTime}
                  onChange={(e) => updateServiceSearch({ diningTime: e.target.value })}
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
                />
              ) : (
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={serviceSearch.adults}
                  onChange={(e) => updateServiceSearch({ adults: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
                />
              )}
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">
                {activeTab === 'dining' ? t('mkt.partySize') : t('mkt.children')}
              </label>
              <input
                type="number"
                min={activeTab === 'dining' ? 1 : 0}
                max={12}
                value={activeTab === 'dining' ? serviceSearch.adults : serviceSearch.children}
                onChange={(e) => {
                  const val = Number(e.target.value) || 0;
                  if (activeTab === 'dining') updateServiceSearch({ adults: Math.max(1, val) });
                  else updateServiceSearch({ children: Math.max(0, val) });
                }}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums"
              />
            </div>
          </>
        )}

        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Search className="h-4 w-4" />
            <span>{t('mkt.searchCta')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
