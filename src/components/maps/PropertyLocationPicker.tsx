import { useState, type FormEvent } from 'react';
import { MapPin, AlertCircle, CheckCircle2, Search, Navigation } from 'lucide-react';
import { NTripSmartMapCanvas } from './NTripSmartMapCanvas';
import { validateLatLng } from '@/services/geocodingAdapter';
import { openMapProvider } from '@/services/openMapProvider';
import { useI18n } from '@/hooks/useI18n';

interface PropertyLocationPickerProps {
  initialLat: number;
  initialLng: number;
  label?: string;
  onChange: (coords: { lat: number; lng: number; address?: string }) => void;
}

/**
 * Interactive partner/branch location picker supporting:
 * - Direct click on OpenStreetMap / OpenFreeMap canvas
 * - Manual WGS-84 coordinate input with Vietnam bounding validation
 * - Explicit submit-only Nominatim address search (NO keystroke autocomplete)
 * - Optional reverse geocoding for the selected pin
 */
export function PropertyLocationPicker({
  initialLat,
  initialLng,
  label = 'Selected location',
  onChange,
}: PropertyLocationPickerProps) {
  const { t } = useI18n();
  const [latText, setLatText] = useState(initialLat.toFixed(6));
  const [lngText, setLngText] = useState(initialLng.toFixed(6));
  const [searchQuery, setSearchQuery] = useState('');
  const [resolvedAddress, setResolvedAddress] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const lat = Number(latText);
  const lng = Number(lngText);
  const validation = validateLatLng(lat, lng);

  const applyCoords = (nextLat: number, nextLng: number, address?: string) => {
    setLatText(nextLat.toFixed(6));
    setLngText(nextLng.toFixed(6));
    if (address !== undefined) setResolvedAddress(address);
    if (validateLatLng(nextLat, nextLng).valid) {
      onChange({ lat: nextLat, lng: nextLng, ...(address ? { address } : {}) });
    }
  };

  const handleAddressSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!searchQuery.trim()) return;
    setBusy(true);
    setGeoStatus(null);
    const res = await openMapProvider.geocodeOnSubmit(searchQuery);
    setBusy(false);
    if (res.ok && res.results[0]) {
      const hit = res.results[0];
      applyCoords(hit.coordinates.lat, hit.coordinates.lng, hit.displayName);
      setGeoStatus(res.cacheHit ? `${hit.displayName} (${t('v732.cacheHit')})` : hit.displayName);
    } else if (!res.ok) {
      setGeoStatus(
        res.reason === 'rate_limited'
          ? t('v732.geoRateLimited')
          : res.reason === 'not_found'
          ? t('v732.geoNotFound')
          : t('v732.geoUnavailable')
      );
    }
  };

  const handleReverseLookup = async () => {
    if (!validation.valid) return;
    setBusy(true);
    setGeoStatus(null);
    const res = await openMapProvider.reverseGeocode({ lat, lng });
    setBusy(false);
    if (res.ok) {
      setResolvedAddress(res.result.displayName);
      setGeoStatus(res.result.displayName);
      onChange({ lat, lng, address: res.result.displayName });
    } else {
      setGeoStatus(res.reason === 'rate_limited' ? t('v732.geoRateLimited') : t('v732.geoUnavailable'));
    }
  };

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
      <div className="p-4 border-b border-[#E2E8F0] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-[#10233F]">
            <MapPin className="h-4 w-4 text-[#0066FF]" />
            <span>{label}</span>
          </div>
          <span className="text-[10px] font-medium text-[#64748B]">{t('v732.pickerClickHint')}</span>
        </div>

        {/* Explicit submit-only Nominatim search (NO autocomplete on keystroke) */}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleAddressSearch();
              }
            }}
            placeholder={t('v732.pickerSearchPlaceholder')}
            className="flex-1 h-9 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs"
          />
          <button
            type="button"
            disabled={busy || searchQuery.trim().length < 2}
            onClick={() => void handleAddressSearch()}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-50 text-white text-xs font-semibold shrink-0"
          >
            <Search className="h-3.5 w-3.5" />
            {t('v732.pickerSearchBtn')}
          </button>
          <button
            type="button"
            disabled={busy || !validation.valid}
            onClick={() => void handleReverseLookup()}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-[#CBD5E1] hover:bg-[#F1F5F9] disabled:opacity-50 text-[#10233F] text-xs font-semibold shrink-0"
          >
            <Navigation className="h-3.5 w-3.5" />
            {t('v732.pickerReverseBtn')}
          </button>
        </div>

        {geoStatus && (
          <div className="rounded-xl bg-[#F6F8FC] border border-[#E2E8F0] px-3 py-1.5 text-[11px] text-[#334155]">
            {geoStatus}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[#64748B] mb-1">Latitude (-90 to 90)</label>
            <input
              type="text"
              value={latText}
              onChange={(e) => {
                setLatText(e.target.value);
                const parsed = Number(e.target.value);
                if (validateLatLng(parsed, lng).valid) onChange({ lat: parsed, lng, ...(resolvedAddress ? { address: resolvedAddress } : {}) });
              }}
              className="w-full h-9 rounded-xl border border-[#E2E8F0] px-3 tabular-nums"
              placeholder="11.940400"
            />
          </div>
          <div>
            <label className="block text-[#64748B] mb-1">Longitude (-180 to 180)</label>
            <input
              type="text"
              value={lngText}
              onChange={(e) => {
                setLngText(e.target.value);
                const parsed = Number(e.target.value);
                if (validateLatLng(lat, parsed).valid) onChange({ lat, lng: parsed, ...(resolvedAddress ? { address: resolvedAddress } : {}) });
              }}
              className="w-full h-9 rounded-xl border border-[#E2E8F0] px-3 tabular-nums"
              placeholder="108.458300"
            />
          </div>
        </div>

        <div className="text-[11px] flex items-center gap-1.5">
          {validation.valid ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
              <span className="text-[#0F766E]">
                {t('v732.pickerValidCoords')}{' '}
                {validation.inVietnamBounds ? t('v732.pickerInVietnam') : t('v732.pickerOutsideVietnam')}
              </span>
            </>
          ) : (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-[#DC2626]" />
              <span className="text-[#DC2626]">{t('v732.pickerInvalidCoords')}</span>
            </>
          )}
        </div>
      </div>

      <NTripSmartMapCanvas
        markers={validation.valid ? [{ id: 'picked-pin', lat, lng, label: resolvedAddress || label }] : []}
        selectedId="picked-pin"
        center={validation.valid ? { lat, lng } : { lat: 14.0583, lng: 108.2772 }}
        zoom={validation.valid ? 13 : 5}
        heightClassName="h-[260px]"
        showStyleSwitcher={false}
        onPickCoordinates={(pLat, pLng) => applyCoords(pLat, pLng)}
        ariaLabel="Partner location picker map"
      />
    </div>
  );
}
