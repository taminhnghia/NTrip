import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Award, Bell, CalendarPlus, Check, FolderPlus, Heart, LogIn, LogOut, Pencil, RotateCcw, Scale, Trash2, X } from 'lucide-react';
import type { DemoBooking, UserRole } from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { DESTINATIONS } from '@/data/destinations';
import { buildCancellationPreview } from '@/services/availabilityService';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV6Store } from '@/stores/useNTripV6Store';
import { APP_CONFIG } from '@/config/appConfig';
import { signOutSession } from '@/services/supabaseAuthClient';
import { PropertyCard } from '@/components/property/PropertyCard';
import { SmartImage } from '@/components/common/SmartImage';
import { getRoleLabelKey } from '@/utils/roleLabel';

const DEMO_ROLES: UserRole[] = [
  'guest', 'traveller', 'creator', 'affiliate', 'partner_applicant',
  'support', 'moderator', 'admin', 'super_admin',
];

function CancellationModal({
  booking,
  onClose,
  onConfirm,
}: {
  booking: DemoBooking;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t, fmtPrice } = useI18n();
  const preview = buildCancellationPreview(booking);
  const policyKey =
    booking.cancellationPolicy === 'strict'
      ? 'cancellation.policyStrict'
      : booking.cancellationPolicy === 'moderate'
        ? 'cancellation.policyModerate'
        : 'cancellation.policyFlexible';

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] w-full max-w-md p-6 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#10233F]">{t('cancellation.previewTitle')}</h2>
          <button type="button" onClick={onClose} aria-label={t('common.close')}>
            <X className="h-4 w-4 text-[#64748B]" />
          </button>
        </div>

        <p className={`text-xs font-semibold ${preview.withinFreeWindow ? 'text-[#16A34A]' : 'text-[#FF681F]'}`}>
          {preview.withinFreeWindow ? t('cancellation.withinFreeWindow') : t('cancellation.outsideFreeWindow')}
          <span className="text-[#64748B] font-normal"> · {t(policyKey)}</span>
        </p>

        <div className="bg-[#F6F8FC] rounded-xl p-4 space-y-2 text-xs tabular-nums">
          <div className="flex justify-between">
            <span className="text-[#64748B]">{t('cancellation.originalPaid')}</span>
            <span className="font-semibold">{fmtPrice(preview.originalPaidVnd)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">{t('cancellation.fee')}</span>
            <span className="text-[#DC2626] font-semibold">-{fmtPrice(preview.cancellationFeeVnd)}</span>
          </div>
          <div className="pt-2 border-t border-[#E2E8F0] flex justify-between text-sm font-bold text-[#10233F]">
            <span>{t('cancellation.estimatedRefund')}</span>
            <span className="text-[#16A34A]">{fmtPrice(preview.estimatedRefundVnd)}</span>
          </div>
        </div>

        <div className="flex gap-2 justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#172B4D]"
          >
            {t('cancellation.keepBooking')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-[#DC2626] text-white px-4 py-2 text-xs font-semibold"
          >
            {t('cancellation.confirmCancel')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { locale, t, lp } = useI18n();
  const user = useNTripStore((s) => s.user);
  const bookings = useNTripStore((s) => s.bookings);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const recentlyViewedIds = useNTripStore((s) => s.recentlyViewedIds);
  const itineraries = useNTripStore((s) => s.itineraries);
  const switchDemoRole = useNTripStore((s) => s.switchDemoRole);
  const clearAuthenticatedUser = useNTripStore((s) => s.clearAuthenticatedUser);
  const resetAllDemoData = useNTripStore((s) => s.resetAllDemoData);
  const showToast = useNTripStore((s) => s.showToast);

  const recentProps = recentlyViewedIds
    .map((id) => PROPERTIES.find((p) => p.id === id))
    .filter(Boolean) as typeof PROPERTIES;

  const handleSignOut = async () => {
    await signOutSession();
    clearAuthenticatedUser();
    showToast(t('v73.msgSignedOut'));
  };

  const accountLinks = [
    { path: '/trips', label: t('v73.myTrips') },
    { path: '/my-tickets', label: t('v73.myTickets') },
    { path: '/vouchers', label: t('v73.myVouchers') },
    { path: '/bookings', label: t('v73.myOrders') },
    { path: '/messages', label: t('v73.myMessages') },
    { path: '/rewards', label: t('v73.myRewards') },
    { path: '/notifications', label: t('v73.myNotifications') },
    { path: '/account/settings', label: t('v73.accountSettings') },
    { path: '/account/security', label: t('v73.accountSecurity') },
    { path: '/support', label: t('v73.supportCenter') },
  ];

  const onboardingLinks = [
    { path: '/partner?type=stay', label: t('v73.onboardingPartnerStay') },
    { path: '/partner?type=tour', label: t('v73.onboardingPartnerTour') },
    { path: '/partner?type=food', label: t('v73.onboardingPartnerFood') },
    { path: '/partner?type=transport', label: t('v73.onboardingPartnerTransport') },
    { path: '/partner?type=service', label: t('v73.onboardingPartnerService') },
    { path: '/creator', label: t('v73.onboardingCreator') },
    { path: '/affiliate/register', label: t('v73.onboardingAffiliate') },
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-[#0066FF] text-white flex items-center justify-center text-2xl font-bold shrink-0">
            {user.isSignedIn ? (user.name || user.email || 'U').slice(0, 1).toUpperCase() : 'G'}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#10233F]">
              {user.isSignedIn ? user.name || user.email : t('v73.guestLabel')}
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">
              {user.isSignedIn ? `${user.email} · ${t(getRoleLabelKey(user.role))}` : t('v73.loginSubtitle')}
            </p>
            {user.isSignedIn && (
              <p className="text-xs text-[#00B8A9] font-semibold mt-1 inline-flex items-center gap-1 tabular-nums">
                <Award className="h-3.5 w-3.5" />
                {t('account.rewardsPoints')}{APP_CONFIG.allowDemoData ? ` (${t('v21.experienceBadge')})` : ''}: {user.rewardsPoints}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 items-center">
          {APP_CONFIG.allowDemoData && (
            <select
              aria-label={t('account.roleSelector')}
              value={user.role}
              onChange={(e) => switchDemoRole(e.target.value as UserRole)}
              className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-2 text-xs font-semibold"
            >
              {DEMO_ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          )}

          {user.isSignedIn ? (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('v73.signOut')}
            </button>
          ) : (
            <>
              <Link
                to={lp('/login')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] px-4 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t('v73.signIn')}
              </Link>
              <Link
                to={lp('/register')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] text-white px-4 py-2 text-xs font-semibold"
              >
                {t('v73.signUp')}
              </Link>
            </>
          )}

          {APP_CONFIG.allowDemoData && (
            <button
              type="button"
              onClick={() => {
                resetAllDemoData();
                showToast(t('common.resetConfirmed'));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('nav.resetDemo')}
            </button>
          )}
        </div>
      </div>

      {/* Quick account grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t('v73.myTrips'), count: bookings.length, to: '/trips' },
          { label: t('account.wishlistTitle'), count: wishlistIds.length, to: '/wishlist' },
          { label: t('account.myItineraries'), count: itineraries.length, to: '/planner' },
          { label: t('v73.myRewards'), count: user.rewardsPoints, to: '/rewards' },
        ].map((card) => (
          <Link key={card.to} to={lp(card.to)} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 hover:border-[#0066FF] transition-colors">
            <div className="text-xs text-[#64748B] mb-1">{card.label}</div>
            <div className="text-2xl font-bold text-[#10233F] tabular-nums">{card.count}</div>
          </Link>
        ))}
      </div>

      {recentProps.length > 0 && (
        <section>
          <h2 className="text-xl font-bold text-[#10233F] mb-4">{t('account.recentlyViewed')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentProps.slice(0, 4).map((p) => <PropertyCard key={p.id} property={p} />)}
          </div>
        </section>
      )}

      {/* Localized account links — zero (VI)/(EN)/(ZH)/(JA) suffixes */}
      <div className="flex flex-wrap gap-3 text-xs font-semibold">
        {accountLinks.map((item) => (
          <Link key={item.path} to={lp(item.path)} className="rounded-xl bg-white border border-[#E2E8F0] px-4 py-2.5 hover:border-[#0066FF]">
            {item.label}
          </Link>
        ))}
      </div>

      {/* Unified Partner, Creator & Affiliate Onboarding */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-3">
        <div>
          <h2 className="text-base font-bold text-[#10233F]">{t('v73.onboardingTitle')}</h2>
          <p className="text-xs text-[#64748B] mt-0.5">{t('v73.onboardingSubtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2.5 text-xs font-semibold">
          {onboardingLinks.map((item) => (
            <Link key={item.path} to={lp(item.path)} className="rounded-xl bg-[#F6F8FC] border border-[#E2E8F0] px-3.5 py-2 hover:border-[#0066FF] hover:text-[#0066FF]">
              {item.label}
            </Link>
          ))}
        </div>
      </section>

      {/* Customer Travel Preferences & Privacy Panel */}
      <CustomerSuperAppPanel />
    </div>
  );
}

function CustomerSuperAppPanel() {
  const { locale, t, fmtPrice } = useI18n();
  const user = useNTripStore((s) => s.user);
  const bookings = useNTripStore((s) => s.bookings);
  const showToast = useNTripStore((s) => s.showToast);
  const companions = useNTripV6Store((s) => s.companions);
  const addCompanion = useNTripV6Store((s) => s.addCompanion);
  const removeCompanion = useNTripV6Store((s) => s.removeCompanion);
  const savedDestinations = useNTripV6Store((s) => s.savedDestinations);
  const toggleSavedDestination = useNTripV6Store((s) => s.toggleSavedDestination);
  const travelPrefs = useNTripV6Store((s) => s.travelPrefs);
  const updateTravelPrefs = useNTripV6Store((s) => s.updateTravelPrefs);
  const marketingPrefs = useNTripV6Store((s) => s.marketingPrefs);
  const updateMarketingPrefs = useNTripV6Store((s) => s.updateMarketingPrefs);
  const deletionRequestedAtIso = useNTripV6Store((s) => s.deletionRequestedAtIso);
  const recordDeletionRequest = useNTripV6Store((s) => s.recordDeletionRequest);
  const clearDeletionRequest = useNTripV6Store((s) => s.clearDeletionRequest);

  const [companionName, setCompanionName] = useState('');
  const [confirmPhrase, setConfirmPhrase] = useState('');

  const handleExportMyData = () => {
    const payload = {
      exportedAtIso: new Date().toISOString(),
      mode: APP_CONFIG.mode,
      profile: { name: user.name, email: user.email, role: user.role },
      savedDestinations,
      companions,
      travelPrefs,
      marketingPrefs,
      bookingCount: bookings.length,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ntrip-my-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('v90.exportedDataToast'));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Saved Destinations & Travel Preferences */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v90.savedDestPrefsTitle')}</h2>
        <div className="flex flex-wrap gap-2">
          {DESTINATIONS.slice(0, 8).map((dest) => {
            const active = savedDestinations.includes(dest.slug);
            return (
              <button
                key={dest.slug}
                type="button"
                onClick={() => toggleSavedDestination(dest.slug)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  active ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] bg-white text-[#64748B]'
                }`}
              >
                {active ? '★ ' : ''}{dest.name[locale] || dest.name.vi}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-[#F1F5F9]">
          <select
            aria-label={t('v73.paceLabel')}
            value={travelPrefs.pace}
            onChange={(e) => updateTravelPrefs({ pace: e.target.value as typeof travelPrefs.pace })}
            className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-2"
          >
            <option value="relaxed">{t('v90.paceRelaxed')}</option>
            <option value="balanced">{t('v90.paceBalanced')}</option>
            <option value="packed">{t('v90.pacePacked')}</option>
          </select>
          <select
            aria-label={t('v73.budgetLabel')}
            value={travelPrefs.budgetBand}
            onChange={(e) => updateTravelPrefs({ budgetBand: e.target.value as typeof travelPrefs.budgetBand })}
            className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-2"
          >
            <option value="budget">{t('v90.budgetBudget')}</option>
            <option value="mid">{t('v90.budgetMid')}</option>
            <option value="luxury">{t('v90.budgetLuxury')}</option>
          </select>
          <select
            aria-label={t('v90.savedDestPrefsTitle')}
            value={travelPrefs.preferredStyle}
            onChange={(e) => updateTravelPrefs({ preferredStyle: e.target.value as typeof travelPrefs.preferredStyle })}
            className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-2"
          >
            <option value="mountain">{t('v90.styleMountain')}</option>
            <option value="beach">{t('v90.styleBeach')}</option>
            <option value="city">{t('v90.styleCity')}</option>
            <option value="culture">{t('v90.styleCulture')}</option>
            <option value="food">{t('v90.styleFood')}</option>
          </select>
        </div>
      </section>

      {/* Travel Companions */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v90.companionsTitle')} ({companions.length})</h2>
        <div className="flex gap-2">
          <input
            value={companionName}
            onChange={(e) => setCompanionName(e.target.value)}
            placeholder={t('v90.companionPlaceholder')}
            className="flex-1 h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              if (!companionName.trim()) return;
              addCompanion({ fullName: companionName.trim(), relationship: 'family', nationality: 'VN', dietaryNotes: '' });
              setCompanionName('');
              showToast(t('v90.companionAddedToast'));
            }}
            className="h-9 px-3 rounded-xl bg-[#0066FF] text-white text-xs font-semibold"
          >
            {t('v90.addBtn')}
          </button>
        </div>
        <ul className="space-y-1.5 text-xs">
          {companions.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-lg bg-[#F6F8FC] px-3 py-2">
              <span><strong>{c.fullName}</strong></span>
              <button type="button" onClick={() => removeCompanion(c.id)} className="text-[#DC2626] hover:underline">{t('v90.removeBtn')}</button>
            </li>
          ))}
        </ul>
      </section>

      {/* Payment & Refund History Summary */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v90.paymentHistoryTitle')} ({bookings.length})</h2>
        {bookings.length === 0 ? (
          <p className="text-xs text-[#64748B]">{t('v90.paymentHistoryEmpty')}</p>
        ) : (
          <ul className="space-y-1.5 text-xs tabular-nums">
            {bookings.slice(0, 5).map((b) => (
              <li key={b.id} className="flex items-center justify-between py-1.5 border-b border-[#F1F5F9] last:border-0">
                <span>#{b.reference} · {b.paymentStatus}</span>
                <strong>{fmtPrice(b.priceSnapshot.totalPayableVnd)}</strong>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Privacy, Consent & GDPR Account Controls */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#10233F]">{t('v90.privacyHeading')}</h2>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={marketingPrefs.emailPromotions && !marketingPrefs.unsubscribedAll}
              onChange={(e) => updateMarketingPrefs({ emailPromotions: e.target.checked })}
            />
            {t('v90.marketingOffers')}
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={marketingPrefs.unsubscribedAll}
              onChange={(e) => updateMarketingPrefs({ unsubscribedAll: e.target.checked })}
            />
            {t('v90.unsubAllEmails')}
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9]">
          <button
            type="button"
            onClick={handleExportMyData}
            className="h-9 px-3 rounded-xl border border-[#E2E8F0] text-xs font-semibold hover:border-[#0066FF]"
          >
            {t('v90.exportMyDataJson')}
          </button>
          {deletionRequestedAtIso ? (
            <button
              type="button"
              onClick={clearDeletionRequest}
              className="h-9 px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold"
            >
              {t('v90.deletionUndoBtn')}
            </button>
          ) : (
            <>
              <input
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                placeholder={t('v90.deletePhrasePlaceholder')}
                className="h-9 rounded-xl border border-[#E2E8F0] px-2.5 text-[11px] w-44"
              />
              <button
                type="button"
                onClick={() => {
                  if (confirmPhrase.trim() !== 'DELETE MY ACCOUNT') {
                    showToast(t('v90.deletePhraseRequiredToast'));
                    return;
                  }
                  recordDeletionRequest();
                  setConfirmPhrase('');
                  showToast(t('v90.deleteRecordedToast'));
                }}
                className="h-9 px-3 rounded-xl border border-[#FECACA] text-[#DC2626] text-xs font-semibold hover:bg-red-50"
              >
                {t('v90.requestDeletionBtn')}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export function TripsPage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const bookings = useNTripStore((s) => s.bookings);
  const cancelBooking = useNTripStore((s) => s.cancelBooking);
  const showToast = useNTripStore((s) => s.showToast);
  const [cancelTarget, setCancelTarget] = useState<DemoBooking | null>(null);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('nav.trips')}</h1>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link to={lp('/my-bookings')} className="rounded-xl border border-[#0066FF]/40 bg-[#F0F7FF] hover:border-[#0066FF] px-3 py-1.5 text-[#0066FF]">
            {t('stay.myBookingsTitle')}
          </Link>
          <Link to={lp('/service-bookings')} className="rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] px-3 py-1.5 text-[#172B4D]">
            {t('mkt.serviceBookingsTitle')}
          </Link>
          <Link to={lp('/my-tickets')} className="rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] px-3 py-1.5 text-[#172B4D]">
            {t('mkt.myTicketsLink')}
          </Link>
          <Link to={lp('/my-rentals')} className="rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] px-3 py-1.5 text-[#172B4D]">
            {t('mkt.myRentalsLink')}
          </Link>
          <Link to={lp('/my-activities')} className="rounded-xl border border-[#E2E8F0] bg-white hover:border-[#0066FF] px-3 py-1.5 text-[#172B4D]">
            {t('mkt.myActivitiesLink')}
          </Link>
        </div>
      </div>
      {bookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
          <p className="text-sm text-[#64748B] mb-5">{t('account.emptyTrips')}</p>
          <Link to={lp('/stays')} className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white">
            {t('nav.stays')}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
              <div className="flex gap-4 items-center min-w-0">
                <div className="w-24 h-20 rounded-xl overflow-hidden shrink-0">
                  <SmartImage src={b.propertyImage} alt={b.propertyName[locale]} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-[#64748B] tabular-nums">
                    #{b.reference} · {b.bookingStatus} · {b.paymentStatus}
                  </div>
                  <Link to={lp(`/bookings/${b.id}`)} className="font-bold text-base text-[#10233F] hover:text-[#0066FF] line-clamp-1">
                    {b.propertyName[locale]}
                  </Link>
                  <div className="text-xs text-[#64748B] tabular-nums mt-0.5">
                    {b.checkIn} → {b.checkOut} ·{' '}
                    {b.allocations?.length
                      ? b.allocations.map((a) => `${a.quantity}× ${a.roomName[locale]}`).join(' + ')
                      : b.roomName[locale]}
                  </div>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0">
                <div className="text-base font-bold text-[#10233F] tabular-nums">
                  {fmtPrice((b.priceSnapshot ?? b.breakdown).totalPayableVnd)}
                </div>
                {b.bookingStatus !== 'CANCELLED' ? (
                  <button
                    type="button"
                    onClick={() => setCancelTarget(b)}
                    className="rounded-xl border border-[#DC2626]/30 text-[#DC2626] px-3 py-1.5 text-xs font-semibold hover:bg-red-50"
                  >
                    {t('booking.cancelBooking')}
                  </button>
                ) : (
                  <span className="text-xs font-semibold text-[#64748B]">{t('booking.cancelledLabel')}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {cancelTarget && (
        <CancellationModal
          booking={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onConfirm={() => {
            const res = cancelBooking(cancelTarget.id);
            showToast(res.alreadyCancelled ? t('cancellation.alreadyCancelled') : t('booking.cancelledLabel'));
            setCancelTarget(null);
          }}
        />
      )}
    </div>
  );
}

export function BookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { locale, t, fmtPrice, lp } = useI18n();
  const bookings = useNTripStore((s) => s.bookings);
  const cancelBooking = useNTripStore((s) => s.cancelBooking);
  const showToast = useNTripStore((s) => s.showToast);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const booking = bookings.find((b) => b.id === id);

  if (!booking) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-xl font-bold mb-4">{t('common.notFoundTitle')}</h1>
        <Link to={lp('/trips')} className="rounded-xl bg-[#0066FF] px-5 py-2.5 text-sm font-semibold text-white">
          {t('nav.trips')}
        </Link>
      </div>
    );
  }

  const snap = booking.priceSnapshot ?? booking.breakdown;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-8 space-y-6">
        <div>
          <div className="text-xs text-[#64748B] tabular-nums">
            #{booking.reference} · {booking.bookingStatus} · {booking.paymentStatus} · {APP_CONFIG.allowDemoData ? t('v73.demoTxLabel') : t('v73.recordTxLabel')}
          </div>
          <h1 className="text-2xl font-bold text-[#10233F] mt-1">{booking.propertyName[locale]}</h1>
          <p className="text-sm text-[#64748B] tabular-nums mt-1">
            {booking.checkIn} → {booking.checkOut} · {booking.adults} + {booking.children}
          </p>
        </div>

        {/* Room Allocations */}
        <div className="bg-[#F6F8FC] rounded-2xl p-4 space-y-2 text-xs">
          <div className="font-bold text-[#10233F]">{t('property.roomComparison')}</div>
          {(booking.allocations ?? []).map((a, idx) => (
            <div key={idx} className="flex justify-between tabular-nums">
              <span>{a.quantity}× {a.roomName[locale]}</span>
              <span className="text-[#64748B]">{fmtPrice(a.nightlyBaseAverageVnd)} {t('property.perNight')}</span>
            </div>
          ))}
        </div>

        {/* Immutable Pricing Snapshot */}
        <div className="bg-[#F6F8FC] rounded-2xl p-4 space-y-2 text-xs tabular-nums">
          <div className="flex justify-between">
            <span className="text-[#64748B]">{t('booking.travellerName')}</span>
            <span className="font-semibold">{booking.travellerName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">{t('booking.travellerEmail')}</span>
            <span>{booking.travellerEmail}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">{t('cancellation.deadline')}</span>
            <span>{booking.cancellationDeadlineIso.slice(0, 10)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">{t('booking.roomSubtotal', { nights: snap.nights, rooms: snap.rooms })}</span>
            <span>{fmtPrice(snap.nightlyBaseSumVnd)}</span>
          </div>
          {snap.promoDiscountVnd > 0 && (
            <div className="flex justify-between text-[#16A34A]">
              <span>{t('booking.promoDiscount')}</span>
              <span>-{fmtPrice(snap.promoDiscountVnd)}</span>
            </div>
          )}
          {snap.voucherDiscountVnd > 0 && (
            <div className="flex justify-between text-[#16A34A]">
              <span>{t('booking.voucherDiscount')}</span>
              <span>-{fmtPrice(snap.voucherDiscountVnd)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-sm text-[#10233F] pt-2 border-t border-[#E2E8F0]">
            <span>{t('booking.totalAmount')}</span>
            <span>{fmtPrice(snap.totalPayableVnd)}</span>
          </div>
        </div>

        {/* Timeline */}
        {booking.timeline && booking.timeline.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-xs font-bold text-[#10233F]">{t('cancellation.timelineTitle')}</h2>
            <div className="space-y-1.5 text-xs text-[#64748B]">
              {booking.timeline.map((ev, idx) => (
                <div key={idx} className="flex justify-between tabular-nums">
                  <span className="font-medium text-[#172B4D]">{ev.status}</span>
                  <span>{ev.timestamp.slice(0, 16).replace('T', ' ')}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3">
          {booking.bookingStatus !== 'CANCELLED' && (
            <button
              type="button"
              onClick={() => setShowCancelModal(true)}
              className="rounded-xl border border-[#DC2626] text-[#DC2626] px-4 py-2 text-xs font-semibold"
            >
              {t('booking.cancelBooking')}
            </button>
          )}
          <Link to={lp('/trips')} className="rounded-xl bg-[#10233F] text-white px-4 py-2 text-xs font-semibold">
            {t('common.back')}
          </Link>
        </div>
      </div>

      {showCancelModal && (
        <CancellationModal
          booking={booking}
          onClose={() => setShowCancelModal(false)}
          onConfirm={() => {
            const res = cancelBooking(booking.id);
            showToast(res.alreadyCancelled ? t('cancellation.alreadyCancelled') : t('booking.cancelledLabel'));
            setShowCancelModal(false);
          }}
        />
      )}
    </div>
  );
}

export function WishlistPage() {
  const { locale, t, lp } = useI18n();
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const wishlistCollections = useNTripStore((s) => s.wishlistCollections);
  const createWishlistCollection = useNTripStore((s) => s.createWishlistCollection);
  const renameWishlistCollection = useNTripStore((s) => s.renameWishlistCollection);
  const deleteWishlistCollection = useNTripStore((s) => s.deleteWishlistCollection);
  const toggleWishlist = useNTripStore((s) => s.toggleWishlist);
  const togglePropertyInCollection = useNTripStore((s) => s.togglePropertyInCollection);
  const movePropertyBetweenCollections = useNTripStore((s) => s.movePropertyBetweenCollections);
  const setWishlistPropertyNote = useNTripStore((s) => s.setWishlistPropertyNote);
  const toggleCompare = useNTripStore((s) => s.toggleCompare);
  const compareIds = useNTripStore((s) => s.compareIds);
  const itineraries = useNTripStore((s) => s.itineraries);
  const upsertItinerary = useNTripStore((s) => s.upsertItinerary);
  const showToast = useNTripStore((s) => s.showToast);

  const [selectedColId, setSelectedColId] = useState<string>('all');
  const [newColName, setNewColName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [destFilter, setDestFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'rating_desc'>('newest');

  const activeCollection = selectedColId === 'all'
    ? null
    : wishlistCollections.find((c) => c.id === selectedColId) ?? null;

  const baseIds = activeCollection ? activeCollection.propertyIds : wishlistIds;
  const savedProps = baseIds
    .map((id) => PROPERTIES.find((p) => p.id === id))
    .filter(Boolean) as typeof PROPERTIES;

  const availableDestSlugs = Array.from(new Set(savedProps.map((p) => p.destinationSlug)));

  const visibleProps = savedProps
    .filter((p) => destFilter === 'all' || p.destinationSlug === destFilter)
    .sort((a, b) => {
      if (sortBy === 'price_asc') return getDiscountedNightlyPrice(a.basePriceVnd, a.discountPercent) - getDiscountedNightlyPrice(b.basePriceVnd, b.discountPercent);
      if (sortBy === 'price_desc') return getDiscountedNightlyPrice(b.basePriceVnd, b.discountPercent) - getDiscountedNightlyPrice(a.basePriceVnd, a.discountPercent);
      if (sortBy === 'rating_desc') return b.rating - a.rating;
      return 0;
    });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newColName.trim();
    if (!trimmed) return;
    const id = createWishlistCollection(trimmed);
    setNewColName('');
    setSelectedColId(id);
  };

  const handleAddToTrip = (prop: typeof PROPERTIES[number]) => {
    const first = itineraries[0];
    if (!first) return;
    const dest = DESTINATIONS.find((d) => d.slug === prop.destinationSlug);
    const updatedDays = [...first.days];
    if (updatedDays[0]) {
      updatedDays[0] = {
        ...updatedDays[0],
        activities: [
          ...updatedDays[0].activities,
          {
            id: `act-wl-${Date.now()}`,
            time: '14:00',
            slot: 'afternoon',
            type: 'stay',
            title: prop.name[locale],
            note: dest?.name[locale] ?? '',
            estimatedCostVnd: getDiscountedNightlyPrice(prop.basePriceVnd, prop.discountPercent),
            propertySlug: prop.slug,
          },
        ],
      };
    }
    upsertItinerary({ ...first, days: updatedDays });
    showToast(t('wishlist.addToItinerary'));
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#10233F]">{t('account.wishlistTitle')}</h1>
          <p className="text-xs text-[#64748B] mt-1 tabular-nums">
            {t('wishlist.itemsCount', { count: visibleProps.length })}
          </p>
        </div>

        {/* Create new collection */}
        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder={t('wishlist.createPlaceholder')}
            className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs w-48 sm:w-56"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            {t('wishlist.createBtn')}
          </button>
        </form>
      </div>

      {/* Collection tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedColId('all')}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors tabular-nums ${
            selectedColId === 'all' ? 'bg-[#10233F] text-white' : 'bg-white border border-[#E2E8F0] text-[#172B4D] hover:bg-[#F6F8FC]'
          }`}
        >
          {t('wishlist.allSaved')} ({wishlistIds.length})
        </button>
        {wishlistCollections.map((col) => (
          <button
            key={col.id}
            type="button"
            onClick={() => setSelectedColId(col.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors tabular-nums ${
              selectedColId === col.id ? 'bg-[#0066FF] text-white' : 'bg-white border border-[#E2E8F0] text-[#172B4D] hover:bg-[#F6F8FC]'
            }`}
          >
            {col.name} ({col.propertyIds.length})
          </button>
        ))}
      </div>

      {/* Active Collection Actions & Filter/Sort Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-[#E2E8F0] p-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {activeCollection ? (
            renamingId === activeCollection.id ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  className="rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    renameWishlistCollection(activeCollection.id, renameText);
                    setRenamingId(null);
                  }}
                  className="rounded-lg bg-[#0066FF] text-white px-2.5 py-1.5 font-semibold"
                >
                  {t('common.save')}
                </button>
                <button
                  type="button"
                  onClick={() => setRenamingId(null)}
                  className="rounded-lg border border-[#E2E8F0] px-2 py-1.5"
                >
                  {t('common.cancel')}
                </button>
              </div>
            ) : (
              <>
                <span className="font-bold text-[#10233F]">{activeCollection.name}</span>
                {activeCollection.isDefault && (
                  <span className="text-[11px] text-[#64748B]">· {t('wishlist.defaultBadge')}</span>
                )}
                <button
                  type="button"
                  onClick={() => { setRenamingId(activeCollection.id); setRenameText(activeCollection.name); }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#F6F8FC]"
                >
                  <Pencil className="h-3 w-3" />
                  {t('wishlist.renameBtn')}
                </button>
                {!activeCollection.isDefault && (
                  confirmDeleteId === activeCollection.id ? (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-2.5 py-1 text-[11px] text-[#991B1B]">
                      <span>{t('wishlist.confirmDelete', { name: activeCollection.name })}</span>
                      <button
                        type="button"
                        onClick={() => {
                          deleteWishlistCollection(activeCollection.id);
                          setConfirmDeleteId(null);
                          setSelectedColId('all');
                        }}
                        className="font-bold underline"
                      >
                        {t('wishlist.deleteBtn')}
                      </button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="underline">
                        {t('common.cancel')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeCollection.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] text-[#DC2626] px-2.5 py-1 text-[11px] font-semibold hover:bg-red-50"
                    >
                      <Trash2 className="h-3 w-3" />
                      {t('wishlist.deleteBtn')}
                    </button>
                  )
                )}
              </>
            )
          ) : (
            <span className="font-semibold text-[#10233F]">{t('wishlist.collectionsTitle')}</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={destFilter}
            onChange={(e) => setDestFilter(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-1.5 text-xs"
          >
            <option value="all">{t('wishlist.filterAllDest')}</option>
            {availableDestSlugs.map((slug) => {
              const d = DESTINATIONS.find((x) => x.slug === slug);
              return <option key={slug} value={slug}>{d?.name[locale] ?? slug}</option>;
            })}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-1.5 text-xs"
          >
            <option value="newest">{t('wishlist.sortNewest')}</option>
            <option value="price_asc">{t('wishlist.sortPriceAsc')}</option>
            <option value="price_desc">{t('wishlist.sortPriceDesc')}</option>
            <option value="rating_desc">{t('wishlist.sortRatingDesc')}</option>
          </select>
        </div>
      </div>

      {/* Items Grid */}
      {visibleProps.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
          <p className="text-sm text-[#64748B] mb-5">
            {activeCollection ? t('wishlist.emptyCollection') : t('account.emptyWishlist')}
          </p>
          <Link to={lp('/stays')} className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white">
            {t('nav.stays')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {visibleProps.map((p) => {
            const noteOwnerCol = activeCollection ?? wishlistCollections.find((c) => c.propertyIds.includes(p.id));
            const currentNote = noteOwnerCol?.notes[p.id] ?? '';
            const isCompared = compareIds.includes(p.id);

            return (
              <div key={p.id} className="space-y-2">
                <PropertyCard property={p} />
                <div className="bg-white rounded-xl border border-[#E2E8F0] p-3 space-y-2 text-xs">
                  {activeCollection && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#64748B] shrink-0">{t('wishlist.moveToLabel')}</span>
                      <select
                        value={activeCollection.id}
                        onChange={(e) => movePropertyBetweenCollections(activeCollection.id, e.target.value, p.id)}
                        className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] px-2 py-1 text-[11px] min-w-0 flex-1"
                      >
                        {wishlistCollections.map((targetCol) => (
                          <option key={targetCol.id} value={targetCol.id}>{targetCol.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {noteOwnerCol && (
                    <textarea
                      rows={2}
                      defaultValue={currentNote}
                      onBlur={(e) => {
                        if (e.target.value !== currentNote) {
                          setWishlistPropertyNote(noteOwnerCol.id, p.id, e.target.value);
                          showToast(t('wishlist.noteSaved'));
                        }
                      }}
                      placeholder={t('wishlist.notePlaceholder')}
                      className="w-full rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] px-2.5 py-1.5 text-[11px] resize-none"
                    />
                  )}

                  <div className="flex items-center justify-between gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAddToTrip(p)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F6F8FC] hover:bg-[#E8EFFA] px-2 py-1 text-[11px] font-semibold text-[#172B4D]"
                    >
                      <CalendarPlus className="h-3 w-3 text-[#00B8A9]" />
                      {t('wishlist.addToItinerary')}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCompare(p.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                        isCompared ? 'bg-[#0066FF]/10 text-[#0066FF]' : 'bg-[#F6F8FC] text-[#172B4D] hover:bg-[#E8EFFA]'
                      }`}
                    >
                      <Scale className="h-3 w-3" />
                      {t('wishlist.compareBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => activeCollection ? togglePropertyInCollection(activeCollection.id, p.id) : toggleWishlist(p.id)}
                      aria-label={t('wishlist.removeBtn')}
                      className="rounded-lg p-1 text-[#DC2626] hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ComparePage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const compareIds = useNTripStore((s) => s.compareIds);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const toggleWishlist = useNTripStore((s) => s.toggleWishlist);
  const clearCompare = useNTripStore((s) => s.clearCompare);
  const toggleCompare = useNTripStore((s) => s.toggleCompare);
  const [diffOnly, setDiffOnly] = useState(false);

  const items = compareIds.map((id) => PROPERTIES.find((p) => p.id === id)).filter(Boolean) as typeof PROPERTIES;

  const rows: Array<{ key: string; label: string; values: string[]; render?: (idx: number) => React.ReactNode }> = [
    {
      key: 'nightly',
      label: t('compare.nightlyAvg'),
      values: items.map((p) => String(getDiscountedNightlyPrice(p.basePriceVnd, p.discountPercent))),
      render: (idx) => (
        <span className="font-bold text-[#10233F]">
          {fmtPrice(getDiscountedNightlyPrice(items[idx].basePriceVnd, items[idx].discountPercent))}
        </span>
      ),
    },
    {
      key: 'rating',
      label: t('compare.rating'),
      values: items.map((p) => `${p.rating.toFixed(1)} (${p.reviewCount})`),
    },
    {
      key: 'guests',
      label: t('hero.guestsLabel'),
      values: items.map((p) => String(p.guestCapacity)),
    },
    {
      key: 'beds',
      label: t('compare.beds'),
      values: items.map((p) => `${p.bedroomCount} / ${p.bathroomCount}`),
    },
    {
      key: 'area',
      label: t('compare.area'),
      values: items.map((p) => `${p.floorAreaSqm} m²`),
    },
    {
      key: 'distance',
      label: t('compare.distance'),
      values: items.map((p) => `${p.distanceToCenterKm.toFixed(1)} km`),
    },
    {
      key: 'cancel',
      label: t('compare.cancellation'),
      values: items.map((p) => (p.freeCancellation ? t('property.freeCancellation') : p.cancellationPolicy)),
    },
    {
      key: 'instant',
      label: t('compare.instantBook'),
      values: items.map((p) => (p.instantBooking ? 'yes' : 'no')),
      render: (idx) => (items[idx].instantBooking ? <Check className="h-4 w-4 text-[#16A34A]" /> : '—'),
    },
    {
      key: 'amenities',
      label: t('compare.amenitiesCount'),
      values: items.map((p) => String(p.amenities.length)),
    },
  ];

  const visibleRows = diffOnly
    ? rows.filter((r) => new Set(r.values).size > 1)
    : rows;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('nav.compare')} ({items.length})</h1>
        {items.length > 0 && (
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#172B4D] cursor-pointer">
              <input
                type="checkbox"
                checked={diffOnly}
                onChange={(e) => setDiffOnly(e.target.checked)}
                className="rounded accent-[#0066FF]"
              />
              {t('compare.highlightDiff')}
            </label>
            <button type="button" onClick={clearCompare} className="text-xs font-semibold text-[#DC2626] hover:underline">
              {t('search.clearAll')}
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center space-y-4">
          <p className="text-sm text-[#64748B]">{t('compare.emptyDesc')}</p>
          <Link to={lp('/stays')} className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white">
            {t('nav.stays')}
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E2E8F0]">
              <tr>
                <th className="p-4 w-44 text-xs font-semibold text-[#64748B]">{t('compare.metric')}</th>
                {items.map((p) => {
                  const saved = wishlistIds.includes(p.id);
                  return (
                    <th key={p.id} className="p-4 min-w-[220px] align-top">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <Link to={lp(`/stays/${p.slug}`)} className="font-bold text-[#10233F] hover:text-[#0066FF] line-clamp-2">
                          {p.name[locale]}
                        </Link>
                        <div className="flex items-center gap-1 shrink-0">
                          <button type="button" onClick={() => toggleWishlist(p.id)} aria-label={t('property.save')}>
                            <Heart className={`h-4 w-4 ${saved ? 'fill-[#FF681F] text-[#FF681F]' : 'text-[#64748B]'}`} />
                          </button>
                          <button type="button" onClick={() => toggleCompare(p.id)} aria-label={t('compare.remove')}>
                            <Trash2 className="h-4 w-4 text-[#64748B]" />
                          </button>
                        </div>
                      </div>
                      <Link
                        to={lp(`/stays/${p.slug}`)}
                        className="inline-flex rounded-lg bg-[#0066FF] text-white px-3 py-1.5 text-[11px] font-semibold"
                      >
                        {t('compare.viewAndBook')}
                      </Link>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
              {visibleRows.map((row) => (
                <tr key={row.key}>
                  <td className="p-4 text-xs font-semibold text-[#64748B]">{row.label}</td>
                  {items.map((p, idx) => (
                    <td key={p.id} className="p-4 text-xs text-[#172B4D]">
                      {row.render ? row.render(idx) : row.values[idx]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const { locale, t, lp } = useI18n();
  const notifications = useNTripStore((s) => s.notifications);
  const markAllRead = useNTripStore((s) => s.markAllNotificationsRead);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#10233F] inline-flex items-center gap-2">
          <Bell className="h-5 w-5 text-[#0066FF]" />
          {t('nav.notifications')}
        </h1>
        <button type="button" onClick={markAllRead} className="text-xs font-semibold text-[#0066FF] hover:underline">
          {t('common.apply')}
        </button>
      </div>
      <div className="space-y-3">
        {notifications.map((n) => (
          <Link
            key={n.id}
            to={n.link ? lp(n.link) : lp('/')}
            className={`block rounded-2xl border p-4 transition-colors ${
              n.read ? 'bg-white border-[#E2E8F0]' : 'bg-[#E8EFFA]/60 border-[#0066FF]/30'
            }`}
          >
            <div className="font-semibold text-sm text-[#10233F]">{n.title[locale]}</div>
            <p className="text-xs text-[#64748B] mt-1">{n.body[locale]}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
