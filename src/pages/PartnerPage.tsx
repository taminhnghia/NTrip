import { useMemo, useState } from 'react';
import { Building2, CheckCircle2, ClipboardList, Shield } from 'lucide-react';
import type { PropertyCategory } from '@/types';
import type { PartnerCategoryV35, PartnerRoleV35 } from '@/types/v35';
import { APP_CONFIG } from '@/config/appConfig';
import { DESTINATIONS } from '@/data/destinations';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { getCanonicalCatalogSummary } from '@/services/canonicalCatalogService';
import { PropertyLocationPicker } from '@/components/maps/PropertyLocationPicker';

const PARTNER_CATEGORIES: PartnerCategoryV35[] = [
  'accommodation',
  'cafe',
  'restaurant',
  'spa',
  'salon',
  'mobility',
  'tour',
  'workshop',
  'attraction',
  'event',
  'retail',
  'other',
];

const PARTNER_ROLES: PartnerRoleV35[] = ['Owner', 'Manager', 'Reception', 'Staff', 'Finance'];

export function PartnerPage() {
  const { locale, t } = useI18n();
  const { format: fmt } = useCurrency();
  const addPartnerApplication = useNTripStore((s) => s.addPartnerApplication);
  const applications = useNTripStore((s) => s.partnerApplications);
  const showToast = useNTripStore((s) => s.showToast);

  const demoPartners = useNTripV35Store((s) => s.demoPartners);
  const registerDemoPartner = useNTripV35Store((s) => s.registerDemoPartner);
  const structuredOrders = useNTripV35Store((s) => s.structuredOrders);
  const providerAcceptSubOrder = useNTripV35Store((s) => s.providerAcceptSubOrder);
  const providerRejectSubOrder = useNTripV35Store((s) => s.providerRejectSubOrder);
  const completeSubOrder = useNTripV35Store((s) => s.completeSubOrder);
  const resourceInventory = useNTripV35Store((s) => s.resourceInventory);
  const updateResourceCapacity = useNTripV35Store((s) => s.updateResourceCapacity);
  const archiveResource = useNTripV35Store((s) => s.archiveResource);
  const maintenanceBlocks = useNTripV35Store((s) => s.maintenanceBlocks);
  const addMaintenanceBlock = useNTripV35Store((s) => s.addMaintenanceBlock);
  const removeMaintenanceBlock = useNTripV35Store((s) => s.removeMaintenanceBlock);
  const unifiedCatalog = useNTripV35Store((s) => s.unifiedCatalog);
  const referralLinks = useNTripV35Store((s) => s.referralLinks);
  const createReferralLink = useNTripV35Store((s) => s.createReferralLink);

  const [activeTab, setActiveTab] = useState<'onboarding' | 'portal'>('onboarding');
  const [role, setRole] = useState<PartnerRoleV35>('Owner');
  const [maintResourceId, setMaintResourceId] = useState<string>(() => resourceInventory[0]?.id || '');
  const [maintDate, setMaintDate] = useState<string>(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10));
  const [maintReason, setMaintReason] = useState<string>('Routine maintenance');
  const [refTargetSvcId, setRefTargetSvcId] = useState<string>(() => unifiedCatalog[0]?.serviceId || '');

  // Existing onboarding state
  const [businessName, setBusinessName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyCategory>('homestay');
  const [partnerCategory, setPartnerCategory] = useState<PartnerCategoryV35>('accommodation');
  const [branchName, setBranchName] = useState('');
  const [openingHours, setOpeningHours] = useState('08:00–22:00');
  const [serviceTitle, setServiceTitle] = useState('Standard Demo Service');
  const [servicePriceVnd, setServicePriceVnd] = useState(250000);
  const [serviceDurationMinutes, setServiceDurationMinutes] = useState(60);
  const [destination, setDestination] = useState(DESTINATIONS[3]?.slug || 'da-lat');
  const [roomCount, setRoomCount] = useState(6);
  const [expectedOpeningDate, setExpectedOpeningDate] = useState('2027-01-15');
  const [existingSoftware, setExistingSoftware] = useState('');
  const [notes, setNotes] = useState('');
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number; address?: string }>({
    lat: DESTINATIONS[3]?.coordinates?.lat ?? 11.9404,
    lng: DESTINATIONS[3]?.coordinates?.lng ?? 108.4583,
  });
  const [submitted, setSubmitted] = useState(false);

  const incomingSubOrders = useMemo(
    () =>
      structuredOrders.flatMap((o) =>
        o.subOrders.map((sub) => ({
          masterOrderId: o.masterOrderId,
          bookingDateIso: o.bookingDateIso,
          customerName: o.customerName,
          sub,
        }))
      ),
    [structuredOrders]
  );

  const portalStats = useMemo(() => {
    const grossVnd = incomingSubOrders
      .filter((r) => r.sub.confirmationStatus !== 'CANCELLED' && r.sub.confirmationStatus !== 'REJECTED')
      .reduce((s, r) => s + r.sub.allocatedChargeVnd, 0);
    const estCommissionVnd = Math.round(grossVnd * 0.1);
    return { grossVnd, estCommissionVnd };
  }, [incomingSubOrders]);

  const catalogSummary = useMemo(() => getCanonicalCatalogSummary(), []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const destLabel = DESTINATIONS.find((d) => d.slug === destination)?.name[locale] || destination;
    addPartnerApplication({
      id: `pa-${Date.now()}`,
      businessName,
      contactPerson,
      email,
      phone,
      propertyType,
      destination: destLabel,
      roomCount,
      expectedOpeningDate,
      existingSoftware,
      notes: `${notes ? `${notes} | ` : ''}GPS: ${pickedCoords.lat.toFixed(6)},${pickedCoords.lng.toFixed(6)}${pickedCoords.address ? ` (${pickedCoords.address})` : ''}`,
      submittedAt: new Date().toISOString(),
      status: 'demo_received',
    });
    registerDemoPartner({
      businessName,
      category: partnerCategory,
      destinationSlug: destination,
      branchName: branchName || 'Main Branch',
      contactEmail: email,
      openingHours,
      serviceTitle,
      servicePriceVnd,
      serviceDurationMinutes,
    });
    showToast(t('v35.partnerRegisteredToast'));
    setSubmitted(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="bg-[#10233F] text-white rounded-3xl p-8 sm:p-10 space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5EEAD4]">
          <Shield className="h-4 w-4" />
          {t('v35.partnerIndependentNote')}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight max-w-2xl">
          {t('partner.headline')}
        </h1>
        <p className="text-sm sm:text-base text-white/80 max-w-2xl leading-relaxed">{t('partner.subtitle')}</p>
        <p className="text-xs text-white/70">
          Connected demo ecosystem: {catalogSummary.destinations} destinations ·{' '}
          {catalogSummary.catalogListings.toLocaleString()} listings ({catalogSummary.totalRecords.toLocaleString()} total records) ·{' '}
          {catalogSummary.providers} providers · {catalogSummary.branches} branches
        </p>

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            data-testid="partner-tab-onboarding"
            type="button"
            onClick={() => setActiveTab('onboarding')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'onboarding' ? 'bg-[#0066FF] text-white' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Building2 className="h-4 w-4" />
            {t('v35.partnerTabOnboarding')}
          </button>
          <button
            data-testid="partner-tab-portal"
            type="button"
            onClick={() => setActiveTab('portal')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'portal' ? 'bg-[#0066FF] text-white' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            {t('v35.partnerTabPortal')} ({incomingSubOrders.length})
          </button>
        </div>
      </div>

      {activeTab === 'onboarding' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[#10233F] mb-5">{t('partner.formTitle')}</h2>

            {submitted ? (
              <div className="rounded-2xl bg-green-50 border border-green-200 p-6 text-center space-y-3">
                <CheckCircle2 className="h-10 w-10 text-[#16A34A] mx-auto" />
                <h3 className="font-bold text-[#10233F]">{t('partner.successTitle')}</h3>
                <p className="text-sm text-[#64748B]">{t('partner.successDesc')}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="rounded-xl bg-[#0066FF] text-white px-5 py-2 text-xs font-semibold"
                  >
                    + {t('v35.partnerRegisterBtn')}
                  </button>
                  <button
                    data-testid="partner-open-portal-after-submit-btn"
                    type="button"
                    onClick={() => setActiveTab('portal')}
                    className="rounded-xl border border-[#0066FF] text-[#0066FF] px-5 py-2 text-xs font-semibold"
                  >
                    {t('v35.partnerTabPortal')}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.businessName')}</label>
                    <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('v35.partnerCategoryLabel')}</label>
                    <select value={partnerCategory} onChange={(e) => setPartnerCategory(e.target.value as PartnerCategoryV35)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm">
                      {PARTNER_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.contactPerson')}</label>
                    <input required value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.email')}</label>
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.phone')}</label>
                    <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.destination')}</label>
                    <select value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm">
                      {DESTINATIONS.map((d) => <option key={d.slug} value={d.slug}>{d.name[locale]}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('v35.partnerBranchLabel')}</label>
                    <input value={branchName} onChange={(e) => setBranchName(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('v35.partnerHoursLabel')}</label>
                    <input value={openingHours} onChange={(e) => setOpeningHours(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('v35.partnerServiceTitle')}</label>
                    <input value={serviceTitle} onChange={(e) => setServiceTitle(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('v35.partnerServicePrice')}</label>
                    <input type="number" min={0} value={servicePriceVnd} onChange={(e) => setServicePriceVnd(Number(e.target.value))} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('v35.partnerServiceDuration')}</label>
                    <input type="number" min={15} value={serviceDurationMinutes} onChange={(e) => setServiceDurationMinutes(Number(e.target.value))} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.propertyType')}</label>
                    <select value={propertyType} onChange={(e) => setPropertyType(e.target.value as PropertyCategory)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm">
                      {(['homestay', 'villa', 'hotel', 'resort', 'apartment', 'glamping', 'farmstay'] as PropertyCategory[]).map((c) => (
                        <option key={c} value={c}>{t(`categories.${c}`)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.roomCount')}</label>
                    <input type="number" min={1} value={roomCount} onChange={(e) => setRoomCount(Number(e.target.value))} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.openingDate')}</label>
                    <input type="date" value={expectedOpeningDate} onChange={(e) => setExpectedOpeningDate(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm tabular-nums" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.existingSoftware')}</label>
                  <input value={existingSoftware} onChange={(e) => setExistingSoftware(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.notes')}</label>
                  <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
                </div>
                <PropertyLocationPicker
                  initialLat={pickedCoords.lat}
                  initialLng={pickedCoords.lng}
                  label={t('v732.partnerLocationTitle')}
                  onChange={setPickedCoords}
                />
                <button data-testid="partner-submit-btn" type="submit" className="w-full h-12 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold">
                  {t('v35.partnerRegisterBtn')}
                </button>
              </form>
            )}
          </div>

          <aside className="lg:col-span-5 space-y-5">
            <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 space-y-3">
              <Shield className="h-7 w-7 text-[#00B8A9]" />
              <h3 className="font-bold text-base text-[#10233F]">{t('partner.proCardTitle')}</h3>
              <p className="text-xs text-[#64748B] leading-relaxed">{t('partner.proCardDesc')}</p>
              <p className="text-xs font-medium text-[#172B4D]">
                NTrip Pro URL: {APP_CONFIG.ntripProUrl ? 'Configured' : 'Not configured (Standalone Demo mode)'}
              </p>
            </div>

            {applications.length > 0 && (
              <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6">
                <h3 className="font-bold text-sm text-[#10233F] mb-3">
                  {t('v35.partnerCountLabel')} ({demoPartners.length})
                </h3>
                <ul className="space-y-2 text-xs">
                  {demoPartners.map((p) => (
                    <li key={p.partnerId} className="rounded-xl bg-[#F6F8FC] p-3">
                      <div className="font-semibold text-[#172B4D]">{p.businessName}</div>
                      <div className="text-[#64748B]">
                        {p.category.toUpperCase()} · {p.branchName} · {p.openingHours}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-[#64748B]">{t('v35.partnerRoleLabel')}:</label>
              <select
                data-testid="partner-role-select"
                value={role}
                onChange={(e) => setRole(e.target.value as PartnerRoleV35)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-1.5 text-xs font-semibold"
              >
                {PARTNER_ROLES.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-6 text-xs tabular-nums">
              <div>
                <div className="text-[#64748B]">{t('v35.partnerRevenueLabel')}</div>
                <div className="text-base font-bold text-[#10233F]">{fmt(portalStats.grossVnd)}</div>
              </div>
              <div>
                <div className="text-[#64748B]">{t('v35.partnerCommissionLabel')}</div>
                <div className="text-base font-bold text-[#0066FF]">{fmt(portalStats.estCommissionVnd)}</div>
              </div>
              <div>
                <div className="text-[#64748B]">{t('v35.partnerCountLabel')}</div>
                <div className="text-base font-bold text-[#10233F]">{demoPartners.length}</div>
              </div>
            </div>
          </div>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-[#10233F]">{t('v35.partnerIncomingTitle')}</h2>

            {incomingSubOrders.length === 0 ? (
              <p className="text-xs text-[#64748B]">{t('v35.partnerNoIncoming')}</p>
            ) : (
              <div className="space-y-3">
                {incomingSubOrders.map(({ masterOrderId, bookingDateIso, customerName, sub }) => (
                  <div key={sub.subOrderId} data-testid="partner-suborder-row" className="rounded-xl border border-[#E2E8F0] p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-[11px] text-[#64748B]">{masterOrderId}</span>
                        <span className="font-bold text-[#0066FF] tabular-nums">{bookingDateIso}</span>
                        <span className="font-semibold text-[#10233F]">{sub.providerId}</span>
                        <span className="bg-[#F1F5F9] px-2 py-0.5 rounded-md font-medium">{sub.confirmationStatus}</span>
                        <span className="text-[#64748B]">{customerName}</span>
                      </div>
                      <div className="text-xs text-[#475569]">
                        {sub.items.map((i) => i.title).join(' · ')}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#10233F] tabular-nums mr-2">{fmt(sub.allocatedChargeVnd)}</span>
                      {sub.confirmationStatus !== 'CANCELLED' &&
                        sub.confirmationStatus !== 'REJECTED' &&
                        sub.confirmationStatus !== 'COMPLETED' && (
                          <>
                            {(sub.confirmationStatus === 'PENDING_APPROVAL' || sub.confirmationStatus === 'REQUESTED') && (
                              <button
                                type="button"
                                onClick={() => {
                                  providerAcceptSubOrder(masterOrderId, sub.subOrderId);
                                  showToast('CONFIRMED');
                                }}
                                className="rounded-lg bg-[#16A34A] text-white px-3 py-1.5 text-xs font-semibold"
                              >
                                {t('v35.tlAcceptBtn')}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                providerRejectSubOrder(masterOrderId, sub.subOrderId);
                                showToast('REJECTED');
                              }}
                              className="rounded-lg border border-[#DC2626] text-[#DC2626] px-3 py-1.5 text-xs font-semibold"
                            >
                              {t('v35.tlRejectBtn')}
                            </button>
                            {sub.confirmationStatus === 'CONFIRMED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  completeSubOrder(masterOrderId, sub.subOrderId);
                                  showToast('COMPLETED');
                                }}
                                className="rounded-lg bg-[#0066FF] text-white px-3 py-1.5 text-xs font-semibold"
                              >
                                {t('v35.tlCompleteBtn')}
                              </button>
                            )}
                          </>
                        )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-[#10233F]">Live Resource Inventory</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.values(resourceInventory).map((res) => (
                <div key={res.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#10233F] truncate">{res.id}</div>
                    <div className="text-[#64748B]">{res.kind} · {res.supplierId}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={res.capacity}
                      onChange={(e) => updateResourceCapacity(res.id, Math.max(0, Number(e.target.value)), res.active)}
                      className="w-14 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs text-center tabular-nums"
                      aria-label={`Capacity ${res.id}`}
                    />
                    <button
                      type="button"
                      onClick={() => updateResourceCapacity(res.id, res.capacity, !res.active)}
                      className={`rounded-lg px-2.5 py-1 font-semibold ${
                        res.active ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {res.active ? 'ACTIVE' : 'PAUSED'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const r = archiveResource(res.id);
                        showToast(r.ok ? t('v45.partnerArchivedToast') : r.reason || 'ARCHIVE_BLOCKED');
                      }}
                      className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-[#475569] hover:border-[#DC2626] hover:text-[#DC2626] font-semibold"
                    >
                      {t('v45.partnerArchiveBtn')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-[#10233F]">{t('v45.partnerMaintTitle')}</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                data-testid="partner-maint-resource-select"
                value={maintResourceId}
                onChange={(e) => setMaintResourceId(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
              >
                {resourceInventory.map((r) => (
                  <option key={r.id} value={r.id}>{r.id}</option>
                ))}
              </select>
              <input
                data-testid="partner-maint-date-input"
                type="date"
                value={maintDate}
                onChange={(e) => setMaintDate(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 tabular-nums"
              />
              <input
                data-testid="partner-maint-reason-input"
                value={maintReason}
                onChange={(e) => setMaintReason(e.target.value)}
                placeholder={t('v45.partnerMaintReason')}
                className="flex-1 min-w-[160px] rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
              />
              <button
                data-testid="partner-maint-add-btn"
                type="button"
                onClick={() => {
                  const res = resourceInventory.find((r) => r.id === maintResourceId);
                  if (!res) return;
                  const startMs = new Date(`${maintDate}T08:00:00+07:00`).getTime();
                  addMaintenanceBlock({
                    resourceId: res.id,
                    providerId: res.supplierId,
                    startMs,
                    endMs: startMs + 4 * 3600000,
                    reason: maintReason.trim() || 'Maintenance',
                    kind: 'maintenance',
                  });
                  showToast('MAINTENANCE_ADDED');
                }}
                className="rounded-xl bg-[#10233F] text-white px-4 py-2 font-semibold"
              >
                {t('v45.partnerMaintAddBtn')}
              </button>
            </div>
            {maintenanceBlocks.length === 0 ? (
              <p className="text-xs text-[#64748B]">{t('v45.partnerMaintEmpty')}</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {maintenanceBlocks.map((m) => (
                  <li key={m.blockId} data-testid="partner-maint-item" className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 flex items-center justify-between gap-2">
                    <span><strong>{m.resourceId}</strong> · {m.reason} · {new Date(m.startMs).toISOString().slice(0, 10)}</span>
                    <button
                      data-testid="partner-maint-remove-btn"
                      type="button"
                      onClick={() => removeMaintenanceBlock(m.blockId)}
                      className="text-[#DC2626] font-semibold hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-[#10233F]">{t('v45.partnerRefTitle')}</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={refTargetSvcId}
                onChange={(e) => setRefTargetSvcId(e.target.value)}
                className="flex-1 min-w-[200px] rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2"
              >
                {unifiedCatalog.map((svc) => (
                  <option key={svc.serviceId} value={svc.serviceId}>{svc.name[locale]}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const svc = unifiedCatalog.find((c) => c.serviceId === refTargetSvcId);
                  if (!svc) return;
                  const srcPartner = demoPartners[0];
                  createReferralLink({
                    sourcePartnerId: srcPartner?.partnerId || 'partner-host-demo',
                    sourcePartnerName: srcPartner?.businessName || 'Demo Host Partner',
                    targetServiceId: svc.serviceId,
                    targetProviderId: svc.providerId,
                    commissionRatePercent: 5,
                  });
                  showToast('REFERRAL_CREATED');
                }}
                className="rounded-xl bg-[#0066FF] text-white px-4 py-2 font-semibold"
              >
                {t('v45.partnerRefCreateBtn')}
              </button>
            </div>
            {referralLinks.length === 0 ? (
              <p className="text-xs text-[#64748B]">{t('v45.partnerRefEmpty')}</p>
            ) : (
              <ul className="space-y-2 text-xs tabular-nums">
                {referralLinks.map((rl) => (
                  <li key={rl.referralId} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#0066FF]">{rl.code}</span>
                    <span className="text-[#475569]">{rl.sourcePartnerName} → {rl.targetServiceId}</span>
                    <span className="text-[#64748B]">{rl.clicks} clicks · {rl.conversions} conv · {rl.commissionRatePercent}%</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
