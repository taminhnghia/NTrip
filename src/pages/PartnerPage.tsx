import { useState } from 'react';
import { CheckCircle2, Shield } from 'lucide-react';
import type { PropertyCategory } from '@/types';
import { APP_CONFIG } from '@/config/appConfig';
import { DESTINATIONS } from '@/data/destinations';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';

export function PartnerPage() {
  const { locale, t } = useI18n();
  const addPartnerApplication = useNTripStore((s) => s.addPartnerApplication);
  const applications = useNTripStore((s) => s.partnerApplications);

  const [businessName, setBusinessName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyCategory>('homestay');
  const [destination, setDestination] = useState(DESTINATIONS[3]?.name.vi || 'Đà Lạt');
  const [roomCount, setRoomCount] = useState(6);
  const [expectedOpeningDate, setExpectedOpeningDate] = useState('2027-01-15');
  const [existingSoftware, setExistingSoftware] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addPartnerApplication({
      id: `pa-${Date.now()}`,
      businessName,
      contactPerson,
      email,
      phone,
      propertyType,
      destination,
      roomCount,
      expectedOpeningDate,
      existingSoftware,
      notes,
      submittedAt: new Date().toISOString(),
      status: 'demo_received',
    });
    setSubmitted(true);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="bg-[#10233F] text-white rounded-3xl p-8 sm:p-12">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight max-w-2xl mb-4">
          {t('partner.headline')}
        </h1>
        <p className="text-base text-white/80 max-w-2xl leading-relaxed">{t('partner.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-8">
          <h2 className="text-xl font-bold text-[#10233F] mb-5">{t('partner.formTitle')}</h2>

          {submitted ? (
            <div className="rounded-2xl bg-green-50 border border-green-200 p-6 text-center space-y-3">
              <CheckCircle2 className="h-10 w-10 text-[#16A34A] mx-auto" />
              <h3 className="font-bold text-[#10233F]">{t('partner.successTitle')}</h3>
              <p className="text-sm text-[#64748B]">{t('partner.successDesc')}</p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="rounded-xl bg-[#0066FF] text-white px-5 py-2 text-xs font-semibold"
              >
                + Submit another (Demo)
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.businessName')}</label>
                  <input required value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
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
                  <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.propertyType')}</label>
                  <select value={propertyType} onChange={(e) => setPropertyType(e.target.value as PropertyCategory)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm">
                    {(['homestay', 'villa', 'hotel', 'resort', 'apartment', 'glamping', 'farmstay'] as PropertyCategory[]).map((c) => (
                      <option key={c} value={c}>{t(`categories.${c}`)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#64748B] mb-1">{t('partner.destination')}</label>
                  <select value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm">
                    {DESTINATIONS.map((d) => <option key={d.id} value={d.name[locale]}>{d.name[locale]}</option>)}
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
                <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2.5 text-sm" />
              </div>
              <button type="submit" className="w-full h-12 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold">
                {t('partner.submit')}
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
              NTrip Pro URL: {APP_CONFIG.ntripProUrl ? 'Configured' : 'Not configured (Demo mode)'}
            </p>
          </div>

          {applications.length > 0 && (
            <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6">
              <h3 className="font-bold text-sm text-[#10233F] mb-3">Saved Demo Applications ({applications.length})</h3>
              <ul className="space-y-2 text-xs">
                {applications.map((a) => (
                  <li key={a.id} className="rounded-xl bg-[#F6F8FC] p-3">
                    <div className="font-semibold text-[#172B4D]">{a.businessName}</div>
                    <div className="text-[#64748B]">{a.destination} · {a.roomCount} rooms</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
