import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { AppLayout } from '@/layouts/AppLayout';
import { ErrorBoundary, RouteErrorBoundary } from '@/components/common/ErrorBoundary';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { useI18n, isValidUiLocale } from '@/hooks/useI18n';
import { detectInitialUiLocale, persistUiLocale, toCoreDataLocale } from '@/locales/loader';
import { APP_CONFIG } from '@/config/appConfig';
import { useNTripStore } from '@/stores/useNTripStore';
import { HomePage } from '@/pages/HomePage';

// Route-based code splitting for fast initial load
const StaysPage = lazy(() => import('@/pages/StaysPage').then((m) => ({ default: m.StaysPage })));
const PropertyDetailPage = lazy(() => import('@/pages/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage })));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const ReelsPage = lazy(() => import('@/pages/ReelsPage').then((m) => ({ default: m.ReelsPage })));
const CreatorProfilePage = lazy(() => import('@/pages/CreatorPages').then((m) => ({ default: m.CreatorProfilePage })));
const CreatorStudioPage = lazy(() => import('@/pages/CreatorPages').then((m) => ({ default: m.CreatorStudioPage })));
const CreatorVideosPage = lazy(() => import('@/pages/CreatorPages').then((m) => ({ default: m.CreatorVideosPage })));
const CreatorUploadPage = lazy(() => import('@/pages/CreatorPages').then((m) => ({ default: m.CreatorUploadPage })));
const CreatorAnalyticsPage = lazy(() => import('@/pages/CreatorPages').then((m) => ({ default: m.CreatorAnalyticsPage })));
const NaviAIPage = lazy(() => import('@/pages/NaviAIPage').then((m) => ({ default: m.NaviAIPage })));
const PlannerPage = lazy(() => import('@/pages/PlannerPage').then((m) => ({ default: m.PlannerPage })));
const PartnerPage = lazy(() => import('@/pages/PartnerPage').then((m) => ({ default: m.PartnerPage })));

const ProfilePage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.ProfilePage })));
const TripsPage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.TripsPage })));
const BookingDetailPage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.BookingDetailPage })));
const WishlistPage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.WishlistPage })));
const ComparePage = lazy(() => import('@/pages/AccountPages').then((m) => ({ default: m.ComparePage })));

const DestinationsListPage = lazy(() => import('@/pages/DestinationPages').then((m) => ({ default: m.DestinationsListPage })));
const DestinationDetailPage = lazy(() => import('@/pages/DestinationPages').then((m) => ({ default: m.DestinationDetailPage })));

const ExplorePage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.ExplorePage })));
const ExperienceHubPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.ExperienceHubPage })));
const DealsPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.DealsPage })));
const GuidesPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.GuidesPage })));
const InfoPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.InfoPage })));
const ServicesDirectoryPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.ServicesDirectoryPage })));
const DiagnosticsPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.DiagnosticsPage })));
const NotFoundPage = lazy(() => import('@/pages/HubPages').then((m) => ({ default: m.NotFoundPage })));

const TravelDNAPage = lazy(() => import('@/pages/TravelDNAPage').then((m) => ({ default: m.TravelDNAPage })));
const CollectionsListPage = lazy(() => import('@/pages/CollectionsPages').then((m) => ({ default: m.CollectionsListPage })));
const CollectionDetailPage = lazy(() => import('@/pages/CollectionsPages').then((m) => ({ default: m.CollectionDetailPage })));

const ToursListPage = lazy(() => import('@/pages/ToursTicketsPages').then((m) => ({ default: m.ToursListPage })));
const TourDetailPage = lazy(() => import('@/pages/ToursTicketsPages').then((m) => ({ default: m.TourDetailPage })));
const ExperienceDetailPage = lazy(() => import('@/pages/ToursTicketsPages').then((m) => ({ default: m.ExperienceDetailPage })));
const TicketsListPage = lazy(() => import('@/pages/ToursTicketsPages').then((m) => ({ default: m.TicketsListPage })));
const TicketDetailPage = lazy(() => import('@/pages/ToursTicketsPages').then((m) => ({ default: m.TicketDetailPage })));

const RentalsListPage = lazy(() => import('@/pages/RentalsTransfersPages').then((m) => ({ default: m.RentalsListPage })));
const RentalDetailPage = lazy(() => import('@/pages/RentalsTransfersPages').then((m) => ({ default: m.RentalDetailPage })));
const TransfersListPage = lazy(() => import('@/pages/RentalsTransfersPages').then((m) => ({ default: m.TransfersListPage })));
const TransferDetailPage = lazy(() => import('@/pages/RentalsTransfersPages').then((m) => ({ default: m.TransferDetailPage })));

const RestaurantsListPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.RestaurantsListPage })));
const RestaurantDetailPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.RestaurantDetailPage })));
const WellnessListPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.WellnessListPage })));
const WellnessDetailPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.WellnessDetailPage })));
const CoffeeListPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.CoffeeListPage })));
const CoffeeDetailPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.CoffeeDetailPage })));
const LocalProductsListPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.LocalProductsListPage })));
const LocalProductDetailPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.LocalProductDetailPage })));
const PackagesListPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.PackagesListPage })));
const PackageDetailPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.PackageDetailPage })));
const PartnerDetailPage = lazy(() => import('@/pages/LocalServicesPages').then((m) => ({ default: m.PartnerDetailPage })));

const SmartCartPage = lazy(() => import('@/pages/CartCheckoutPages').then((m) => ({ default: m.SmartCartPage })));
const ServiceCheckoutPage = lazy(() => import('@/pages/CartCheckoutPages').then((m) => ({ default: m.ServiceCheckoutPage })));
const ServiceBookingsPage = lazy(() => import('@/pages/CartCheckoutPages').then((m) => ({ default: m.ServiceBookingsPage })));
const ServiceBookingDetailPage = lazy(() => import('@/pages/CartCheckoutPages').then((m) => ({ default: m.ServiceBookingDetailPage })));
const MyTicketsPage = lazy(() => import('@/pages/CartCheckoutPages').then((m) => ({ default: m.MyTicketsPage })));
const MyRentalsPage = lazy(() => import('@/pages/CartCheckoutPages').then((m) => ({ default: m.MyRentalsPage })));
const MyActivitiesPage = lazy(() => import('@/pages/CartCheckoutPages').then((m) => ({ default: m.MyActivitiesPage })));

const FlexibleStaysPage = lazy(() => import('@/pages/FlexibleStayPages').then((m) => ({ default: m.FlexibleStaysPage })));
const NearMePage = lazy(() => import('@/pages/FlexibleStayPages').then((m) => ({ default: m.NearMePage })));
const StayFlashDealsPage = lazy(() => import('@/pages/FlexibleStayPages').then((m) => ({ default: m.StayFlashDealsPage })));
const StayCollectionDetailPage = lazy(() => import('@/pages/FlexibleStayPages').then((m) => ({ default: m.StayCollectionDetailPage })));
const RoomDetailPage = lazy(() => import('@/pages/FlexibleStayPages').then((m) => ({ default: m.RoomDetailPage })));
const MyStaysPage = lazy(() => import('@/pages/FlexibleStayPages').then((m) => ({ default: m.MyStaysPage })));
const MyStayDetailPage = lazy(() => import('@/pages/FlexibleStayPages').then((m) => ({ default: m.MyStayDetailPage })));

// V2.0 lazy-loaded route modules
const MobilityHubPage = lazy(() => import('@/pages/MobilityV2Pages').then((m) => ({ default: m.MobilityHubPage })));
const MobilityCategoryListPage = lazy(() => import('@/pages/MobilityV2Pages').then((m) => ({ default: m.MobilityCategoryListPage })));
const RentalAvailabilityPage = lazy(() => import('@/pages/MobilityV2Pages').then((m) => ({ default: m.RentalAvailabilityPage })));
const RentalCheckoutV2Page = lazy(() => import('@/pages/MobilityV2Pages').then((m) => ({ default: m.RentalCheckoutV2Page })));
const MyRentalDetailV2Page = lazy(() => import('@/pages/MobilityV2Pages').then((m) => ({ default: m.MyRentalDetailV2Page })));
const TransfersCategoryV2Page = lazy(() => import('@/pages/MobilityV2Pages').then((m) => ({ default: m.TransfersCategoryV2Page })));
const MyTransfersPage = lazy(() => import('@/pages/MobilityV2Pages').then((m) => ({ default: m.MyTransfersPage })));
const MyTransferDetailPage = lazy(() => import('@/pages/MobilityV2Pages').then((m) => ({ default: m.MyTransferDetailPage })));

const LocalMarketplaceHubPage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.LocalMarketplaceHubPage })));
const NearMeV2Page = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.NearMeV2Page })));
const VenuesDirectoryPage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.VenuesDirectoryPage })));
const VenueDetailV2Page = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.VenueDetailV2Page })));
const PartnerServiceDetailV2Page = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.PartnerServiceDetailV2Page })));
const CoffeeMenuV2Page = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.CoffeeMenuV2Page })));
const RestaurantMenuReservationPage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.RestaurantMenuReservationPage })));
const SpaTreatmentsV2Page = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.SpaTreatmentsV2Page })));
const WorkshopsListPage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.WorkshopsListPage })));
const WorkshopDetailPage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.WorkshopDetailPage })));
const LocalCategorySimplePage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.LocalCategorySimplePage })));
const MyAppointmentsPage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.MyAppointmentsPage })));
const MyTableReservationsPage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.MyTableReservationsPage })));
const MyFoodOrdersPage = lazy(() => import('@/pages/LocalV2Pages').then((m) => ({ default: m.MyFoodOrdersPage })));

const ComboBuilderPage = lazy(() => import('@/pages/CommerceV2Pages').then((m) => ({ default: m.ComboBuilderPage })));
const GroupTravelPage = lazy(() => import('@/pages/CommerceV2Pages').then((m) => ({ default: m.GroupTravelPage })));
const TripWalletV2Page = lazy(() => import('@/pages/CommerceV2Pages').then((m) => ({ default: m.TripWalletV2Page })));

const AffiliateHubPage = lazy(() => import('@/pages/GrowthV2Pages').then((m) => ({ default: m.AffiliateHubPage })));
const AffiliateRegisterPage = lazy(() => import('@/pages/GrowthV2Pages').then((m) => ({ default: m.AffiliateRegisterPage })));
const AffiliateSectionPage = lazy(() => import('@/pages/GrowthV2Pages').then((m) => ({ default: m.AffiliateSectionPage })));
const RewardsV2Page = lazy(() => import('@/pages/GrowthV2Pages').then((m) => ({ default: m.RewardsV2Page })));
const VoucherWalletPage = lazy(() => import('@/pages/GrowthV2Pages').then((m) => ({ default: m.VoucherWalletPage })));
const ReferralRedirectGuardPage = lazy(() => import('@/pages/GrowthV2Pages').then((m) => ({ default: m.ReferralRedirectGuardPage })));
const NotificationsV2Page = lazy(() => import('@/pages/GrowthV2Pages').then((m) => ({ default: m.NotificationsV2Page })));
const UniversalSearchPage = lazy(() => import('@/pages/UniversalSearchPage').then((m) => ({ default: m.UniversalSearchPage })));

// V3.0 lazy-loaded route modules
const TodayPage = lazy(() => import('@/pages/TodayPage').then((m) => ({ default: m.TodayPage })));
const PassPage = lazy(() => import('@/pages/PassPage').then((m) => ({ default: m.PassPage })));
const TimelinePage = lazy(() => import('@/pages/TimelinePage').then((m) => ({ default: m.TimelinePage })));
const MultiServicePage = lazy(() => import('@/pages/MultiServicePage').then((m) => ({ default: m.MultiServicePage })));

// V3.5 lazy-loaded route modules
const LocalConciergePage = lazy(() => import('@/pages/LocalConciergePage').then((m) => ({ default: m.LocalConciergePage })));
const AdminPortalPage = lazy(() => import('@/pages/AdminPortalPage').then((m) => ({ default: m.AdminPortalPage })));

// V4.0 lazy-loaded route modules
const DiscoverV4Page = lazy(() => import('@/pages/DiscoverV4Page').then((m) => ({ default: m.DiscoverV4Page })));
const ExperienceCenterPage = lazy(() => import('@/pages/ExperienceCenterPage').then((m) => ({ default: m.ExperienceCenterPage })));

// V4.5 lazy-loaded route modules
const PersonalDayPage = lazy(() => import('@/pages/PersonalDayPage').then((m) => ({ default: m.PersonalDayPage })));

// V5.0 lazy-loaded route modules
const SuperPlatformV5Page = lazy(() => import('@/pages/SuperPlatformV5Page').then((m) => ({ default: m.SuperPlatformV5Page })));

// V6.0 lazy-loaded route modules
const SupportCenterPage = lazy(() => import('@/pages/SupportCenterPage').then((m) => ({ default: m.SupportCenterPage })));
const PoliciesPage = lazy(() => import('@/pages/PoliciesPage').then((m) => ({ default: m.PoliciesPage })));
// V6.4 canonical identity detail route
const CatalogItemDetailPage = lazy(() => import('@/pages/CatalogItemDetailPage').then((m) => ({ default: m.CatalogItemDetailPage })));

// V7.3.1 Real Auth & Account Experience routes
const LoginPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })));
const AuthCallbackPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.AuthCallbackPage })));
const AccountSettingsPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.AccountSettingsPage })));
const AccountSecurityPage = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.AccountSecurityPage })));
const AdminRouteGuard = lazy(() => import('@/pages/AuthPages').then((m) => ({ default: m.AdminRouteGuard })));
const UnifiedHubPage = lazy(() => import('@/pages/UnifiedHubPage').then((m) => ({ default: m.UnifiedHubPage })));
const BusinessOSPage = lazy(() => import('@/pages/BusinessOSPage').then((m) => ({ default: m.BusinessOSPage })));
const TestingCenterPage = lazy(() => import('@/pages/TestingCenterPage').then((m) => ({ default: m.TestingCenterPage })));
const CommercialActivationPage = lazy(() => import('@/pages/CommercialActivationPage').then((m) => ({ default: m.CommercialActivationPage })));

// V7.3.2 Zero-Cost Open Map & Service Health routes
const OpenMapExplorerPage = lazy(() => import('@/pages/OpenMapExplorerPage').then((m) => ({ default: m.OpenMapExplorerPage })));
const ServiceHealthPage = lazy(() => import('@/pages/ServiceHealthPage').then((m) => ({ default: m.ServiceHealthPage })));
const WikiHelpCenterPage = lazy(() => import('@/pages/WikiHelpCenterPage').then((m) => ({ default: m.WikiHelpCenterPage })));

function LocaleShell() {
  const { t } = useI18n();
  const { locale } = useParams<{ locale: string }>();
  const location = useLocation();
  const setLocale = useNTripStore((s) => s.setLocale);
  const storedLocale = useNTripStore((s) => s.locale);

  useEffect(() => {
    if (isValidUiLocale(locale)) {
      persistUiLocale(locale);
      setLocale(toCoreDataLocale(locale));
    }
  }, [locale, setLocale]);

  if (!isValidUiLocale(locale)) {
    return <Navigate to={`/${detectInitialUiLocale() || storedLocale}`} replace />;
  }

  return (
    <AppLayout>
      <RouteErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
          <Route index element={<HomePage />} />
          <Route path="search" element={<UniversalSearchPage />} />
          <Route path="catalog/:industry/:slug" element={<CatalogItemDetailPage />} />
          <Route path="today" element={<TodayPage />} />
          <Route path="pass" element={<PassPage />} />
          <Route path="timeline" element={<TimelinePage />} />
          <Route path="multi-service" element={<MultiServicePage />} />
          <Route path="concierge" element={<LocalConciergePage />} />
          <Route path="discover" element={<DiscoverV4Page />} />
          <Route path="personal-day" element={<PersonalDayPage />} />
          <Route path="v5" element={<SuperPlatformV5Page />} />
          <Route path="center" element={<ExperienceCenterPage />} />
          <Route path="admin" element={<AdminRouteGuard><AdminPortalPage /></AdminRouteGuard>} />
          <Route path="admin/service-health" element={<AdminRouteGuard><ServiceHealthPage /></AdminRouteGuard>} />
          <Route path="admin/testing-center" element={<AdminRouteGuard><TestingCenterPage /></AdminRouteGuard>} />
          <Route path="admin/commercial-activation" element={<AdminRouteGuard><CommercialActivationPage /></AdminRouteGuard>} />
          <Route path="unified" element={<UnifiedHubPage />} />
          <Route path="business" element={<BusinessOSPage />} />
          <Route path="map" element={<OpenMapExplorerPage />} />
          <Route path="stays" element={<StaysPage />} />
          <Route path="stays/search" element={<FlexibleStaysPage theme="search" />} />
          <Route path="stays/near-me" element={<NearMePage />} />
          <Route path="stays/hourly" element={<FlexibleStaysPage mode="hourly" />} />
          <Route path="stays/day-use" element={<FlexibleStaysPage mode="day_use" />} />
          <Route path="stays/overnight" element={<FlexibleStaysPage mode="overnight" />} />
          <Route path="stays/long-stay" element={<FlexibleStaysPage mode="long_stay" />} />
          <Route path="stays/staycation" element={<FlexibleStaysPage theme="staycation" />} />
          <Route path="stays/deals" element={<StayFlashDealsPage />} />
          <Route path="stays/collections/:slug" element={<StayCollectionDetailPage />} />
          <Route path="stays/destination/:slug" element={<FlexibleStaysPage theme="destination" />} />
          <Route path="stays/:slug/rooms/:roomId" element={<RoomDetailPage />} />
          <Route path="stays/:slug" element={<PropertyDetailPage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="travel-dna" element={<TravelDNAPage />} />
          <Route path="collections" element={<CollectionsListPage />} />
          <Route path="collections/:slug" element={<CollectionDetailPage />} />
          <Route path="destinations" element={<DestinationsListPage />} />
          <Route path="destinations/:slug" element={<DestinationDetailPage />} />
          <Route path="reels" element={<ReelsPage mode="feed" />} />
          <Route path="reels/trending" element={<ReelsPage mode="trending" />} />
          <Route path="reels/following" element={<ReelsPage mode="following" />} />
          <Route path="reels/saved" element={<ReelsPage mode="saved" />} />
          <Route path="reels/:slug" element={<ReelsPage mode="detail" />} />
          <Route path="creators/:slug" element={<CreatorProfilePage />} />
          <Route path="ai" element={<NaviAIPage />} />
          <Route path="planner" element={<PlannerPage />} />
          <Route path="trips" element={<TripsPage />} />
          <Route path="experiences" element={<ExperienceHubPage kind="experience" />} />
          <Route path="experiences/:slug" element={<ExperienceDetailPage />} />
          <Route path="tours" element={<ToursListPage />} />
          <Route path="tours/:slug" element={<TourDetailPage />} />
          <Route path="tickets" element={<TicketsListPage />} />
          <Route path="tickets/:slug" element={<TicketDetailPage />} />
          <Route path="mobility" element={<MobilityHubPage />} />
          <Route path="rentals" element={<RentalsListPage />} />
          <Route path="rentals/motorbikes" element={<RentalsListPage mode="motorbikes" />} />
          <Route path="rentals/cars" element={<RentalsListPage mode="cars" />} />
          <Route path="rentals/bicycles" element={<MobilityCategoryListPage filter="bicycles" />} />
          <Route path="rentals/electric" element={<MobilityCategoryListPage filter="electric" />} />
          <Route path="rentals/with-driver" element={<MobilityCategoryListPage filter="with_driver" />} />
          <Route path="rentals/:slug/availability" element={<RentalAvailabilityPage />} />
          <Route path="rentals/:slug/checkout" element={<RentalCheckoutV2Page />} />
          <Route path="rentals/:slug" element={<RentalDetailPage />} />
          <Route path="transfers" element={<TransfersListPage />} />
          <Route path="transfers/airport" element={<TransfersCategoryV2Page mode="airport" />} />
          <Route path="transfers/private" element={<TransfersCategoryV2Page mode="private" />} />
          <Route path="transfers/intercity" element={<TransfersCategoryV2Page mode="intercity" />} />
          <Route path="transfers/:slug" element={<TransferDetailPage />} />
          <Route path="local" element={<LocalMarketplaceHubPage />} />
          <Route path="near-me" element={<NearMeV2Page />} />
          <Route path="venues" element={<VenuesDirectoryPage />} />
          <Route path="venues/:slug" element={<VenueDetailV2Page />} />
          <Route path="workshops" element={<WorkshopsListPage />} />
          <Route path="workshops/:slug" element={<WorkshopDetailPage />} />
          <Route path="activities" element={<LocalCategorySimplePage kind="activities" />} />
          <Route path="coworking" element={<LocalCategorySimplePage kind="coworking" />} />
          <Route path="luggage-storage" element={<LocalCategorySimplePage kind="luggage" />} />
          <Route path="laundry" element={<LocalCategorySimplePage kind="laundry" />} />
          <Route path="events" element={<LocalCategorySimplePage kind="events" />} />
          <Route path="restaurants" element={<RestaurantsListPage />} />
          <Route path="restaurants/:slug/menu" element={<RestaurantMenuReservationPage />} />
          <Route path="restaurants/:slug" element={<RestaurantDetailPage />} />
          <Route path="wellness" element={<WellnessListPage />} />
          <Route path="wellness/:slug/treatments" element={<SpaTreatmentsV2Page />} />
          <Route path="wellness/:slug" element={<WellnessDetailPage />} />
          <Route path="food" element={<ExperienceHubPage kind="food" />} />
          <Route path="food/:slug" element={<RestaurantMenuReservationPage />} />
          <Route path="coffee" element={<CoffeeListPage />} />
          <Route path="coffee/:slug/menu" element={<CoffeeMenuV2Page />} />
          <Route path="coffee/:slug" element={<CoffeeDetailPage />} />
          <Route path="local-products" element={<LocalProductsListPage />} />
          <Route path="local-products/:slug" element={<LocalProductDetailPage />} />
          <Route path="packages" element={<PackagesListPage />} />
          <Route path="packages/:slug" element={<PackageDetailPage />} />
          <Route path="combo-builder" element={<ComboBuilderPage />} />
          <Route path="group-travel" element={<GroupTravelPage />} />
          <Route path="trip-wallet" element={<TripWalletV2Page />} />
          <Route path="partners/:slug/services/:serviceSlug" element={<PartnerServiceDetailV2Page />} />
          <Route path="partners/:slug" element={<PartnerDetailPage />} />
          <Route path="store/:slug" element={<PartnerDetailPage />} />
          <Route path="cart" element={<SmartCartPage />} />
          <Route path="service-checkout" element={<ServiceCheckoutPage />} />
          <Route path="service-bookings" element={<ServiceBookingsPage />} />
          <Route path="service-bookings/:id" element={<ServiceBookingDetailPage />} />
          <Route path="my-tickets" element={<MyTicketsPage />} />
          <Route path="my-rentals" element={<MyRentalsPage />} />
          <Route path="my-rentals/:id" element={<MyRentalDetailV2Page />} />
          <Route path="my-transfers" element={<MyTransfersPage />} />
          <Route path="my-transfers/:id" element={<MyTransferDetailPage />} />
          <Route path="my-appointments" element={<MyAppointmentsPage />} />
          <Route path="my-reservations" element={<MyTableReservationsPage />} />
          <Route path="my-food-orders" element={<MyFoodOrdersPage />} />
          <Route path="my-activities" element={<MyActivitiesPage />} />
          <Route path="my-bookings" element={<MyStaysPage />} />
          <Route path="my-bookings/:bookingId" element={<MyStayDetailPage />} />
          <Route path="transport" element={<ExperienceHubPage kind="transport" />} />
          <Route path="deals" element={<DealsPage />} />
          <Route path="community" element={<GuidesPage />} />
          <Route path="guides" element={<GuidesPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="bookings" element={<TripsPage />} />
          <Route path="bookings/:id" element={<BookingDetailPage />} />
          <Route path="messages" element={<InfoPage title={t('v73.messagesTitle')} body={APP_CONFIG.allowDemoData ? t('v73.messagesBodyDemo') : t('v73.messagesBodyLive')} />} />
          <Route path="rewards" element={<RewardsV2Page tab="overview" />} />
          <Route path="rewards/history" element={<RewardsV2Page tab="history" />} />
          <Route path="rewards/tiers" element={<RewardsV2Page tab="tiers" />} />
          <Route path="vouchers" element={<VoucherWalletPage />} />
          <Route path="referral" element={<ReferralRedirectGuardPage />} />
          <Route path="creator" element={<CreatorStudioPage />} />
          <Route path="creator/videos" element={<CreatorVideosPage />} />
          <Route path="creator/upload" element={<CreatorUploadPage />} />
          <Route path="creator/analytics" element={<CreatorAnalyticsPage />} />
          <Route path="affiliate" element={<AffiliateHubPage />} />
          <Route path="affiliate/register" element={<AffiliateRegisterPage />} />
          <Route path="affiliate/dashboard" element={<AffiliateSectionPage section="dashboard" />} />
          <Route path="affiliate/links" element={<AffiliateSectionPage section="links" />} />
          <Route path="affiliate/products" element={<AffiliateSectionPage section="products" />} />
          <Route path="affiliate/orders" element={<AffiliateSectionPage section="orders" />} />
          <Route path="affiliate/commissions" element={<AffiliateSectionPage section="commissions" />} />
          <Route path="affiliate/payouts" element={<AffiliateSectionPage section="payouts" />} />
          <Route path="affiliate/reports" element={<AffiliateSectionPage section="reports" />} />
          <Route path="partner" element={<PartnerPage />} />
          <Route path="directory" element={<ServicesDirectoryPage />} />
          <Route path="diagnostics" element={<DiagnosticsPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="auth/callback" element={<AuthCallbackPage />} />
          <Route path="account" element={<ProfilePage />} />
          <Route path="account/settings" element={<AccountSettingsPage />} />
          <Route path="account/security" element={<AccountSecurityPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="notifications" element={<NotificationsV2Page />} />
          <Route path="support" element={<SupportCenterPage />} />
          <Route path="wiki" element={<WikiHelpCenterPage />} />
          <Route path="about" element={<InfoPage title={t('v73.aboutTitle')} body={t('v73.aboutBody')} showAppMeta />} />
          <Route path="contact" element={<InfoPage title={t('v73.contactTitle')} body={t('v73.contactBody')} />} />
          <Route path="privacy" element={<PoliciesPage />} />
          <Route path="terms" element={<PoliciesPage />} />
          <Route path="policies" element={<PoliciesPage />} />
          <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </AppLayout>
  );
}

function SessionBootstrapper() {
  const setAuthenticatedUser = useNTripStore((s) => s.setAuthenticatedUser);
  const setAuthHydrated = useNTripStore((s) => s.setAuthHydrated);
  const user = useNTripStore((s) => s.user);

  useEffect(() => {
    if (APP_CONFIG.isDemoLike || user.isSignedIn) {
      setAuthHydrated(true);
      return;
    }
    let active = true;
    void (async () => {
      const [{ restoreSessionOnce }, { mapServerRoleToUiRole }] = await Promise.all([
        import('@/services/supabaseAuthClient'),
        import('@/pages/AuthPages'),
      ]);
      const verified = await restoreSessionOnce();
      if (!active) return;
      if (verified.ok && verified.data) {
        setAuthenticatedUser({
          id: verified.data.id,
          name: verified.data.fullName || verified.data.email.split('@')[0] || '',
          email: verified.data.email,
          role: mapServerRoleToUiRole(verified.data.role),
          rewardsPoints: 0,
        });
      } else {
        setAuthHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [setAuthHydrated, setAuthenticatedUser, user.isSignedIn]);

  return null;
}

function RootRedirect() {
  const initial = detectInitialUiLocale();
  return <Navigate to={`/${initial || 'vi'}`} replace />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SessionBootstrapper />
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/:locale/*" element={<LocaleShell />} />
          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
