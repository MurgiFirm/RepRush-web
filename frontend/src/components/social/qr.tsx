'use client';
/**
 * A link as a QR code, in one SVG path, in the current text colour.
 *
 * Load-bearing: a scanner needs dark on light with an empty border of four
 * modules. The caller gives a light background; `quiet={4}` when nothing around
 * the code is already empty.
 */
import { useMemo } from 'react';
import qrcode from 'qrcode-generator';
import { cn } from '@/lib/utils';

export function Qr({ value, quiet = 0, className }: { value: string; quiet?: number; className?: string }) {
  const { d, side } = useMemo(() => {
    // Type 0 = smallest version the data fits in; 'M' recovers ~15%, which is
    // what every wallet/ticket QR uses and survives a smudged phone screen.
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
    return { d, side: count + quiet * 2 };
  }, [value, quiet]);

  return (
    <svg
      viewBox={`0 0 ${side} ${side}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR code for ${value}`}
      className={cn('h-full w-full', className)}
    >
      <path d={d} fill="currentColor" />
    </svg>
  );
}
