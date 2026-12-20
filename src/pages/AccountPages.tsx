import { Link, useParams } from 'react-router-dom';
import { Award, Bell, Check, LogIn, LogOut, RotateCcw, Trash2 } from 'lucide-react';
import type { UserRole } from '@/types';
import { PROPERTIES } from '@/data/propertiesSeed';
import { getDiscountedNightlyPrice } from '@/services/pricingService';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { PropertyCard } from '@/components/property/PropertyCard';
import { SmartImage } from '@/components/common/SmartImage';

const DEMO_ROLES: UserRole[] = [
  'guest', 'traveller', 'creator', 'affiliate', 'partner_applicant',
  'support', 'moderator', 'admin', 'super_admin',
];

export function ProfilePage() {
  const { locale, t, lp } = useI18n();
  const user = useNTripStore((s) => s.user);
  const bookings = useNTripStore((s) => s.bookings);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const recentlyViewedIds = useNTripStore((s) => s.recentlyViewedIds);
  const itineraries = useNTripStore((s) => s.itineraries);
  const switchDemoRole = useNTripStore((s) => s.switchDemoRole);
  const toggleSignIn = useNTripStore((s) => s.toggleSignIn);
  const resetAllDemoData = useNTripStore((s) => s.resetAllDemoData);
  const showToast = useNTripStore((s) => s.showToast);

  const recentProps = recentlyViewedIds
    .map((id) => PROPERTIES.find((p) => p.id === id))
    .filter(Boolean) as typeof PROPERTIES;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-2xl bg-[#0066FF] text-white flex items-center justify-center text-2xl font-bold shrink-0">
            {user.isSignedIn ? user.name.slice(0, 1) : 'G'}
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#10233F]">
              {user.isSignedIn ? user.name : 'Guest'}
            </h1>
            <p className="text-xs text-[#64748B] mt-0.5">{user.email} · {user.role}</p>
            <p className="text-xs text-[#00B8A9] font-semibold mt-1 inline-flex items-center gap-1 tabular-nums">
              <Award className="h-3.5 w-3.5" />
              {t('account.rewardsPoints')}: {user.rewardsPoints}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 items-center">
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

          {user.isSignedIn ? (
            <button
              type="button"
              onClick={() => toggleSignIn(false)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold hover:bg-[#F6F8FC]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('account.signOut')}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => toggleSignIn(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0066FF] text-white px-4 py-2 text-xs font-semibold"
            >
              <LogIn className="h-3.5 w-3.5" />
              {t('account.signInDemo')}
            </button>
          )}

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
        </div>
      </div>

      {/* Quick account grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t('nav.trips'), count: bookings.length, to: '/trips' },
          { label: t('account.wishlistTitle'), count: wishlistIds.length, to: '/wishlist' },
          { label: t('account.myItineraries'), count: itineraries.length, to: '/planner' },
          { label: t('account.rewardsPoints'), count: user.rewardsPoints, to: '/rewards' },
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

      {/* Useful account links */}
      <div className="flex flex-wrap gap-3 text-xs font-semibold">
        {['/bookings', '/messages', '/rewards', '/notifications', '/creator', '/affiliate', '/partner', '/support'].map((path) => (
          <Link key={path} to={lp(path)} className="rounded-xl bg-white border border-[#E2E8F0] px-4 py-2.5 hover:border-[#0066FF] capitalize">
            {path.slice(1)} ({locale.toUpperCase()})
          </Link>
        ))}
      </div>
    </div>
  );
}

export function TripsPage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const bookings = useNTripStore((s) => s.bookings);
  const cancelBooking = useNTripStore((s) => s.cancelBooking);
  const showToast = useNTripStore((s) => s.showToast);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-bold text-[#10233F] mb-6">{t('nav.trips')}</h1>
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
                    {b.checkIn} → {b.checkOut} · {b.roomName[locale]}
                  </div>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 shrink-0">
                <div className="text-base font-bold text-[#10233F] tabular-nums">{fmtPrice(b.breakdown.totalVnd)}</div>
                {b.bookingStatus !== 'CANCELLED' ? (
                  <button
                    type="button"
                    onClick={() => {
                      cancelBooking(b.id);
                      showToast(t('booking.cancelledLabel'));
                    }}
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
    </div>
  );
}

export function BookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { locale, t, fmtPrice, lp } = useI18n();
  const bookings = useNTripStore((s) => s.bookings);
  const cancelBooking = useNTripStore((s) => s.cancelBooking);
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

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="bg-white rounded-3xl border border-[#E2E8F0] p-6 sm:p-8 space-y-5">
        <div className="text-xs text-[#64748B] tabular-nums">
          #{booking.reference} · {booking.bookingStatus} · {booking.paymentStatus} · Demo Transaction
        </div>
        <h1 className="text-2xl font-bold text-[#10233F]">{booking.propertyName[locale]}</h1>
        <p className="text-sm text-[#64748B] tabular-nums">
          {booking.checkIn} → {booking.checkOut} · {booking.roomName[locale]}
        </p>
        <div className="bg-[#F6F8FC] rounded-2xl p-4 space-y-2 text-sm tabular-nums">
          <div className="flex justify-between">
            <span>{t('booking.travellerName')}</span>
            <span className="font-semibold">{booking.travellerName}</span>
          </div>
          <div className="flex justify-between">
            <span>{t('booking.travellerEmail')}</span>
            <span>{booking.travellerEmail}</span>
          </div>
          <div className="flex justify-between font-bold text-[#10233F] pt-2 border-t border-[#E2E8F0]">
            <span>{t('booking.totalAmount')}</span>
            <span>{fmtPrice(booking.breakdown.totalVnd)}</span>
          </div>
        </div>
        <div className="flex gap-3">
          {booking.bookingStatus !== 'CANCELLED' && (
            <button
              type="button"
              onClick={() => cancelBooking(booking.id)}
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
    </div>
  );
}

export function WishlistPage() {
  const { t, lp } = useI18n();
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const items = wishlistIds.map((id) => PROPERTIES.find((p) => p.id === id)).filter(Boolean) as typeof PROPERTIES;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-bold text-[#10233F] mb-6">{t('account.wishlistTitle')} ({items.length})</h1>
      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
          <p className="text-sm text-[#64748B] mb-5">{t('account.emptyWishlist')}</p>
          <Link to={lp('/stays')} className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white">
            {t('nav.stays')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {items.map((p) => <PropertyCard key={p.id} property={p} />)}
        </div>
      )}
    </div>
  );
}

export function ComparePage() {
  const { locale, t, fmtPrice, lp } = useI18n();
  const compareIds = useNTripStore((s) => s.compareIds);
  const clearCompare = useNTripStore((s) => s.clearCompare);
  const toggleCompare = useNTripStore((s) => s.toggleCompare);
  const items = compareIds.map((id) => PROPERTIES.find((p) => p.id === id)).filter(Boolean) as typeof PROPERTIES;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#10233F]">{t('nav.compare')} ({items.length})</h1>
        {items.length > 0 && (
          <button type="button" onClick={clearCompare} className="text-xs font-semibold text-[#DC2626] hover:underline">
            {t('search.clearAll')}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 text-center">
          <Link to={lp('/stays')} className="inline-flex rounded-xl bg-[#0066FF] px-6 py-2.5 text-sm font-semibold text-white">
            {t('nav.stays')}
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E2E8F0]">
              <tr>
                <th className="p-4 w-44 text-xs text-[#64748B]">Metric</th>
                {items.map((p) => (
                  <th key={p.id} className="p-4 min-w-[200px]">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={lp(`/stays/${p.slug}`)} className="font-bold text-[#10233F] hover:text-[#0066FF]">
                        {p.name[locale]}
                      </Link>
                      <button type="button" onClick={() => toggleCompare(p.id)} aria-label="Remove">
                        <Trash2 className="h-4 w-4 text-[#64748B]" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
              <tr>
                <td className="p-4 text-xs font-semibold text-[#64748B]">{t('property.perNight')}</td>
                {items.map((p) => (
                  <td key={p.id} className="p-4 font-bold text-[#10233F]">
                    {fmtPrice(getDiscountedNightlyPrice(p.basePriceVnd, p.discountPercent))}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 text-xs font-semibold text-[#64748B]">Rating</td>
                {items.map((p) => <td key={p.id} className="p-4">{p.rating.toFixed(1)} ({p.reviewCount})</td>)}
              </tr>
              <tr>
                <td className="p-4 text-xs font-semibold text-[#64748B]">{t('hero.guestsLabel')}</td>
                {items.map((p) => <td key={p.id} className="p-4">{p.guestCapacity}</td>)}
              </tr>
              <tr>
                <td className="p-4 text-xs font-semibold text-[#64748B]">{t('property.freeCancellation')}</td>
                {items.map((p) => <td key={p.id} className="p-4">{p.freeCancellation ? <Check className="h-4 w-4 text-[#16A34A]" /> : '—'}</td>)}
              </tr>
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
          Mark all read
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
