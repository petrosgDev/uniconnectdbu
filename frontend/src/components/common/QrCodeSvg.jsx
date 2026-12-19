import { useMemo } from 'react';
import { generateQrMatrix } from '../../services/apiClient.js';

export default function QrCodeSvg({ code, size = 132 }) {
  const matrix = useMemo(() => generateQrMatrix(String(code || '')), [code]);
  const cells = matrix.length;
  const margin = 2;
  const total = cells + margin * 2;

  return (
    <div className="qr-frame" aria-label={`QR code for ticket ${code}`}>
      <svg width={size} height={size} viewBox={`0 0 ${total} ${total}`} role="img" aria-label={`QR pass ${code}`}>
        <rect width={total} height={total} fill="#FFFFFF" />
        {matrix.map((row, r) =>
          row.map((on, c) =>
            on ? <rect key={`${r}-${c}`} x={c + margin} y={r + margin} width="1" height="1" fill="#090909" /> : null
          )
        )}
      </svg>
    </div>
  );
}

