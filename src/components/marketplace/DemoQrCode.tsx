import { useMemo } from 'react';
import { buildDemoQrMatrix } from '@/services/ticketTransferService';

interface DemoQrCodeProps {
  payload: string;
  code: string;
  size?: number;
  label?: string;
}

export function DemoQrCode({ payload, code, size = 148, label }: DemoQrCodeProps) {
  const matrix = useMemo(() => buildDemoQrMatrix(payload, 21), [payload]);
  const cell = size / matrix.length;

  return (
    <div className="inline-flex flex-col items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={label || `Demonstration QR code ${code} — invalid for real admission`}
        className="block"
      >
        <rect width={size} height={size} fill="#FFFFFF" />
        {matrix.map((row, r) =>
          row.map((on, c) =>
            on ? (
              <rect
                key={`${r}-${c}`}
                x={c * cell}
                y={r * cell}
                width={cell + 0.25}
                height={cell + 0.25}
                fill="#10233F"
              />
            ) : null
          )
        )}
      </svg>
      <div className="text-center leading-tight">
        <div className="font-mono text-xs font-semibold text-[#10233F] tabular-nums">{code}</div>
        <div className="text-[10px] font-medium text-[#B45309] mt-0.5">
          {label || 'DEMO · NOT VALID FOR ENTRY'}
        </div>
      </div>
    </div>
  );
}
