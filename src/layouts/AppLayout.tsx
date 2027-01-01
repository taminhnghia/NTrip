import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  Briefcase,
  Building2,
  CalendarCheck,
  ChevronDown,
  Compass,
  Download,
  FlaskConical,
  Globe,
  Handshake,
  Heart,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import type { CurrencyCode } from '@/types';
import { APP_CONFIG } from '@/config/appConfig';
import { UI_LOCALES, UI_LOCALE_META, type UiLocale } from '@/locales/loader';
import { signOutSession } from '@/services/supabaseAuthClient';
import { useI18n } from '@/hooks/useI18n';
import { useNTripStore } from '@/stores/useNTripStore';
import { useMarketplaceStore } from '@/stores/useMarketplaceStore';
import { useFlexibleStayStore } from '@/stores/useFlexibleStayStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import { useNTripV35Store } from '@/stores/useNTripV35Store';
import { useOnlineStatus, usePWAInstall, usePWAUpdate } from '@/hooks/usePWA';
import { useRouteSeo } from '@/hooks/useRouteSeo';
import { NTripLogo } from '@/components/common/NTripLogo';
import { getRoleLabelKey } from '@/utils/roleLabel';

export function AppLayout({ children }: { children: ReactNode }) {
  const { uiLocale, currency, t, lp, switchLocale } = useI18n();
  useRouteSeo(uiLocale);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useNTripStore((s) => s.user);
  const clearAuthenticatedUser = useNTripStore((s) => s.clearAuthenticatedUser);
  const setCurrency = useNTripStore((s) => s.setCurrency);
  const notifications = useNTripStore((s) => s.notifications);
  const wishlistIds = useNTripStore((s) => s.wishlistIds);
  const compareIds = useNTripStore((s) => s.compareIds);
  const toastMessage = useNTripStore((s) => s.toastMessage);
  const showToast = useNTripStore((s) => s.showToast);
  const resetAllDemoData = useNTripStore((s) => s.resetAllDemoData);
  const cartCount = useMarketplaceStore((s) => s.smartCart.length);
  const resetMarketplace = useMarketplaceStore((s) => s.resetMarketplace);
  const resetFlexibleStay = useFlexibleStayStore((s) => s.resetFlexibleStay);
  const v2Notifications = useNTripV2Store((s) => s.v2Notifications);
  const resetV2 = useNTripV2Store((s) => s.resetV2);
  const resetV35 = useNTripV35Store((s) => s.resetV35);
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { updateAvailable, applyUpdate } = usePWAUpdate();

  const [scrolled, setScrolled] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [resetScope, setResetScope] = useState<'search' | 'bookings' | 'all'>('bookings');
  const clearSearchHistory = useNTripV2Store((s) => s.clearSearchHistory);
  const resetSearchFilters = useNTripStore((s) => s.resetSearchFilters);

  const handleHeaderSignOut = async () => {
    setShowAccountMenu(false);
    await signOutSession();
    clearAuthenticatedUser();
    showToast(t('v73.msgSignedOut'));
    navigate(lp('/'), { replace: true });
  };

  const handleConfirmedReset = () => {
    if (resetScope === 'search') {
      resetSearchFilters();
      clearSearchHistory();
      showToast(`${t('v21.resetSearchOnly')} ✓`);
    } else if (resetScope === 'bookings') {
      resetMarketplace();
      resetFlexibleStay();
      resetV2();
      resetV35();
      showToast(`${t('v21.resetBookingsOnly')} ✓`);
    } else {
      resetAllDemoData();
      resetMarketplace();
      resetFlexibleStay();
      resetV2();
      resetV35();
      showToast(t('common.resetConfirmed'));
    }
    setShowResetModal(false);
  };

  const unreadCount = notifications.filter((n) => !n.read).length + v2Notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'auto' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.lang = UI_LOCALE_META[uiLocale].htmlLang;
  }, [uiLocale]);

  useEffect(() => {
    if (!showAccountMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAccountMenu(false);
    };
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-account-menu-root]')) {
        setShowAccountMenu(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, [showAccountMenu]);

  const isPrivilegedAdmin = user.role === 'super_admin' || user.role === 'admin';
  const isPartnerOrAdmin = isPrivilegedAdmin || user.role === 'partner_applicant';

  const navLinks = [
    { to: '/stays', label: t('nav.stays') },
    { to: '/tours', label: t('mkt.tabTour') },
    { to: '/tickets', label: t('mkt.tabTicket') },
    { to: '/rentals', label: t('mkt.tabRental') },
    { to: '/transfers', label: t('mkt.tabTransfer') },
    { to: '/packages', label: t('mkt.tabPackage') },
    { to: '/reels', label: t('nav.reels') },
    { to: '/planner', label: t('nav.planner') },
  ];

  const search = useNTripStore((s) => s.search);
  const showCompactSearch = scrolled && !location.pathname.endsWith('/stays') && !location.pathname.endsWith('/checkout');

  const isReelsPage = location.pathname.endsWith('/reels');

  return (
    <div className="min-h-screen-dvh flex flex-col bg-[#F6F8FC] text-[#172B4D]">
      {/* Sticky Header */}
      <header
        className={`sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md transition-all no-print ${
          scrolled ? 'h-14' : 'h-16'
        }`}
      >
        <div className="max-w-[1440px] mx-auto h-full px-2.5 sm:px-5 flex items-center justify-between gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1 overflow-hidden">
            <Link to={lp('/')} className="shrink-0 flex items-center max-w-[116px] sm:max-w-none overflow-hidden" aria-label="NTrip Home">
              <div className="scale-90 origin-left sm:scale-100">
                <NTripLogo variant="horizontal" theme="light" />
              </div>
            </Link>

            {showCompactSearch ? (
              <Link
                to={lp('/stays')}
                className="hidden md:inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] hover:border-[#0066FF] px-3.5 h-9 text-xs text-[#172B4D] transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="h-3.5 w-3.5 text-[#0066FF]" />
                <span className="font-semibold truncate max-w-[140px]">
                  {search.destination || t('header.anywhere')}
                </span>
                <span className="text-[#CBD5E1]" aria-hidden="true">|</span>
                <span className="text-[#64748B] tabular-nums">
                  {search.checkIn.slice(5)} → {search.checkOut.slice(5)}
                </span>
                <span className="text-[#CBD5E1]" aria-hidden="true">|</span>
                <span className="text-[#64748B] tabular-nums">
                  {search.adults + search.children} {t('header.guestsShort')}
                </span>
              </Link>
            ) : (
              <nav className="hidden xl:flex items-center gap-3 2xl:gap-4 text-[13px] font-medium text-[#64748B] min-w-0 overflow-hidden" aria-label="Primary navigation">
                {navLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={lp(item.to)}
                    className={({ isActive }) =>
                      `whitespace-nowrap shrink-0 transition-colors hover:text-[#172B4D] ${
                        isActive ? 'text-[#0066FF] font-semibold' : ''
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
                <NavLink
                  to={lp('/ai')}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                      isActive ? 'text-[#0066FF] font-semibold' : 'text-[#10233F] hover:text-[#0066FF]'
                    }`
                  }
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#00B8A9]" />
                  {t('nav.ai')}
                </NavLink>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <label className="sr-only" htmlFor="ntrip-lang-select">Language</label>
            <div className="inline-flex items-center gap-1 text-xs font-medium text-[#172B4D] max-w-[60px] sm:max-w-[116px]">
              <Globe className="h-3.5 w-3.5 text-[#64748B] hidden sm:block shrink-0" />
              <select
                id="ntrip-lang-select"
                value={uiLocale}
                onChange={(e) => switchLocale(e.target.value as UiLocale)}
                className="bg-transparent py-1 pr-0.5 text-[11px] sm:text-xs font-medium text-[#172B4D] cursor-pointer focus:outline-none w-full"
              >
                {UI_LOCALES.map((loc) => (
                  <option key={loc} value={loc}>
                    {UI_LOCALE_META[loc].label}
                  </option>
                ))}
              </select>
            </div>

            <label className="sr-only" htmlFor="ntrip-currency-select">Currency</label>
            <select
              id="ntrip-currency-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="hidden sm:block bg-transparent py-1 px-1 text-xs font-semibold text-[#10233F] cursor-pointer focus:outline-none border-l border-[#E2E8F0] pl-2 shrink-0"
            >
              {APP_CONFIG.supportedCurrencies.map((cur) => (
                <option key={cur} value={cur}>
                  {cur}
                </option>
              ))}
            </select>

            <Link
              to={lp('/partner')}
              className="hidden 2xl:inline-flex items-center text-xs font-semibold text-[#10233F] hover:text-[#0066FF] whitespace-nowrap shrink-0 px-1.5"
            >
              {t('nav.partner')}
            </Link>

            {user.isSignedIn && (
              <Link
                to={lp('/messages')}
                className="hidden sm:flex relative h-9 w-9 rounded-xl hover:bg-[#F6F8FC] items-center justify-center text-[#172B4D] shrink-0"
                aria-label={t('v90.messagesNavLabel')}
                title={t('v90.messagesNavLabel')}
              >
                <MessageCircle className="h-4 w-4" />
              </Link>
            )}

            <Link
              to={lp('/notifications')}
              className="hidden sm:flex relative h-9 w-9 rounded-xl hover:bg-[#F6F8FC] items-center justify-center text-[#172B4D] shrink-0"
              aria-label={t('nav.notifications')}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#FF681F]" />
              )}
            </Link>

            <Link
              to={lp('/cart')}
              className="relative h-9 w-9 rounded-xl hover:bg-[#F6F8FC] flex items-center justify-center text-[#172B4D] shrink-0"
              aria-label={t('mkt.cartTitle')}
            >
              <ShoppingBag className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-[#0066FF] text-[10px] font-semibold text-white flex items-center justify-center px-1 tabular-nums">
                  {cartCount}
                </span>
              )}
            </Link>

            <Link
              to={lp('/wishlist')}
              className="hidden sm:flex relative h-9 w-9 rounded-xl hover:bg-[#F6F8FC] items-center justify-center text-[#172B4D] shrink-0"
              aria-label={t('nav.wishlist')}
            >
              <Heart className="h-4 w-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-[#10233F] text-[10px] font-semibold text-white flex items-center justify-center px-1 tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {!user.isSignedIn ? (
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <Link
                  to={lp('/login')}
                  className="inline-flex items-center rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#10233F] px-2 sm:px-3 h-8 sm:h-9 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {t('v73.signIn')}
                </Link>
                <Link
                  to={lp('/register')}
                  className="inline-flex items-center rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white px-2 sm:px-3.5 h-8 sm:h-9 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  {t('v73.signUp')}
                </Link>
              </div>
            ) : (
              <div className="relative shrink-0" data-account-menu-root>
                <button
                  type="button"
                  onClick={() => setShowAccountMenu((v) => !v)}
                  aria-expanded={showAccountMenu}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#10233F] hover:bg-[#172B4D] text-white px-2.5 sm:px-3 h-9 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  <span className="inline-flex h-5 w-5 rounded-md bg-white/20 items-center justify-center text-[11px] font-bold">
                    {(user.name || user.email || 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden sm:inline max-w-[110px] truncate">
                    {user.name || user.email.split('@')[0] || t('nav.profile')}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-80" />
                </button>
                {showAccountMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 max-w-[90vw] rounded-2xl bg-white border border-[#E2E8F0] shadow-xl py-2 z-50 text-xs"
                  >
                    <div className="px-4 py-2.5 border-b border-[#F1F5F9] space-y-1">
                      <div className="font-bold text-[#10233F] truncate">{user.name || user.email}</div>
                      <div className="text-[11px] text-[#64748B] truncate">{user.email}</div>
                      <div className="inline-flex items-center rounded-lg bg-[#EFF6FF] text-[#0066FF] px-2 py-0.5 text-[10px] font-bold">
                        {t(getRoleLabelKey(user.role))}
                      </div>
                    </div>

                    <Link to={lp('/account')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                      <User className="h-3.5 w-3.5" /> {t('v73.accountCenter')}
                    </Link>

                    {isPrivilegedAdmin && (
                      <div className="border-t border-[#F1F5F9] mt-1 pt-1">
                        <Link to={lp('/admin')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#EFF6FF] text-[#0066FF] font-semibold">
                          <Building2 className="h-3.5 w-3.5" /> {t('v90.menuAdminPortal')}
                        </Link>
                        <Link to={lp('/partner')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                          <Handshake className="h-3.5 w-3.5" /> {t('v90.menuPartnerMgmt')}
                        </Link>
                        <Link to={lp('/business')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                          <Store className="h-3.5 w-3.5" /> {t('v90.menuBusinessMgmt')}
                        </Link>
                        <Link to={lp('/admin/testing-center')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                          <FlaskConical className="h-3.5 w-3.5" /> {t('v90.menuTestingCenter')}
                        </Link>
                        <Link to={lp('/admin/service-health')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                          <Activity className="h-3.5 w-3.5" /> {t('v90.menuServiceHealth')}
                        </Link>
                      </div>
                    )}

                    {!isPrivilegedAdmin && isPartnerOrAdmin && (
                      <div className="border-t border-[#F1F5F9] mt-1 pt-1">
                        <Link to={lp('/partner')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                          <Handshake className="h-3.5 w-3.5" /> {t('v90.menuPartnerMgmt')}
                        </Link>
                        <Link to={lp('/business')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                          <Store className="h-3.5 w-3.5" /> {t('v90.menuBusinessMgmt')}
                        </Link>
                      </div>
                    )}

                    <div className="border-t border-[#F1F5F9] mt-1 pt-1">
                      <Link to={lp('/trips')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                        <Briefcase className="h-3.5 w-3.5" /> {t('v73.myTrips')}
                      </Link>
                      <Link to={lp('/account/settings')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                        <Settings className="h-3.5 w-3.5" /> {t('v73.accountSettings')}
                      </Link>
                      <Link to={lp('/account/security')} onClick={() => setShowAccountMenu(false)} className="flex items-center gap-2 px-4 py-2 hover:bg-[#F6F8FC] text-[#172B4D]">
                        <ShieldCheck className="h-3.5 w-3.5" /> {t('v73.accountSecurity')}
                      </Link>
                    </div>

                    {isPrivilegedAdmin && (
                      <div className="border-t border-[#F1F5F9] mt-1 px-4 pt-2 pb-1 space-y-1.5">
                        <div className="text-[10px] font-bold text-[#64748B]">{t('v90.menuWorkspacesHeading')}</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <Link to={lp('/')} onClick={() => setShowAccountMenu(false)} className="rounded-lg border border-[#E2E8F0] px-2 py-1 text-center font-medium text-[#172B4D] hover:border-[#0066FF] hover:text-[#0066FF]">
                            {t('v90.wsTraveller')}
                          </Link>
                          <Link to={lp('/business')} onClick={() => setShowAccountMenu(false)} className="rounded-lg border border-[#E2E8F0] px-2 py-1 text-center font-medium text-[#172B4D] hover:border-[#0066FF] hover:text-[#0066FF]">
                            {t('v90.wsBusiness')}
                          </Link>
                          <Link to={lp('/creator')} onClick={() => setShowAccountMenu(false)} className="rounded-lg border border-[#E2E8F0] px-2 py-1 text-center font-medium text-[#172B4D] hover:border-[#0066FF] hover:text-[#0066FF]">
                            NTrip Creator
                          </Link>
                          <Link to={lp('/admin')} onClick={() => setShowAccountMenu(false)} className="rounded-lg border border-[#0066FF]/30 bg-[#EFF6FF] px-2 py-1 text-center font-semibold text-[#0066FF] hover:bg-[#0066FF] hover:text-white">
                            {t('v90.wsAdmin')}
                          </Link>
                        </div>
                      </div>
                    )}

                    <div className="border-t border-[#F1F5F9] mt-1 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleHeaderSignOut()}
                        className="w-full flex items-center gap-2 px-4 py-2 text-left text-rose-600 hover:bg-rose-50 font-semibold"
                      >
                        <LogOut className="h-3.5 w-3.5" /> {t('v73.signOut')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`flex-1 ${isReelsPage ? 'pb-16 md:pb-0' : 'main-bottom-safe'}`}>
        {children}
      </main>

      {/* Compare Quick Strip */}
      {compareIds.length > 0 && !location.pathname.endsWith('/compare') && (
        <div className="fixed bottom-nav-offset md:bottom-6 left-1/2 -translate-x-1/2 z-30 no-print mb-2 md:mb-0">
          <Link
            to={lp('/compare')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#10233F] text-white px-4 py-2.5 text-xs font-semibold shadow-lg hover:bg-[#0066FF] transition-colors whitespace-nowrap"
          >
            {t('nav.compare')} ({compareIds.length})
          </Link>
        </div>
      )}

      {/* Floating Navi AI Button (hidden on checkout/property detail mobile bar to avoid covering CTAs) */}
      {!location.pathname.endsWith('/ai') && !isReelsPage && !location.pathname.endsWith('/checkout') && (
        <Link
          to={lp('/ai')}
          aria-label={t('nav.ai')}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-4 md:bottom-6 md:right-6 z-30 h-12 w-12 rounded-2xl bg-[#0066FF] text-white shadow-lg flex items-center justify-center hover:bg-[#0052CC] transition-transform hover:scale-105 no-print"
        >
          <Sparkles className="h-5 w-5" />
        </Link>
      )}

      {/* Offline Indicator */}
      {!isOnline && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-[#F59E0B] text-white px-4 py-2 text-xs font-semibold shadow-md">
          <WifiOff className="h-4 w-4" />
          <span>{t('common.offlineBanner')}</span>
        </div>
      )}

      {/* PWA Update Banner */}
      {updateAvailable && (
        <div
          role="status"
          className="fixed bottom-24 md:bottom-6 left-4 right-4 md:left-auto md:right-20 z-50 flex items-center justify-between gap-3 rounded-2xl bg-[#10233F] text-white px-4 py-3 text-xs shadow-xl"
        >
          <span>{t('v73.pwaUpdateBanner')}</span>
          <button
            type="button"
            onClick={applyUpdate}
            className="shrink-0 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-3 py-1.5 font-semibold text-white"
          >
            {t('v73.pwaUpdateAction')}
          </button>
        </div>
      )}

      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-20 right-4 z-50 flex items-center gap-3 rounded-xl bg-[#10233F] text-white px-4 py-2.5 text-xs font-medium shadow-lg">
          <span>{toastMessage}</span>
          <button type="button" onClick={() => showToast(null)} aria-label={t('common.close')}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Footer */}
      {!isReelsPage && (
        <footer
          className="bg-[#10233F] text-white/90 mt-16 no-print"
          onClick={(e) => {
            const anchor = (e.target as HTMLElement | null)?.closest('a');
            if (anchor) {
              window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
              document.documentElement.scrollTop = 0;
              document.body.scrollTop = 0;
            }
          }}
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-12">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-white/10">
              <div className="col-span-2 md:col-span-1 space-y-3">
                <NTripLogo variant="horizontal" theme="dark" />
                <p className="text-sm text-white/70 max-w-xs">{t('brand.tagline')}</p>
                {APP_CONFIG.allowDemoData && <p className="text-xs text-white/50">{t('brand.demoNotice')}</p>}
                {!isInstalled && (isInstallable || isIOS) && (
                  <button
                    type="button"
                    onClick={() => (isInstallable ? install() : setShowIOSGuide(true))}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-semibold text-white transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t('nav.installApp')}
                  </button>
                )}
              </div>

              <div>
                <h4 className="text-sm font-semibold text-white mb-3">{t('nav.explore')}</h4>
                <ul className="space-y-2 text-xs text-white/70">
                  <li><Link to={lp('/stays')} className="hover:text-white">{t('nav.stays')}</Link></li>
                  <li><Link to={lp('/stays/hourly')} className="hover:text-white">{t('stay.modeHourly')}</Link></li>
                  <li><Link to={lp('/stays/overnight')} className="hover:text-white">{t('stay.modeOvernight')}</Link></li>
                  <li><Link to={lp('/stays/near-me')} className="hover:text-white">{t('stay.qaNearMe')}</Link></li>
                  <li><Link to={lp('/stays/deals')} className="hover:text-white">{t('stay.qaDeals')}</Link></li>
                  <li><Link to={lp('/my-bookings')} className="hover:text-white">{t('stay.myBookingsTitle')}</Link></li>
                  <li><Link to={lp('/tours')} className="hover:text-white">{t('mkt.toursTitle')}</Link></li>
                  <li><Link to={lp('/tickets')} className="hover:text-white">{t('mkt.ticketsTitle')}</Link></li>
                  <li><Link to={lp('/rentals')} className="hover:text-white">{t('mkt.rentalsTitle')}</Link></li>
                  <li><Link to={lp('/transfers')} className="hover:text-white">{t('mkt.transfersTitle')}</Link></li>
                  <li><Link to={lp('/packages')} className="hover:text-white">{t('mkt.packagesTitle')}</Link></li>
                  <li><Link to={lp('/restaurants')} className="hover:text-white">{t('mkt.restaurantsTitle')}</Link></li>
                  <li><Link to={lp('/wellness')} className="hover:text-white">{t('mkt.wellnessTitle')}</Link></li>
                  <li><Link to={lp('/local-products')} className="hover:text-white">{t('mkt.localProductsTitle')}</Link></li>
                  <li><Link to={lp('/collections')} className="hover:text-white">{t('collections.navLabel')}</Link></li>
                  <li><Link to={lp('/travel-dna')} className="hover:text-white">{t('travelDna.navLabel')}</Link></li>
                  <li><Link to={lp('/deals')} className="hover:text-white">{t('nav.deals')}</Link></li>
                  <li><Link to={lp('/destinations')} className="hover:text-white">{t('sections.popularDestinationsTitle')}</Link></li>
                  <li><Link to={lp('/experiences')} className="hover:text-white">{t('categories.experience')}</Link></li>
                  <li><Link to={lp('/food')} className="hover:text-white">{t('categories.food')}</Link></li>
                  <li><Link to={lp('/coffee')} className="hover:text-white">{t('categories.coffee')}</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-white mb-3">{t('brand.name')}</h4>
                <ul className="space-y-2 text-xs text-white/70">
                  <li><Link to={lp('/directory')} className="hover:text-white">{t('v21.directoryLabel')}</Link></li>
                  <li><Link to={lp('/today')} className="hover:text-white">NTrip Today</Link></li>
                  <li><Link to={lp('/pass')} className="hover:text-white">NTrip Pass</Link></li>
                  <li><Link to={lp('/multi-service')} className="hover:text-white">{t('v35.footerMultiService')}</Link></li>
                  <li><Link to={lp('/timeline')} className="hover:text-white">{t('v35.footerTimeline')}</Link></li>
                  <li><Link to={lp('/discover')} className="hover:text-white">{t('v40.footerDiscover')}</Link></li>
                  <li><Link to={lp('/personal-day')} className="hover:text-white">{t('v45.footerPersonalDay')}</Link></li>
                  <li><Link to={lp('/center')} className="hover:text-white">{t('v40.footerCenter')}</Link></li>
                  <li><Link to={lp('/mobility')} className="hover:text-white">{t('v21.mobilityLabel')}</Link></li>
                  <li><Link to={lp('/local')} className="hover:text-white">{t('v21.localLabel')}</Link></li>
                  <li><Link to={lp('/combo-builder')} className="hover:text-white">{t('v21.comboBuilderLabel')}</Link></li>
                  <li><Link to={lp('/group-travel')} className="hover:text-white">{t('v21.groupTravelLabel')}</Link></li>
                  <li><Link to={lp('/trip-wallet')} className="hover:text-white">{t('v21.tripWalletLabel')}</Link></li>
                  <li><Link to={lp('/rewards')} className="hover:text-white">{t('v21.rewardsLabel')}</Link></li>
                  <li><Link to={lp('/vouchers')} className="hover:text-white">{t('v21.vouchersLabel')}</Link></li>
                  <li><Link to={lp('/guides')} className="hover:text-white">{t('sections.guidesTitle')}</Link></li>
                  <li><Link to={lp('/about')} className="hover:text-white">{t('v21.aboutLabel')}</Link></li>
                </ul>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-white mb-3">{t('v21.brandSupportHeading')}</h4>
                <ul className="space-y-2 text-xs text-white/70">
                  <li><Link to={lp('/support')} className="hover:text-white">{t('v21.supportLabel')}</Link></li>
                  <li><Link to={lp('/wiki')} className="hover:text-white">Wiki</Link></li>
                  <li><Link to={lp('/contact')} className="hover:text-white">{t('v21.contactLabel')}</Link></li>
                  <li><Link to={lp('/privacy')} className="hover:text-white">{t('v21.privacyLabel')}</Link></li>
                  <li><Link to={lp('/terms')} className="hover:text-white">{t('v21.termsLabel')}</Link></li>
                  <li className="pt-2 border-t border-white/10 text-[11px] font-semibold text-white/50">{t('v51.operatorToolsHeading')}</li>
                  <li><Link to={lp('/partner')} className="hover:text-white">{t('nav.partner')}</Link></li>
                  <li><Link to={lp('/creator')} className="hover:text-white">{t('v21.creatorLabel')}</Link></li>
                  <li><Link to={lp('/affiliate')} className="hover:text-white">{t('v21.affiliateLabel')}</Link></li>
                  <li><Link to={lp('/concierge')} className="hover:text-white">{t('v35.adminFooterLabel')}</Link></li>
                  <li><Link to={lp('/admin')} className="hover:text-white">{t('v35.adminNavLabel')}</Link></li>
                  <li><Link to={lp('/unified')} className="hover:text-white">{t('v90.footerUnifiedHub')}</Link></li>
                  <li><Link to={lp('/business')} className="hover:text-white">{t('v90.footerBusinessOS')}</Link></li>
                  <li><Link to={lp('/admin/testing-center')} className="hover:text-white">{t('v90.footerTestingCenter')}</Link></li>
                  <li><Link to={lp('/admin/commercial-activation')} className="hover:text-white">{t('v90.footerCommercialActivation')}</Link></li>
                  <li><Link to={lp('/diagnostics')} className="hover:text-white">{t('v21.diagnosticsLabel')}</Link></li>
                  <li><Link to={lp('/v5')} className="hover:text-white">{t('v51.capabilityShowcaseLabel')}</Link></li>
                  {APP_CONFIG.allowDemoData && (
                    <li>
                      <button
                        type="button"
                        onClick={() => setShowResetModal(true)}
                        className="inline-flex items-center gap-1.5 text-white/70 hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('nav.resetDemo')}
                      </button>
                    </li>
                  )}
                </ul>
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/60">
              <span>{t('common.allRights')}</span>
              <span className="tabular-nums font-medium text-white/80">
                NTrip v{APP_CONFIG.version}{APP_CONFIG.allowDemoData ? ` · ${t('v21.experienceBadge')} · ${t('v21.demoFooterNote')}` : ''}
              </span>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation with Safe Area Inset */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] grid grid-cols-5 h-16 pb-safe no-print"
        aria-label="Mobile navigation"
      >
        {[
          { to: '/', label: t('v90.mobHome'), icon: Home },
          { to: '/discover', label: t('v51.mobDiscover'), icon: Compass },
          { to: '/map', label: t('v90.mobMap'), icon: MapPin },
          { to: '/planner', label: t('v90.mobTrip'), icon: CalendarCheck },
          { to: '/account', label: t('v51.mobAccount'), icon: User },
        ].map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={lp(to)}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#0066FF]' : 'text-[#64748B]'
              }`
            }
          >
            <Icon className="h-5 w-5" strokeWidth={1.85} />
            <span className="truncate max-w-full px-1">{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* iOS PWA Install Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="max-w-sm w-full rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#172B4D] mb-2">{t('nav.installApp')}</h3>
            <p className="text-sm text-[#64748B] leading-relaxed mb-5">
              {({
                vi: '1. Chạm vào biểu tượng Chia sẻ trên Safari. 2. Chọn Thêm vào Màn hình chính.',
                en: '1. Tap the Share icon in Safari. 2. Choose Add to Home Screen.',
                zh: '1. 点击 Safari 中的“分享”图标。2. 选择“添加到主屏幕”。',
                ja: '1. Safari の「共有」アイコンをタップします。2. 「ホーム画面に追加」を選択します。',
                ko: '1. Safari에서 공유 아이콘을 탭하세요. 2. 홈 화면에 추가를 선택하세요.',
                es: '1. Toca el ícono Compartir en Safari. 2. Elige Agregar a pantalla de inicio.',
              } as Record<UiLocale, string>)[uiLocale]}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#0066FF] py-2.5 text-sm font-semibold text-white"
            >
              {t('common.close')}
            </button>
          </div>
        </div>
      )}
      {/* Controlled Granular Demo Reset Confirmation Modal */}
      {APP_CONFIG.allowDemoData && showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ntrip-reset-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 id="ntrip-reset-title" className="text-lg font-bold text-[#172B4D]">
              {t('v21.resetModalTitle')}
            </h3>
            <p className="text-sm text-[#64748B] leading-relaxed">{t('v21.resetModalDesc')}</p>
            <div className="space-y-2 text-sm">
              {[
                { id: 'search' as const, label: t('v21.resetSearchOnly') },
                { id: 'bookings' as const, label: t('v21.resetBookingsOnly') },
                { id: 'all' as const, label: t('v21.resetAllOption') },
              ].map((opt) => (
                <label
                  key={opt.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                    resetScope === opt.id ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <input
                    type="radio"
                    name="ntrip-reset-scope"
                    checked={resetScope === opt.id}
                    onChange={() => setResetScope(opt.id)}
                  />
                  <span className="font-medium text-[#172B4D]">{opt.label}</span>
                </label>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="min-h-[42px] rounded-xl border border-[#CBD5E1] px-4 text-sm font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmedReset}
                className="min-h-[42px] rounded-xl bg-[#DC2626] px-4 text-sm font-semibold text-white hover:bg-[#B91C1C]"
              >
                {t('v21.resetConfirmBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
