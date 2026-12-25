import { useState } from 'react';
import { MapPin, AlertCircle, CheckCircle2 } from 'lucide-react';
import { NTripSmartMapCanvas } from './NTripSmartMapCanvas';
import { validateLatLng } from '@/services/geocodingAdapter';

interface PropertyLocationPickerProps {
  initialLat: number;
  initialLng: number;
  label?: string;
  onChange: (coords: { lat: number; lng: number }) => void;
}

/**
 * Interactive partner/branch location picker supporting both map click
 * and manual WGS-84 coordinate input with explicit Vietnam bounding validation.
 */
export function PropertyLocationPicker({
  initialLat,
  initialLng,
  label = 'Selected location',
  onChange,
}: PropertyLocationPickerProps) {
  const [latText, setLatText] = useState(initialLat.toFixed(6));
  const [lngText, setLngText] = useState(initialLng.toFixed(6));
  const lat = Number(latText);
  const lng = Number(lngText);
  const validation = validateLatLng(lat, lng);

  const applyCoords = (nextLat: number, nextLng: number) => {
    setLatText(nextLat.toFixed(6));
    setLngText(nextLng.toFixed(6));
    if (validateLatLng(nextLat, nextLng).valid) {
      onChange({ lat: nextLat, lng: nextLng });
    }
  };

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden space-y-0">
      <div className="p-4 border-b border-[#E2E8F0] space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#10233F]">
          <MapPin className="h-4 w-4 text-[#0066FF]" />
          <span>{label}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-[#64748B] mb-1">Latitude (-90 to 90)</label>
            <input
              type="text"
              value={latText}
              onChange={(e) => {
                setLatText(e.target.value);
                const parsed = Number(e.target.value);
                if (validateLatLng(parsed, lng).valid) onChange({ lat: parsed, lng });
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
                if (validateLatLng(lat, parsed).valid) onChange({ lat, lng: parsed });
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
                Valid WGS-84 coordinates{validation.inVietnamBounds ? ' (within Vietnam bounds).' : ' (outside Vietnam bounds — please verify).'}
              </span>
            </>
          ) : (
            <>
              <AlertCircle className="h-3.5 w-3.5 text-[#DC2626]" />
              <span className="text-[#DC2626]">Invalid coordinates ({validation.error}).</span>
            </>
          )}
        </div>
      </div>

      <NTripSmartMapCanvas
        markers={validation.valid ? [{ id: 'picked-pin', lat, lng, label }] : []}
        selectedId="picked-pin"
        center={validation.valid ? { lat, lng } : { lat: 14.0583, lng: 108.2772 }}
        zoom={validation.valid ? 13 : 5}
        heightClassName="h-[260px]"
        showStyleSwitcher={false}
        onPickCoordinates={applyCoords}
        ariaLabel="Partner location picker map"
      />
    </div>
  );
}
