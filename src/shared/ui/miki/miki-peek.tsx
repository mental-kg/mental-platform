import { useId } from 'react';
import { SantaHat, isNewYearSeason } from './new-year-hat';

export function MikiPeek({ className }: { className?: string }) {
  const bodyGradient = useId();
  return (
    <svg
      className={className}
      viewBox="0 0 1254 1254"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={bodyGradient} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#3cc3f0" />
          <stop offset=".55" stopColor="var(--primary)" />
          <stop offset="1" stopColor="#0479a8" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${bodyGradient})`}
        stroke="#8fe0ff"
        strokeOpacity=".55"
        strokeWidth="10"
        d="M478.69 255H775.31A140 140 0 0 1 895.62 323.41L1034.88 557.46A136 136 0 0 1 1034.88 696.54L895.62 930.59A140 140 0 0 1 775.31 999H478.69A140 140 0 0 1 358.38 930.59L219.12 696.54A136 136 0 0 1 219.12 557.46L358.38 323.41A140 140 0 0 1 478.69 255Z"
      />
      <g className="miki-eyes" fill="var(--brand-snow)">
        <rect x="463" y="518" width="90" height="218" rx="45" />
        <rect x="701" y="518" width="90" height="218" rx="45" />
      </g>
      {isNewYearSeason() && <SantaHat />}
    </svg>
  );
}
