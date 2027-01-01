import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

export interface StandardQrCodeProps {
  value: string;
  size?: number;
  label?: string;
  downloadFileName?: string;
  showDownload?: boolean;
  downloadLabel?: string;
}

/**
 * Generates a real, camera-scannable ISO/IEC 18004 standard QR code using `qrcode`.
 * Never uses fake/hash-simulated SVG matrices. Renders purely client-side via canvas data URL.
 */
export function StandardQrCode({
  value,
  size = 120,
  label = 'Scannable QR Code',
  downloadFileName = 'ntrip-qr.png',
  showDownload = false,
  downloadLabel = 'PNG',
}: StandardQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const targetValue = value.trim();
    if (!targetValue) {
      setDataUrl('');
      setError('Empty QR payload');
      return;
    }

    const pixelSize = Math.max(128, Math.min(512, Math.round(size * 2)));
    QRCode.toDataURL(targetValue, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: pixelSize,
      color: {
        dark: '#10233F',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!active) return;
        setDataUrl(url);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setDataUrl('');
        setError('QR generation failed');
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (error) {
    return (
      <div
        role="img"
        aria-label={label}
        style={{ width: size, height: size }}
        className="rounded-lg border border-red-200 bg-red-50 flex items-center justify-center text-[10px] text-red-700 text-center p-2 shrink-0"
      >
        {error}
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-1.5 shrink-0">
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={label}
          width={size}
          height={size}
          className="rounded-lg border border-[#E2E8F0] bg-white object-contain"
        />
      ) : (
        <div
          aria-hidden="true"
          style={{ width: size, height: size }}
          className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] animate-pulse"
        />
      )}
      {showDownload && dataUrl && (
        <a
          href={dataUrl}
          download={downloadFileName}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0066FF] hover:underline"
        >
          <Download className="h-3 w-3" />
          {downloadLabel}
        </a>
      )}
    </div>
  );
}

/**
 * Backward-compatible export pointing to real ISO/IEC 18004 scannable QR renderer.
 */
export function DraftQrPreview(props: StandardQrCodeProps) {
  return <StandardQrCode {...props} />;
}
