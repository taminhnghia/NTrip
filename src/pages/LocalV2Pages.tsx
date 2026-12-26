import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  Coffee,
  MapPin,
  Minus,
  Plus,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { addDays, format } from 'date-fns';
import { DEMO_VENUES } from '@/data/diningWellnessData';
import { DEMO_PARTNERS } from '@/data/partnersData';
import { DESTINATIONS } from '@/data/destinations';
import {
  DEMO_CAFE_MENU,
  DEMO_DINING_TABLES,
  DEMO_SPA_STAFF,
  DEMO_SPA_TREATMENTS,
  DEMO_WORKSHOPS,
} from '@/data/localV2Data';
import { useI18n } from '@/hooks/useI18n';
import { useCurrency } from '@/hooks/useCurrency';
import { useNTripStore } from '@/stores/useNTripStore';
import { useNTripV2Store } from '@/stores/useNTripV2Store';
import {
  calculateMenuLinePrice,
  checkSpaAppointmentAvailability,
  checkWorkshopSession,
  findAvailableDiningTable,
} from '@/services/localServicesEngine';
import type { FoodOrderLine } from '@/types/v2';
import { SmartImage } from '@/components/common/SmartImage';
import { EntityNotFound } from '@/components/common/EntityStates';
import { RelatedModulesSection } from '@/components/common/RelatedModulesSection';
import { NTripSmartMapCanvas, type SmartMapMarker } from '@/components/maps/NTripSmartMapCanvas';
import { straightLineDistanceKm } from '@/services/flexibleStayEngine';
import { searchCanonicalCatalog } from '@/services/canonicalCatalogService';

const TOMORROW = format(addDays(new Date(), 1), 'yyyy-MM-dd');

export function LocalMarketplaceHubPage() {
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();

  const shortcuts = [
    { to: '/coffee', title: t('localHub.coffeeTitle'), desc: t('localHub.coffeeDesc') },
    { to: '/restaurants', title: t('localHub.restaurantsTitle'), desc: t('localHub.restaurantsDesc') },
    { to: '/wellness', title: t('localHub.wellnessTitle'), desc: t('localHub.wellnessDesc') },
    { to: '/workshops', title: t('localHub.workshopsTitle'), desc: t('localHub.workshopsDesc') },
    { to: '/coworking', title: t('localHub.coworkingTitle'), desc: t('localHub.coworkingDesc') },
    { to: '/laundry', title: t('localHub.laundryTitle'), desc: t('localHub.laundryDesc') },
    { to: '/luggage-storage', title: t('localHub.luggageTitle'), desc: t('localHub.luggageDesc') },
    { to: '/events', title: t('localHub.eventsTitle'), desc: t('localHub.eventsDesc') },
  ];

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="rounded-2xl border border-[#E2E8F0] bg-[#10233F] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-[#00E0CE] uppercase">{t('localHub.badge')}</div>
          <h1 className="text-2xl sm:text-3xl font-bold">{t('localHub.heroTitle')}</h1>
          <p className="text-sm text-white/80">{t('localHub.heroDesc')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={lp('/coffee/mist-roasters-da-lat-demo/menu')} className="rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2.5 text-xs font-semibold text-white">
            {t('localHub.ctaCoffee')}
          </Link>
          <Link to={lp('/near-me')} className="rounded-xl bg-white/10 hover:bg-white/20 px-4 py-2.5 text-xs font-semibold text-white">
            {t('localHub.ctaNearMe')}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {shortcuts.map((s) => (
          <Link key={s.to} to={lp(s.to)} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 hover:border-[#0066FF] transition-colors space-y-1.5">
            <h2 className="text-sm font-bold text-[#172B4D]">{s.title}</h2>
            <p className="text-xs text-[#64748B]">{s.desc}</p>
          </Link>
        ))}
      </div>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#172B4D]">{t('localHub.featuredWorkshops')}</h2>
          <Link to={lp('/workshops')} className="text-xs font-semibold text-[#0066FF] hover:underline">{t('localHub.viewAll')}</Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {DEMO_WORKSHOPS.map((w) => (
            <Link key={w.id} to={lp(`/workshops/${w.slug}`)} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#0066FF]">
              <div className="aspect-[16/10] bg-[#F1F5F9]">
                <SmartImage src={w.images[0]} alt={w.title[locale]} className="w-full h-full object-cover" />
              </div>
              <div className="p-4 space-y-1.5">
                <div className="text-[11px] font-semibold text-[#0F766E] uppercase">{w.category} · {w.durationMinutes}m</div>
                <h3 className="text-sm font-bold text-[#172B4D] line-clamp-2">{w.title[locale]}</h3>
                <div className="text-sm font-bold text-[#10233F] tabular-nums">{fmt(w.pricePerPersonVnd)}{t('localHub.perPerson')}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export function NearMeV2Page() {
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const [geoState, setGeoState] = useState<'idle' | 'locating' | 'granted' | 'denied' | 'unavailable' | 'timeout'>('idle');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedDest, setSelectedDest] = useState('da-lat');
  const [radiusKm, setRadiusKm] = useState<number>(10);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);

  const requestGeo = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoState('unavailable');
      return;
    }
    setGeoState('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoState('granted');
      },
      (err) => {
        if (err.code === 1) setGeoState('denied');
        else if (err.code === 3) setGeoState('timeout');
        else setGeoState('unavailable');
      },
      { timeout: 8000, maximumAge: 60000 }
    );
  };

  const anchorDest = useMemo(
    () => DESTINATIONS.find((d) => d.slug === selectedDest) ?? DESTINATIONS[0],
    [selectedDest]
  );

  const anchorCoords = useMemo<{ lat: number; lng: number }>(() => {
    if (geoState === 'granted' && userCoords) return userCoords;
    return anchorDest.coordinates ?? { lat: 11.9404, lng: 108.4583 };
  }, [geoState, userCoords, anchorDest]);

  const curatedNearby = useMemo(
    () => DEMO_VENUES.filter((v) => v.destinationSlug === selectedDest),
    [selectedDest]
  );

  const catalogNearby = useMemo(() => {
    const res = searchCanonicalCatalog({
      destinationSlug: selectedDest,
      page: 1,
      pageSize: 36,
      locale,
    });
    return res.items
      .filter((it) => it.completeness.publicationStatus === 'published')
      .map((it) => ({
        item: it,
        distanceKm: straightLineDistanceKm(anchorCoords.lat, anchorCoords.lng, it.lat, it.lng),
      }))
      .filter((entry) => entry.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [selectedDest, anchorCoords, radiusKm, locale]);

  const mapMarkers = useMemo<SmartMapMarker[]>(() => {
    return catalogNearby.slice(0, 30).map(({ item }) => ({
      id: item.slug,
      lat: item.lat,
      lng: item.lng,
      label: item.title[locale],
      priceLabel: item.priceVnd > 0 ? fmt(item.priceVnd) : undefined,
      category: item.industry,
    }));
  }, [catalogNearby, locale, fmt]);

  const geoLabel =
    geoState === 'locating'
      ? t('nearMeV2.geoLocating')
      : geoState === 'granted'
        ? t('nearMeV2.geoGranted')
        : geoState === 'denied'
          ? t('nearMeV2.geoDenied')
          : geoState === 'timeout'
            ? t('nearMeV2.geoTimeout')
            : geoState === 'unavailable'
              ? t('nearMeV2.geoUnavailable')
              : t('nearMeV2.geoIdle');

  return (
    <div
      className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6"
      data-geo-state={geoState}
      data-user-coords={geoState === 'granted' && userCoords ? `${userCoords.lat.toFixed(4)},${userCoords.lng.toFixed(4)}` : ''}
      data-radius-km={radiusKm}
    >
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#172B4D]">{t('nearMeV2.pageTitle')}</h1>
          <p className="text-xs text-[#64748B]">{t('nearMeV2.pageSubtitle')}</p>
        </div>
        <button
          type="button"
          data-testid="near-me-geo-btn"
          onClick={requestGeo}
          disabled={geoState === 'locating'}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-60 text-white text-xs font-semibold shrink-0"
        >
          <MapPin className="h-4 w-4" />
          {geoLabel}
        </button>
      </div>

      {geoState === 'granted' && userCoords && (
        <div
          data-testid="near-me-geo-granted"
          className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-xs text-[#065F46] tabular-nums"
        >
          {t('nearMeV2.geoGrantedBanner', {
            coords: `${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}`,
            radius: radiusKm,
          })}
        </div>
      )}

      {(geoState === 'denied' || geoState === 'timeout' || geoState === 'unavailable') && (
        <div
          data-testid="near-me-geo-notice"
          className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]"
        >
          {geoState === 'denied'
            ? t('nearMeV2.geoDeniedNotice')
            : geoState === 'timeout'
              ? t('nearMeV2.geoTimeoutNotice')
              : t('nearMeV2.geoUnavailableNotice')}
        </div>
      )}

      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-2">
          <span className="text-[#64748B] font-medium">{t('nearMeV2.areaLabel')}</span>
          <select
            data-testid="near-me-dest-select"
            value={selectedDest}
            onChange={(e) => {
              setSelectedDest(e.target.value);
              if (geoState === 'granted') setGeoState('idle');
            }}
            className="h-9 rounded-xl border border-[#E2E8F0] bg-white px-3 text-[#172B4D]"
          >
            {DESTINATIONS.map((d) => (
              <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[#64748B] font-medium">{t('nearMeV2.radiusLabel')}</span>
          {[2, 5, 10, 20, 50].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRadiusKm(r)}
              className={`px-2.5 py-1 rounded-lg border tabular-nums font-semibold ${
                radiusKm === r
                  ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]'
                  : 'border-[#E2E8F0] bg-white text-[#64748B]'
              }`}
            >
              {r} km
            </button>
          ))}
        </div>

        <span className="ml-auto text-[#64748B] tabular-nums">
          {t('nearMeV2.placesCount', { count: curatedNearby.length + catalogNearby.length })}
        </span>
      </div>

      <NTripSmartMapCanvas
        markers={mapMarkers}
        selectedId={selectedMarkerId}
        onSelectMarker={setSelectedMarkerId}
        center={anchorCoords}
        zoom={12}
        radiusKm={radiusKm}
        userCenter={geoState === 'granted' ? userCoords : null}
        heightClassName="h-[340px]"
        ariaLabel={t('nearMeV2.mapAriaLabel')}
        onUserLocation={(coords) => {
          setUserCoords(coords);
          setGeoState('granted');
        }}
        onGeolocationError={() => setGeoState('denied')}
      />

      {curatedNearby.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#172B4D]">{t('nearMeV2.interactiveVenuesHeading')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {curatedNearby.map((v) => (
              <Link
                key={v.id}
                data-testid="near-me-venue-card"
                to={lp(v.kind === 'coffee' ? `/coffee/${v.slug}/menu` : v.kind === 'wellness' ? `/wellness/${v.slug}/treatments` : `/restaurants/${v.slug}/menu`)}
                className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#0066FF]"
              >
                <div className="aspect-[16/10] bg-[#F1F5F9]">
                  <SmartImage src={v.images[0]} alt={v.title[locale]} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 space-y-1">
                  <div className="text-[11px] font-semibold text-[#0066FF] uppercase">{v.kind} · {v.openingHours}</div>
                  <h3 className="text-sm font-bold text-[#172B4D]">{v.title[locale]}</h3>
                  <p className="text-xs text-[#64748B]">{v.address[locale]}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#172B4D]">
          {t('nearMeV2.catalogAroundHeading', { destination: anchorDest.name[locale] })}
        </h2>
        {catalogNearby.length === 0 ? (
          <div
            data-testid="near-me-empty-state"
            className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center space-y-3"
          >
            <p className="text-sm font-semibold text-[#172B4D]">
              {t('nearMeV2.emptyTitle', { radius: radiusKm })}
            </p>
            <p className="text-xs text-[#64748B]">{t('nearMeV2.emptyHint')}</p>
            <button
              type="button"
              onClick={() => setRadiusKm(50)}
              className="inline-flex items-center justify-center rounded-xl bg-[#0066FF] hover:bg-[#0052CC] px-4 py-2 text-xs font-semibold text-white"
            >
              {t('nearMeV2.expandRadiusBtn')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {catalogNearby.slice(0, 12).map(({ item, distanceKm }) => (
              <Link
                key={item.id}
                data-testid="near-me-venue-card"
                to={lp(item.detailRoute)}
                className={`rounded-2xl border bg-white overflow-hidden transition-colors ${
                  selectedMarkerId === item.slug ? 'border-[#0066FF] ring-2 ring-[#0066FF]/20' : 'border-[#E2E8F0] hover:border-[#0066FF]'
                }`}
              >
                <div className="aspect-[16/10] bg-[#F1F5F9]">
                  <SmartImage src={item.image} alt={item.title[locale]} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-[#0066FF] uppercase">{item.industry.replace('_', ' ')}</span>
                    <span className="text-[#64748B] tabular-nums">
                      {t('nearMeV2.distanceStraightLine', { km: distanceKm.toFixed(1) })}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#172B4D] line-clamp-1">{item.title[locale]}</h3>
                  <div className="flex items-center justify-between text-xs text-[#64748B]">
                    <span>
                      {item.coordinatePrecision === 'destination_center'
                        ? t('nearMeV2.coordCenter')
                        : t('nearMeV2.coordDemo')}
                    </span>
                    <span className="font-bold text-[#10233F] tabular-nums">
                      {item.priceVnd > 0 ? fmt(item.priceVnd) : t('nearMeV2.contactPrice')}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function VenuesDirectoryPage() {
  const { locale, lp, t } = useI18n();
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{t('localV2Ui.venuesTitle')}</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {DEMO_VENUES.map((v) => (
          <Link key={v.id} to={lp(`/venues/${v.slug}`)} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#0066FF]">
            <div className="aspect-[16/10] bg-[#F1F5F9]">
              <SmartImage src={v.images[0]} alt={v.title[locale]} className="w-full h-full object-cover" />
            </div>
            <div className="p-4 space-y-1.5">
              <div className="text-[11px] font-semibold text-[#0F766E] uppercase">{v.kind} · {v.destinationSlug}</div>
              <h2 className="text-base font-bold text-[#172B4D]">{v.title[locale]}</h2>
              <p className="text-xs text-[#64748B] line-clamp-2">{v.subtitle[locale]}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function VenueDetailV2Page() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, lp, t } = useI18n();
  const venue = DEMO_VENUES.find((v) => v.slug === slug);
  if (!venue) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8">
        <EntityNotFound
          title={t('localV2Ui.venueNotFoundTitle')}
          description={t('localV2Ui.venueNotFoundDesc')}
          primaryTo={lp('/venues')}
          primaryLabel={t('localV2Ui.venueBrowseAll')}
          secondaryTo={lp('/')}
          secondaryLabel={t('common.backHome')}
        />
      </div>
    );
  }
  const partner = DEMO_PARTNERS.find((p) => p.id === venue.supplierId);

  const actionPath =
    venue.kind === 'coffee'
      ? `/coffee/${venue.slug}/menu`
      : venue.kind === 'wellness'
        ? `/wellness/${venue.slug}/treatments`
        : `/restaurants/${venue.slug}/menu`;

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/venues')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> {t('localV2Ui.backVenues')}
      </Link>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="aspect-[21/9] bg-[#F1F5F9]">
          <SmartImage src={venue.images[0]} alt={venue.title[locale]} className="w-full h-full object-cover" />
        </div>
        <div className="p-6 space-y-4">
          <div>
            <div className="text-xs font-semibold text-[#B45309]">DEMO VENUE · {venue.kind.toUpperCase()}</div>
            <h1 className="text-2xl font-bold text-[#172B4D]">{venue.title[locale]}</h1>
            <p className="text-sm text-[#64748B] mt-1">{venue.description[locale]}</p>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link to={lp(actionPath)} className="h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold flex items-center">
              {venue.kind === 'coffee' ? t('localV2Ui.venueCtaCoffee') : venue.kind === 'wellness' ? t('localV2Ui.venueCtaWellness') : t('localV2Ui.venueCtaRestaurant')}
            </Link>
            {partner && (
              <Link to={lp(`/partners/${partner.slug}`)} className="h-10 px-5 rounded-xl border border-[#E2E8F0] text-xs font-semibold flex items-center hover:border-[#0066FF]">
                {t('localV2Ui.venuePartnerLabel', { name: partner.name })}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PartnerServiceDetailV2Page() {
  const { slug = '', serviceSlug = '' } = useParams<{ slug: string; serviceSlug: string }>();
  const { lp, t } = useI18n();
  const partner = DEMO_PARTNERS.find((p) => p.slug === slug);

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-8 space-y-4">
      <Link to={lp(`/partners/${slug}`)} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> {t('localV2Ui.backPartner')}
      </Link>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2">
        <div className="text-xs font-semibold text-[#B45309]">DEMO SERVICE ENDPOINT</div>
        <h1 className="text-2xl font-bold text-[#172B4D]">{partner?.name ?? slug} — {serviceSlug}</h1>
        <p className="text-sm text-[#64748B]">
          {t('localV2Ui.partnerServiceDemoDesc')}
        </p>
      </div>
    </div>
  );
}

export function CoffeeMenuV2Page() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { lp, t } = useI18n();
  const venue = DEMO_VENUES.find((v) => v.slug === slug && v.kind === 'coffee');
  if (!venue) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8">
        <EntityNotFound
          title={t('localV2Ui.coffeeNotFoundTitle')}
          description={t('localV2Ui.coffeeNotFoundDesc')}
          primaryTo={lp('/coffee')}
          primaryLabel={t('localV2Ui.coffeeBrowseAll')}
          secondaryTo={lp('/')}
          secondaryLabel={t('common.backHome')}
        />
      </div>
    );
  }
  return <CoffeeMenuV2Content venue={venue} />;
}

function CoffeeMenuV2Content({ venue }: { venue: (typeof DEMO_VENUES)[number] }) {
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const showToast = useNTripStore((s) => s.showToast);
  const createFoodOrder = useNTripV2Store((s) => s.createFoodOrder);

  const repeatItemParam = searchParams.get('repeatItem');
  const repeatSizeParam = searchParams.get('size');
  const repeatStrengthParam = searchParams.get('strength');
  const repeatQtyParam = Number(searchParams.get('qty') ?? '1');
  const validRepeatStrength =
    repeatStrengthParam === 'light' || repeatStrengthParam === 'medium' || repeatStrengthParam === 'strong'
      ? repeatStrengthParam
      : 'medium';

  const initialItem = DEMO_CAFE_MENU.find((m) => m.id === repeatItemParam) ?? DEMO_CAFE_MENU[0];
  const [selectedId, setSelectedId] = useState(initialItem.id);
  const [qty, setQty] = useState(Number.isFinite(repeatQtyParam) && repeatQtyParam > 0 ? Math.min(20, repeatQtyParam) : 1);
  const [sizeLabel, setSizeLabel] = useState(repeatSizeParam || initialItem.sizes?.[0]?.label.en || 'M');
  const [temperature, setTemperature] = useState<'hot' | 'iced'>('iced');
  const [coffeeStrength, setCoffeeStrength] = useState<'light' | 'medium' | 'strong'>(validRepeatStrength);
  const [sweetness, setSweetness] = useState<FoodOrderLine['sweetness']>('70%');
  const [iceLevel, setIceLevel] = useState<FoodOrderLine['iceLevel']>('normal');
  const [milkOption, setMilkOption] = useState('Condensed milk');
  const [toppings, setToppings] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [fulfillment, setFulfillment] = useState<'pickup' | 'dine_in' | 'delivery'>('pickup');
  const [pickupTime, setPickupTime] = useState('15:30');
  const [basket, setBasket] = useState<FoodOrderLine[]>([]);

  const item = DEMO_CAFE_MENU.find((m) => m.id === selectedId) ?? DEMO_CAFE_MENU[0];
  const strengthLabel =
    coffeeStrength === 'light'
      ? t('localV2Ui.coffeeStrengthLight')
      : coffeeStrength === 'strong'
        ? t('localV2Ui.coffeeStrengthStrong')
        : t('localV2Ui.coffeeStrengthMedium');
  const combinedNote = note.trim();
  const previewLine = useMemo(
    () =>
      calculateMenuLinePrice({
        item,
        quantity: qty,
        sizeLabel,
        temperature,
        sweetness,
        iceLevel,
        milkOptionLabel: milkOption,
        toppingLabels: toppings,
        strength: coffeeStrength,
        branchName: venue.title[locale],
        localeSnapshot: locale,
        note: combinedNote || strengthLabel,
      }),
    [item, qty, sizeLabel, temperature, sweetness, iceLevel, milkOption, toppings, coffeeStrength, venue.title, locale, combinedNote, strengthLabel]
  );

  const subtotal = basket.reduce((s, l) => s + l.lineTotalVnd, 0);
  const deliveryFee = fulfillment === 'delivery' && basket.length > 0 ? 18000 : 0;
  const total = subtotal + deliveryFee;

  const toggleTopping = (label: string) =>
    setToppings((prev) => (prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]));

  const submitOrder = () => {
    if (basket.length === 0) return;
    const ord = createFoodOrder({
      venueId: venue.id,
      venueSlug: venue.slug,
      venueName: venue.title[locale],
      fulfillmentMode: fulfillment === 'delivery' ? 'delivery_to_room' : fulfillment === 'dine_in' ? 'dine_in_preorder' : 'pickup',
      scheduledDate: TOMORROW,
      scheduledTime: pickupTime,
      lines: basket,
      subtotalVnd: subtotal,
      serviceFeeVnd: deliveryFee,
      totalVnd: total,
      status: 'CONFIRMED',
      paymentStatus: 'PAY_AT_VENUE',
    });
    setBasket([]);
    showToast(t('localV2Ui.coffeeOrderCreatedToast', { ref: ord.reference }));
    navigate(lp('/my-food-orders'));
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Link to={lp(`/coffee/${venue.slug}`)} className="inline-flex items-center gap-1.5 text-[#64748B] hover:text-[#0066FF]">
          <ArrowLeft className="h-4 w-4" /> {venue.title[locale]}
        </Link>
        <Link to={lp('/coffee')} className="text-xs font-semibold text-[#0066FF] hover:underline">
          {t('localV2Ui.allCoffees')}
        </Link>
      </div>
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
          <Coffee className="h-4 w-4" /> {t('localV2Ui.coffeeBadge', { count: DEMO_CAFE_MENU.length })}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{venue.title[locale]}</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DEMO_CAFE_MENU.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedId(m.id);
                  setSizeLabel(m.sizes?.[0]?.label.en ?? 'M');
                  setMilkOption(m.milkOptions?.[0]?.label.en ?? '');
                  setToppings([]);
                }}
                className={`text-left rounded-2xl border p-4 transition-colors ${
                  selectedId === m.id ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] bg-white hover:border-[#0066FF]'
                }`}
              >
                <div className="text-[11px] font-semibold text-[#0F766E]">{m.category}</div>
                <div className="text-sm font-bold text-[#172B4D]">{m.name[locale]}</div>
                <div className="text-xs text-[#64748B] line-clamp-2 mt-0.5">{m.description[locale]}</div>
                <div className="text-sm font-bold text-[#10233F] tabular-nums mt-2">{fmt(m.basePriceVnd)}</div>
              </button>
            ))}
          </div>

          {/* Customizer */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-[#172B4D]">{t('localV2Ui.coffeeCustomizeTitle', { name: item.name[locale] })}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[#64748B] mb-1">{t('localV2Ui.labelSize')}</label>
                <select value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-2 bg-white">
                  {(item.sizes ?? [{ id: 'm', label: { vi: 'M', en: 'M', zh: 'M', ja: 'M' }, priceDeltaVnd: 0 }]).map((s) => (
                    <option key={s.id} value={s.label.en}>{s.label[locale]} (+{fmt(s.priceDeltaVnd)})</option>
                  ))}
                </select>
              </div>
              {item.allowTempToggle && (
                <div>
                  <label className="block text-[#64748B] mb-1">{t('localV2Ui.labelTemp')}</label>
                  <select value={temperature} onChange={(e) => setTemperature(e.target.value as 'hot' | 'iced')} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-2 bg-white">
                    <option value="iced">{t('localV2Ui.tempIced')}</option>
                    <option value="hot">{t('localV2Ui.tempHot')}</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[#64748B] mb-1">{t('localV2Ui.labelSweetness')}</label>
                <select value={sweetness} onChange={(e) => setSweetness(e.target.value as FoodOrderLine['sweetness'])} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-2 bg-white">
                  {(['0%', '30%', '50%', '70%', '100%'] as const).map((sw) => <option key={sw} value={sw}>{sw}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[#64748B] mb-1">{t('localV2Ui.labelStrength')}</label>
                <select value={coffeeStrength} onChange={(e) => setCoffeeStrength(e.target.value as 'light' | 'medium' | 'strong')} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-2 bg-white">
                  <option value="light">{t('localV2Ui.optLight')}</option>
                  <option value="medium">{t('localV2Ui.optMedium')}</option>
                  <option value="strong">{t('localV2Ui.optStrong')}</option>
                </select>
              </div>
              <div>
                <label className="block text-[#64748B] mb-1">{t('localV2Ui.labelIce')}</label>
                <select value={iceLevel} onChange={(e) => setIceLevel(e.target.value as FoodOrderLine['iceLevel'])} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-2 bg-white">
                  <option value="none">{t('localV2Ui.iceNone')}</option>
                  <option value="less">{t('localV2Ui.iceLess')}</option>
                  <option value="normal">{t('localV2Ui.iceNormal')}</option>
                  <option value="extra">{t('localV2Ui.iceExtra')}</option>
                </select>
              </div>
              {item.milkOptions && item.milkOptions.length > 0 && (
                <div>
                  <label className="block text-[#64748B] mb-1">{t('localV2Ui.labelMilk')}</label>
                  <select value={milkOption} onChange={(e) => setMilkOption(e.target.value)} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-2 bg-white">
                    {item.milkOptions.map((mk) => (
                      <option key={mk.id} value={mk.label.en}>{mk.label[locale]} (+{fmt(mk.priceDeltaVnd)})</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {item.toppings && item.toppings.length > 0 && (
              <div className="flex flex-wrap gap-2 text-xs">
                {item.toppings.map((tp) => (
                  <label key={tp.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E2E8F0] cursor-pointer">
                    <input type="checkbox" checked={toppings.includes(tp.label.en)} onChange={() => toggleTopping(tp.label.en)} />
                    <span>{tp.label[locale]} (+{fmt(tp.priceDeltaVnd)})</span>
                  </label>
                ))}
              </div>
            )}

            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('localV2Ui.coffeeNotePh')} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs" />

            <div className="flex items-center justify-between gap-3 pt-2">
              <div className="inline-flex items-center gap-2 border border-[#E2E8F0] rounded-xl px-2 h-10">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus className="h-4 w-4" /></button>
                <span className="w-6 text-center text-sm font-bold tabular-nums">{qty}</span>
                <button type="button" onClick={() => setQty((q) => q + 1)}><Plus className="h-4 w-4" /></button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBasket((b) => [...b, previewLine]);
                  showToast(t('localV2Ui.coffeeAddedToast', { name: previewLine.name }));
                }}
                className="flex-1 h-10 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-xs font-semibold"
              >
                {t('localV2Ui.coffeeAddBtn', { price: fmt(previewLine.lineTotalVnd) })}
              </button>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-[#172B4D]">{t('localV2Ui.coffeeBasketTitle')}</h2>
          <div className="flex gap-2 text-xs">
            {(['pickup', 'dine_in', 'delivery'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFulfillment(f)}
                className={`flex-1 py-2 rounded-xl border font-semibold ${
                  fulfillment === f ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0] text-[#64748B]'
                }`}
              >
                {f === 'pickup' ? t('localV2Ui.fulfillPickup') : f === 'dine_in' ? t('localV2Ui.fulfillDineIn') : t('localV2Ui.fulfillDelivery')}
              </button>
            ))}
          </div>
          <input type="time" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)} className="w-full h-9 rounded-xl border border-[#E2E8F0] px-3 text-xs tabular-nums" />

          {basket.length === 0 ? (
            <p className="text-xs text-[#64748B] py-4 text-center">{t('localV2Ui.coffeeEmptyBasket')}</p>
          ) : (
            <ul className="space-y-2 border-y border-[#F1F5F9] py-3">
              {basket.map((line, i) => (
                <li key={i} className="text-xs flex justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#172B4D]">{line.quantity}× {line.name} ({line.sizeLabel})</div>
                    <div className="text-[#64748B]">{t('localV2Ui.coffeeLineMeta', { sweet: line.sweetness ?? '', ice: line.iceLevel ?? '' })} {line.milkOption ? `· ${line.milkOption}` : ''}</div>
                  </div>
                  <div className="font-bold tabular-nums">{fmt(line.lineTotalVnd)}</div>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-1 text-xs">
            <div className="flex justify-between"><span>{t('localV2Ui.labelSubtotal')}</span><span className="tabular-nums">{fmt(subtotal)}</span></div>
            {deliveryFee > 0 && <div className="flex justify-between"><span>{t('localV2Ui.labelDemoDeliveryFee')}</span><span className="tabular-nums">{fmt(deliveryFee)}</span></div>}
            <div className="flex justify-between text-base font-bold text-[#10233F] pt-2 border-t border-[#E2E8F0]">
              <span>{t('localV2Ui.labelOrderTotal')}</span><span className="tabular-nums">{fmt(total)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={basket.length === 0}
            onClick={submitOrder}
            className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-sm font-semibold"
          >
            {t('localV2Ui.coffeeSubmitBtn')}
          </button>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={venue.destinationSlug}
        currentId={venue.id}
        currentModule="coffee"
        supplierId={venue.supplierId}
      />
    </div>
  );
}

export function RestaurantMenuReservationPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { lp, t } = useI18n();
  const venue = DEMO_VENUES.find((v) => v.slug === slug && v.kind === 'restaurant');
  if (!venue) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8">
        <EntityNotFound
          title={t('localV2Ui.restNotFoundTitle')}
          description={t('localV2Ui.restNotFoundDesc')}
          primaryTo={lp('/restaurants')}
          primaryLabel={t('localV2Ui.restBrowseAll')}
          secondaryTo={lp('/')}
          secondaryLabel={t('common.backHome')}
        />
      </div>
    );
  }
  return <RestaurantMenuReservationContent venue={venue} />;
}

function RestaurantMenuReservationContent({ venue }: { venue: (typeof DEMO_VENUES)[number] }) {
  const { locale, lp, t } = useI18n();
  const navigate = useNavigate();
  const showToast = useNTripStore((s) => s.showToast);
  const reservations = useNTripV2Store((s) => s.tableReservations);
  const createTableReservation = useNTripV2Store((s) => s.createTableReservation);

  const [date, setDate] = useState(TOMORROW);
  const [startTime, setStartTime] = useState('19:00');
  const [partySize, setPartySize] = useState(2);
  const [preferredIndoor, setPreferredIndoor] = useState(true);
  const [note, setNote] = useState('');

  const tableMatch = useMemo(
    () =>
      findAvailableDiningTable({
        tables: DEMO_DINING_TABLES,
        venueId: 'ven-rest-dl',
        date,
        startTime,
        durationMinutes: 90,
        partySize,
        preferredIndoor,
        existingReservations: reservations,
      }),
    [date, startTime, partySize, preferredIndoor, reservations]
  );

  const handleBook = () => {
    if (!tableMatch.available || !tableMatch.table) {
      showToast(t('localV2Ui.restNoTableToast'));
      return;
    }
    const rec = createTableReservation({
      venueId: venue.id,
      venueSlug: venue.slug,
      venueName: venue.title[locale],
      tableId: tableMatch.table.tableId,
      tableLabel: tableMatch.table.label,
      date,
      startTime,
      durationMinutes: 90,
      partySize,
      customerName: t('localV2Ui.restGuestDemo'),
      customerPhone: '0900000000',
      notes: note.trim(),
      status: 'CONFIRMED',
    });
    showToast(t('localV2Ui.restBookedToast', { table: tableMatch.table.label, ref: rec.reference }));
    navigate(lp('/my-reservations'));
  };

  return (
    <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/restaurants')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> {t('localV2Ui.restBackLabel')}
      </Link>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
            <Utensils className="h-4 w-4" /> TABLE COLLISION CHECK (DEMO)
          </div>
          <h1 className="text-2xl font-bold text-[#172B4D]">{t('localV2Ui.restTitle', { name: venue.title[locale] })}</h1>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
          <input type="number" min={1} max={10} value={partySize} onChange={(e) => setPartySize(Math.max(1, Number(e.target.value) || 1))} className="h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
        </div>
        <div className="flex gap-2 text-xs">
          <button type="button" onClick={() => setPreferredIndoor(true)} className={`px-3 py-2 rounded-xl border font-semibold ${preferredIndoor ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0]'}`}>{t('localV2Ui.restIndoor')}</button>
          <button type="button" onClick={() => setPreferredIndoor(false)} className={`px-3 py-2 rounded-xl border font-semibold ${!preferredIndoor ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0]'}`}>{t('localV2Ui.restOutdoor')}</button>
        </div>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('localV2Ui.restNotePh')} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm" />

        <div className={`rounded-xl p-4 text-xs font-medium ${tableMatch.available ? 'bg-[#ECFDF5] text-[#0F766E]' : 'bg-[#FEF2F2] text-[#DC2626]'}`}>
          {tableMatch.available && tableMatch.table
            ? t('localV2Ui.restAvailText', { table: tableMatch.table.label, area: tableMatch.table.area, cap: tableMatch.table.seatingCapacity })
            : t('localV2Ui.restUnavailText', { reason: tableMatch.reason === 'table_collision' ? t('localV2Ui.restReasonCollision') : t('localV2Ui.restReasonCapacity') })}
        </div>

        <button
          type="button"
          disabled={!tableMatch.available}
          onClick={handleBook}
          className="h-11 px-6 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-sm font-semibold"
        >
          {t('localV2Ui.restSubmitBtn')}
        </button>
      </div>
    </div>
  );
}

export function SpaTreatmentsV2Page() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { lp, t } = useI18n();
  const venue = DEMO_VENUES.find((v) => v.slug === slug && v.kind === 'wellness');
  if (!venue) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8">
        <EntityNotFound
          title={t('localV2Ui.spaNotFoundTitle')}
          description={t('localV2Ui.spaNotFoundDesc')}
          primaryTo={lp('/wellness')}
          primaryLabel={t('localV2Ui.spaBrowseAll')}
          secondaryTo={lp('/')}
          secondaryLabel={t('common.backHome')}
        />
      </div>
    );
  }
  return <SpaTreatmentsV2Content venue={venue} />;
}

function SpaTreatmentsV2Content({ venue }: { venue: (typeof DEMO_VENUES)[number] }) {
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const showToast = useNTripStore((s) => s.showToast);
  const appointments = useNTripV2Store((s) => s.spaAppointments);
  const createSpaAppointment = useNTripV2Store((s) => s.createSpaAppointment);

  const [treatmentId, setTreatmentId] = useState(DEMO_SPA_TREATMENTS[0].id);
  const [staffId, setStaffId] = useState(DEMO_SPA_STAFF[0].staffId);
  const [roomId, setRoomId] = useState('room-zen-1');
  const [date, setDate] = useState(TOMORROW);
  const [startTime, setStartTime] = useState('14:00');

  const treatment = DEMO_SPA_TREATMENTS.find((x) => x.id === treatmentId) ?? DEMO_SPA_TREATMENTS[0];
  const staff = DEMO_SPA_STAFF.find((x) => x.staffId === staffId) ?? DEMO_SPA_STAFF[0];

  const avail = useMemo(
    () =>
      checkSpaAppointmentAvailability({
        treatment,
        staff,
        roomId,
        date,
        startTime,
        existingAppointments: appointments,
      }),
    [treatment, staff, roomId, date, startTime, appointments]
  );

  const handleBook = () => {
    if (!avail.available) {
      showToast(t('localV2Ui.spaConflictToast', { reason: avail.reason ?? '' }));
      return;
    }
    const rec = createSpaAppointment({
      venueId: venue.id,
      venueSlug: venue.slug,
      venueName: venue.title[locale],
      treatmentId: treatment.id,
      treatmentName: treatment.name[locale],
      staffId: staff.staffId,
      staffName: staff.name,
      roomId,
      date,
      startTime,
      endTime: avail.endTime,
      totalBlockMinutes: avail.totalBlockMinutes,
      priceVnd: treatment.basePriceVnd,
      status: 'CONFIRMED',
      customerName: t('localV2Ui.restGuestDemo'),
      customerPhone: '0900000000',
      notes: '',
    });
    showToast(t('localV2Ui.spaBookedToast', { ref: rec.reference }));
    navigate(lp('/my-appointments'));
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <Link to={lp(`/wellness/${venue.slug}`)} className="inline-flex items-center gap-1.5 text-[#64748B] hover:text-[#0066FF]">
          <ArrowLeft className="h-4 w-4" /> {venue.title[locale]}
        </Link>
        <Link to={lp('/wellness')} className="text-xs font-semibold text-[#0066FF] hover:underline">
          {t('localV2Ui.allWellness')}
        </Link>
      </div>
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
            <Sparkles className="h-4 w-4" /> {t('localV2Ui.spaBadge', { count: DEMO_SPA_TREATMENTS.length })}
          </div>
          <h1 className="text-2xl font-bold text-[#172B4D]">{venue.title[locale]}</h1>
          <p className="text-xs text-[#64748B]">{t('localV2Ui.spaDesc')}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DEMO_SPA_TREATMENTS.map((tr) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => setTreatmentId(tr.id)}
              className={`text-left rounded-2xl border p-4 transition-colors ${treatmentId === tr.id ? 'border-[#0066FF] bg-[#EFF6FF]' : 'border-[#E2E8F0] hover:border-[#94A3B8]'}`}
            >
              <div className="text-sm font-bold text-[#172B4D]">{tr.name[locale]}</div>
              <p className="text-[11px] text-[#64748B] mt-1 line-clamp-2">{tr.description[locale]}</p>
              <div className="text-[11px] text-[#0F766E] font-medium mt-1.5">
                {t('localV2Ui.spaDurationMeta', { dur: tr.durationMinutes, prep: tr.prepMinutes, clean: tr.cleanupMinutes })}
              </div>
              <div className="text-sm font-bold text-[#10233F] tabular-nums mt-2">{fmt(tr.basePriceVnd)}</div>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 bg-white">
            {DEMO_SPA_STAFF.map((s) => <option key={s.staffId} value={s.staffId}>{s.name} (★ {s.rating})</option>)}
          </select>
          <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 bg-white">
            <option value="room-zen-1">{t('localV2Ui.spaRoomZen1')}</option>
            <option value="room-zen-2">{t('localV2Ui.spaRoomZen2')}</option>
            <option value="room-wash-1">{t('localV2Ui.spaRoomWash1')}</option>
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 tabular-nums" />
          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="h-10 rounded-xl border border-[#E2E8F0] px-3 tabular-nums" />
        </div>

        <div className={`rounded-xl p-4 text-xs font-medium ${avail.available ? 'bg-[#ECFDF5] text-[#0F766E]' : 'bg-[#FEF2F2] text-[#DC2626]'}`}>
          {avail.available
            ? t('localV2Ui.spaAvailText', { end: avail.endTime, mins: avail.totalBlockMinutes })
            : t('localV2Ui.spaConflictText', { reason: avail.reason === 'staff_collision' ? t('localV2Ui.spaConflictStaff') : t('localV2Ui.spaConflictRoom') })}
        </div>

        <button
          type="button"
          disabled={!avail.available}
          onClick={handleBook}
          className="h-11 px-6 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-40 text-white text-sm font-semibold"
        >
          {t('localV2Ui.spaSubmitBtn', { price: fmt(treatment.basePriceVnd) })}
        </button>
      </div>

      <RelatedModulesSection
        destinationSlug={venue.destinationSlug}
        currentId={venue.id}
        currentModule="wellness"
        supplierId={venue.supplierId}
      />
    </div>
  );
}

export function WorkshopsListPage() {
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const [params] = useSearchParams();
  const [dest, setDest] = useState(params.get('dest') || '');
  const list = useMemo(
    () => (dest ? DEMO_WORKSHOPS.filter((w) => w.destinationSlug === dest) : DEMO_WORKSHOPS),
    [dest]
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#0F766E] uppercase">DEMO WORKSHOPS</div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#172B4D]">{t('localV2Ui.wsTitle')}</h1>
        </div>
        <select
          value={dest}
          onChange={(e) => setDest(e.target.value)}
          aria-label={t('localV2Ui.wsFilterDestAria')}
          className="h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm"
        >
          <option value="">{t('localV2Ui.allDestinations')}</option>
          {DESTINATIONS.map((d) => (
            <option key={d.slug} value={d.slug}>{d.name[locale]}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {list.map((w) => (
          <Link key={w.id} to={lp(`/workshops/${w.slug}`)} className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden hover:border-[#0066FF]">
            <div className="aspect-[16/10] bg-[#F1F5F9]">
              <SmartImage src={w.images[0]} alt={w.title[locale]} className="w-full h-full object-cover" />
            </div>
            <div className="p-4 space-y-1.5">
              <div className="text-[11px] font-semibold text-[#0066FF] uppercase">{w.category} · {w.destinationSlug}</div>
              <h2 className="text-sm font-bold text-[#172B4D]">{w.title[locale]}</h2>
              <p className="text-xs text-[#64748B] line-clamp-2">{w.subtitle[locale]}</p>
              <div className="text-sm font-bold text-[#10233F] tabular-nums pt-1">{fmt(w.pricePerPersonVnd)}{t('localV2Ui.perPerson')}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function WorkshopDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { locale, lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const navigate = useNavigate();
  const showToast = useNTripStore((s) => s.showToast);
  const enrollments = useNTripV2Store((s) => s.workshopEnrollments);
  const createWorkshopEnrollment = useNTripV2Store((s) => s.createWorkshopEnrollment);

  const ws = DEMO_WORKSHOPS.find((w) => w.slug === slug);
  const [date, setDate] = useState(TOMORROW);
  const [startTime, setStartTime] = useState(ws?.defaultTimes[0] ?? '09:00');
  const [participants, setParticipants] = useState(2);

  if (!ws) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-[#64748B]">{t('localV2Ui.wsNotFound')}</div>;
  }

  const check = checkWorkshopSession({ workshop: ws, date, startTime, participants, enrollments });

  const handleEnroll = () => {
    const isWaitlist = !check.available && check.canWaitlist;
    if (!check.available && !check.canWaitlist) {
      showToast(t('localV2Ui.wsFullToast'));
      return;
    }
    const rec = createWorkshopEnrollment({
      workshopId: ws.id,
      workshopSlug: ws.slug,
      workshopTitle: ws.title[locale],
      date,
      startTime,
      participants,
      totalPriceVnd: ws.pricePerPersonVnd * participants,
      status: isWaitlist ? 'WAITLISTED' : 'CONFIRMED',
      customerName: t('localV2Ui.restGuestDemo'),
    });
    showToast(isWaitlist ? t('localV2Ui.wsWaitlistToast', { ref: rec.reference }) : t('localV2Ui.wsEnrolledToast', { ref: rec.reference }));
    navigate(lp('/my-activities'));
  };

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to={lp('/workshops')} className="inline-flex items-center gap-1.5 text-sm text-[#64748B] hover:text-[#0066FF]">
        <ArrowLeft className="h-4 w-4" /> Workshops
      </Link>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-[#E2E8F0]">
            <SmartImage src={ws.images[0]} alt={ws.title[locale]} className="w-full h-full object-cover" />
          </div>
          <h1 className="text-2xl font-bold text-[#172B4D]">{ws.title[locale]}</h1>
          <p className="text-sm text-[#64748B]">{ws.subtitle[locale]}</p>
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 text-xs space-y-1 text-[#64748B]">
            <div>Host: <strong className="text-[#172B4D]">{ws.hostName}</strong></div>
            <div>{t('localV2Ui.wsMeetingPoint')} <strong className="text-[#172B4D]">{ws.meetingPoint[locale]}</strong></div>
            <div>{t('localV2Ui.wsAgeCap', { age: ws.ageRestriction, max: ws.maxParticipants })}</div>
            <div>{t('localV2Ui.wsMaterials')} <strong className="text-[#172B4D]">{ws.materialsIncluded.map((m) => m[locale]).join(', ')}</strong></div>
          </div>
        </div>

        <aside className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4 h-fit">
          <div className="text-xl font-bold text-[#10233F] tabular-nums">{fmt(ws.pricePerPersonVnd)} <span className="text-xs font-normal text-[#64748B]">{t('localV2Ui.perPerson')}</span></div>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
          <div className="flex flex-wrap gap-2">
            {ws.defaultTimes.map((tm) => (
              <button key={tm} type="button" onClick={() => setStartTime(tm)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${startTime === tm ? 'border-[#0066FF] bg-[#EFF6FF] text-[#0066FF]' : 'border-[#E2E8F0]'}`}>
                {tm}
              </button>
            ))}
          </div>
          <input type="number" min={1} max={ws.maxParticipants} value={participants} onChange={(e) => setParticipants(Math.max(1, Number(e.target.value) || 1))} className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm tabular-nums" />
          <div className="text-xs text-[#64748B]">
            <strong className="text-[#172B4D] tabular-nums">{t('localV2Ui.wsRemainingSeats', { rem: check.remainingSeats, max: ws.maxParticipants })}</strong>
          </div>
          <div className="flex justify-between font-bold text-[#10233F] pt-2 border-t border-[#E2E8F0]">
            <span>{t('localV2Ui.labelTotal')}</span><span className="tabular-nums">{fmt(ws.pricePerPersonVnd * participants)}</span>
          </div>
          <button type="button" onClick={handleEnroll} className="w-full h-11 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold">
            {check.available ? t('localV2Ui.wsEnrollBtn') : check.canWaitlist ? t('localV2Ui.wsWaitlistBtn') : t('localV2Ui.wsSoldOutBtn')}
          </button>
        </aside>
      </div>

      <RelatedModulesSection
        destinationSlug={ws.destinationSlug}
        currentId={ws.id}
        currentModule="workshop"
        supplierId={ws.supplierId}
      />
    </div>
  );
}

export function LocalCategorySimplePage({ kind }: { kind: 'activities' | 'coworking' | 'luggage' | 'laundry' | 'events' }) {
  const { lp, t } = useI18n();
  const copy = {
    activities: { title: t('localV2Ui.catActivitiesTitle'), desc: t('localV2Ui.catActivitiesDesc'), link: '/workshops', cta: t('localV2Ui.catActivitiesCta') },
    coworking: { title: t('localV2Ui.catCoworkingTitle'), desc: t('localV2Ui.catCoworkingDesc'), link: '/coffee/mist-roasters-da-lat-demo/menu', cta: t('localV2Ui.catCoworkingCta') },
    luggage: { title: t('localV2Ui.catLuggageTitle'), desc: t('localV2Ui.catLuggageDesc'), link: '/local', cta: t('localV2Ui.catLocalBackCta') },
    laundry: { title: t('localV2Ui.catLaundryTitle'), desc: t('localV2Ui.catLaundryDesc'), link: '/local', cta: t('localV2Ui.catLocalBackCta') },
    events: { title: t('localV2Ui.catEventsTitle'), desc: t('localV2Ui.catEventsDesc'), link: '/workshops', cta: t('localV2Ui.catEventsCta') },
  }[kind];

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 space-y-4">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 space-y-3">
        <div className="text-xs font-semibold text-[#B45309]">DEMO CATEGORY</div>
        <h1 className="text-2xl font-bold text-[#172B4D]">{copy.title}</h1>
        <p className="text-sm text-[#64748B]">{copy.desc}</p>
        <div className="pt-2">
          <Link to={lp(copy.link)} className="inline-flex h-10 px-5 rounded-xl bg-[#0066FF] text-white text-xs font-semibold items-center">
            {copy.cta}
          </Link>
        </div>
      </div>
    </div>
  );
}

export function MyAppointmentsPage() {
  const { t } = useI18n();
  const { format: fmt } = useCurrency();
  const appts = useNTripV2Store((s) => s.spaAppointments);
  const cancelSpaAppointment = useNTripV2Store((s) => s.cancelSpaAppointment);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#172B4D]">{t('localV2Ui.myApptsTitle')}</h1>
      {appts.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">{t('localV2Ui.myApptsEmpty')}</div>
      ) : (
        <div className="space-y-3">
          {appts.map((a) => (
            <div key={a.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#0F766E] tabular-nums">{a.reference} · {a.status}</div>
                <div className="text-base font-bold text-[#172B4D]">{a.treatmentName}</div>
                <div className="text-xs text-[#64748B]"><CalendarClock className="inline h-3.5 w-3.5 mr-1" />{a.date} {a.startTime}–{a.endTime} · {a.staffName} · {a.roomId}</div>
              </div>
              <div className="text-right space-y-1">
                <div className="text-sm font-bold tabular-nums">{fmt(a.priceVnd)}</div>
                {a.status !== 'CANCELLED' && (
                  <button type="button" onClick={() => cancelSpaAppointment(a.id)} className="text-xs font-semibold text-[#DC2626] hover:underline">
                    {t('localV2Ui.cancelApptBtn')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MyTableReservationsPage() {
  const { t } = useI18n();
  const reservations = useNTripV2Store((s) => s.tableReservations);
  const cancelTableReservation = useNTripV2Store((s) => s.cancelTableReservation);

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-[#172B4D]">{t('localV2Ui.myResTitle')}</h1>
      {reservations.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">{t('localV2Ui.myResEmpty')}</div>
      ) : (
        <div className="space-y-3">
          {reservations.map((r) => (
            <div key={r.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#0066FF] tabular-nums">{r.reference} · {r.status}</div>
                <div className="text-base font-bold text-[#172B4D]">{r.venueName} — {t('localV2Ui.tableLabel', { table: r.tableLabel })}</div>
                <div className="text-xs text-[#64748B]">{r.date} {r.startTime} · {t('localV2Ui.guestsCount', { count: r.partySize })}</div>
              </div>
              {r.status !== 'CANCELLED' && (
                <button type="button" onClick={() => cancelTableReservation(r.id)} className="text-xs font-semibold text-[#DC2626] hover:underline">
                  {t('localV2Ui.cancelTableBtn')}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MyFoodOrdersPage() {
  const { lp, t } = useI18n();
  const { format: fmt } = useCurrency();
  const showToast = useNTripStore((s) => s.showToast);
  const orders = useNTripV2Store((s) => s.foodOrders);

  const strengthText = (s?: 'light' | 'medium' | 'strong') =>
    s === 'light'
      ? t('localV2Ui.strengthWordLight')
      : s === 'strong'
        ? t('localV2Ui.strengthWordStrong')
        : s === 'medium'
          ? t('localV2Ui.strengthWordMedium')
          : '';

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-[#172B4D]">{t('localV2Ui.myFoodTitle')}</h1>
        <p className="text-xs text-[#64748B]">{t('localV2Ui.myFoodSub')}</p>
      </div>
      {orders.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">{t('localV2Ui.myFoodEmpty')}</div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => {
            const firstLine = o.lines[0];
            const repeatParams = new URLSearchParams();
            if (firstLine?.menuItemId) repeatParams.set('repeatItem', firstLine.menuItemId);
            if (firstLine?.sizeLabel) repeatParams.set('size', firstLine.sizeLabel);
            if (firstLine?.strength) repeatParams.set('strength', firstLine.strength);
            if (firstLine?.quantity) repeatParams.set('qty', String(firstLine.quantity));
            const repeatHref = `/coffee/${o.venueSlug}/menu${repeatParams.toString() ? `?${repeatParams.toString()}` : ''}`;

            return (
              <div key={o.id} className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#0066FF] tabular-nums">{o.reference} · {o.fulfillmentMode} · {o.status}</div>
                    <div className="text-base font-bold text-[#172B4D]">{o.venueName}</div>
                  </div>
                  <div className="text-base font-bold text-[#10233F] tabular-nums">{fmt(o.totalVnd)}</div>
                </div>
                <div className="text-xs text-[#64748B] space-y-1">
                  {o.lines.map((l, idx) => (
                    <div key={`${o.id}-${idx}`}>
                      {l.quantity}× <strong className="text-[#172B4D]">{l.name}</strong> ({l.sizeLabel}, {t('localV2Ui.myFoodLineMeta', { sweet: l.sweetness ?? '' })}
                      {l.strength ? `, ${t('localV2Ui.myFoodStrengthMeta', { strength: strengthText(l.strength) })}` : ''}
                      {l.branchName ? ` · ${l.branchName}` : ''})
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#64748B]">{t('localV2Ui.myFoodScheduled', { date: o.scheduledDate, time: o.scheduledTime })}</span>
                  <Link
                    to={lp(repeatHref)}
                    onClick={() => showToast(t('localV2Ui.myFoodReorderToast', { ref: o.reference }))}
                    className="inline-flex items-center justify-center min-h-[34px] rounded-xl border border-[#0066FF] px-3 text-xs font-semibold text-[#0066FF] hover:bg-[#EFF6FF]"
                  >
                    {t('localV2Ui.myFoodReorderBtn')}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
