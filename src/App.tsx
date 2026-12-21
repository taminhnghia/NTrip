import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { isValidLocale } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { HomePage } from '@/pages/HomePage';

// Route-based code splitting for fast initial load
const StaysPage = lazy(() => import('@/pages/StaysPage').then((m) => ({ default: m.StaysPage })));
const PropertyDetailPage = lazy(() => import('@/pages/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage })));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const ReelsPage = lazy(() => import('@/pages/ReelsPage').then((m) => ({ default: m.ReelsPage })));
const NaviAIPage = lazy(() => import('@/pages/NaviAIPage').then((m) => ({ default: m.NaviAIPage })));
const PlannerPage = lazy(() => import('@/pages/PlannerPage').then((m) => ({ default: m.PlannerPage })));
const PartnerPage = lazy(() => import('@/pages/PartnerPage').then((m) => ({ default: m.PartnerPage })));

const ProfilePage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.ProfilePage })));
const TripsPage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.TripsPage })));
const BookingDetailPage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.BookingDetailPage })));
const WishlistPage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.WishlistPage })));
const ComparePage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.ComparePage })));
const NotificationsPage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.NotificationsPage })));

const DestinationsListPage = lazy(() => import('@/pages/DestinationPages').then((m) => ({ default: m.DestinationsListPage })));
const DestinationDetailPage = lazy(() => import('@/pages/DestinationPages').then((m) => ({ default: m.DestinationDetailPage })));

const ExplorePage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.ExplorePage })));
const ExperienceHubPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.ExperienceHubPage })));
const DealsPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.DealsPage })));
const GuidesPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.GuidesPage })));
const InfoPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.InfoPage })));
const NotFoundPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.NotFoundPage })));

const TravelDNAPage = lazy(() => import('@/pages/TravelDNAPage').then((m) => ({ default: m.TravelDNAPage })));
const CollectionsListPage = lazy(() => import('@/pages/CollectionsPages').then((m) => ({ default: m.CollectionsListPage })));
const CollectionDetailPage = lazy(() => import('@/pages/CollectionsPages').then((m) => ({ default: m.CollectionDetailPage })));

function LocaleShell() {
  const { locale } = useParams<{ locale: string }>();
  const setLocale = useNTripStore((s) => s.setLocale);
  const storedLocale = useNTripStore((s) => s.locale);

  useEffect(() => {
    if (isValidLocale(locale)) {
      setLocale(locale);
    }
  }, [locale, setLocale]);

  if (!isValidLocale(locale)) {
    return <Navigate to={`/${storedLocale}`} replace />;
  }

  return (
    <AppLayout>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="stays" element={<StaysPage />} />
          <Route path="stays/:slug" element={<PropertyDetailPage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="travel-dna" element={<TravelDNAPage />} />
          <Route path="collections" element={<CollectionsListPage />} />
          <Route path="collections/:slug" element={<CollectionDetailPage />} />
          <Route path="destinations" element={<DestinationsListPage />} />
          <Route path="destinations/:slug" element={<DestinationDetailPage />} />
          <Route path="reels" element={<ReelsPage />} />
          <Route path="map" element={<StaysPage forceMap />} />
          <Route path="ai" element={<NaviAIPage />} />
          <Route path="planner" element={<PlannerPage />} />
          <Route path="trips" element={<TripsPage />} />
          <Route path="experiences" element={<ExperienceHubPage kind="experience" />} />
          <Route path="food" element={<ExperienceHubPage kind="food" />} />
          <Route path="coffee" element={<ExperienceHubPage kind="coffee" />} />
          <Route path="transport" element={<ExperienceHubPage kind="transport" />} />
          <Route path="deals" element={<DealsPage />} />
          <Route path="community" element={<GuidesPage />} />
          <Route path="guides" element={<GuidesPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="bookings" element={<TripsPage />} />
          <Route path="bookings/:id" element={<BookingDetailPage />} />
          <Route path="messages" element={<InfoPage title="Messages (Demo)" body="Direct host messaging is simulated in Demo mode and will connect to a real-time chat backend in Production." />} />
          <Route path="rewards" element={<InfoPage title="NTrip Rewards (Demo)" body="Earn simulated demo reward points on every demo booking completed inside this browser." />} />
          <Route path="creator" element={<InfoPage title="Creator Studio (Preview)" body="Travel creators can showcase vertical photo stories attached to NTrip stays. Full video upload & analytics will ship in a future release behind feature flags." />} />
          <Route path="affiliate" element={<InfoPage title="Affiliate Program (Preview)" body="Track referrals and travel content commissions in future production releases. This preview explains program eligibility without active payouts." />} />
          <Route path="partner" element={<PartnerPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="support" element={<InfoPage title="Support & FAQ" body="Find answers about NTrip Demo bookings, currency conversion, language switching, and future production integrations." showFaq />} />
          <Route path="about" element={<InfoPage title="About NTrip" body="NTrip is an independent smart travel platform focused on short-term stays, authentic local experiences, visual discovery, and itinerary planning. See it. Love it. Go." />} />
          <Route path="contact" element={<InfoPage title="Contact NTrip" body="Demo environment contact channel. Production support email, hotline, and ticketing endpoints are configured via environment variables." />} />
          <Route path="privacy" element={<InfoPage title="Privacy Notice" body="NTrip Demo stores preferences, wishlist items, demo bookings, and itineraries exclusively in your browser localStorage. No real payment card or sensitive personal information is required." />} />
          <Route path="terms" element={<InfoPage title="Terms & Cancellation Policy" body="All reservations in Demo mode are simulations and do not constitute binding travel contracts. Demo bookings may be cancelled at any time inside My Trips." />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppLayout>
  );
}

function RootRedirect() {
  const storedLocale = useNTripStore((s) => s.locale);
  return <Navigate to={`/${storedLocale || 'vi'}`} replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/:locale/*" element={<LocaleShell />} />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
