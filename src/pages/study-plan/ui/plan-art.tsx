import { brandMascot } from '@/shared/branding';
import { useArtPlayback } from '../model/use-art-playback';

export type PlanIconName =
  | 'theory'
  | 'exercise'
  | 'quiz'
  | 'flag'
  | 'crown'
  | 'check'
  | 'bars'
  | 'path'
  | 'spark';
export function PlanIcon({
  name,
  size = 24,
  animated = false,
}: {
  name: PlanIconName;
  size?: number;
  animated?: boolean;
}) {
  const art = useArtPlayback(animated);
  return (
    <svg
      ref={art}
      className={`plan-glyph plan-glyph--${name}`}
      data-animated={animated || undefined}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === 'theory' && (
        <>
          <path d="M16 8c-4-3-8-3-12-2v20c4-1 8-1 12 2 4-3 8-3 12-2V6c-4-1-8-1-12 2Z" />
          <path d="M16 8v20M8 11h4M8 16h4M20 11h4M20 16h4" />
        </>
      )}
      {name === 'exercise' && (
        <>
          <path
            d="m7 20-2 7 7-2L27 10l-5-5Z"
            fill="currentColor"
            stroke="none"
          />
          <path d="m18 9 5 5" stroke="var(--plan-icon-cutout, #fff)" />
        </>
      )}
      {name === 'quiz' && (
        <path
          d="m19 3-13 16h9l-2 10 13-17h-9Z"
          fill="currentColor"
          stroke="none"
        />
      )}
      {name === 'flag' && (
        <>
          <path d="M8 29V4" />
          <path
            d="M10 5c7-5 9 5 17 0v15c-8 5-10-5-17 0Z"
            fill="currentColor"
            stroke="none"
          />
        </>
      )}
      {name === 'crown' && (
        <path
          d="m4 9 7 5 5-9 5 9 7-5-3 17H7Z"
          fill="currentColor"
          stroke="none"
        />
      )}
      {name === 'check' && (
        <path d="m7 16 6 6L26 9" strokeWidth="4" pathLength="1" />
      )}
      {name === 'bars' && (
        <>
          <path d="M8 10h16" strokeWidth="3.5" />
          <path d="M8 16h16" strokeWidth="3.5" />
          <path d="M8 22h16" strokeWidth="3.5" />
        </>
      )}
      {name === 'path' && (
        <>
          <circle cx="7" cy="7" r="3" />
          <circle cx="25" cy="25" r="3" />
          <path d="M10 7h10a5 5 0 0 1 0 10h-8a4 4 0 0 0 0 8h10" />
        </>
      )}
      {name === 'spark' && (
        <path
          d="m16 2 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z"
          fill="currentColor"
          stroke="none"
        />
      )}
    </svg>
  );
}

export function PlanCompanion({ complete = false }: { complete?: boolean }) {
  const art = useArtPlayback();
  return (
    <svg
      ref={art}
      className="plan-companion"
      viewBox="0 0 260 250"
      fill="none"
      aria-hidden="true"
    >
      <ellipse
        className="plan-companion__shadow"
        cx="133"
        cy="226"
        rx="85"
        ry="10"
        fill="#E8EEF0"
      />
      <path
        d="M41 195c23-35 54 15 78-10s65-23 89-4"
        stroke="#CDDDE2"
        strokeWidth="4"
        strokeDasharray="7 8"
        strokeLinecap="round"
      />
      <g className="plan-companion__flag">
        <path
          d="M202 164V61"
          stroke="#F5BF42"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M205 62c20-16 23 16 44 0v43c-21 16-24-16-44 0Z"
          fill="#58A775"
        />
      </g>
      <g className="plan-companion__miki">
        <image href={brandMascot} x="3" y="37" width="220" height="220" />
        <g className="plan-companion__hat">
          <path d="m83 75 18-52 47 40" fill="#F6C84A" />
          <path d="m94 43 35 5 13 11-54 4Z" fill="#FF9142" />
          <circle cx="103" cy="22" r="9" fill="#FF9142" />
        </g>
      </g>
      <g className="plan-companion__sparkles" fill="#F6C84A">
        <path d="m26 88 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" />
        <path d="m175 22 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
        <circle cx="225" cy="140" r="5" />
      </g>
      <path
        d="m39 43 7 5m148 157 7 5"
        stroke="#58A775"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {complete && (
        <g transform="translate(171 167)">
          <circle r="24" fill="#BCE5C3" />
          <path
            d="m-10 0 7 7L11-8"
            stroke="#276144"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}

export function PlanTraveler() {
  const art = useArtPlayback();
  return (
    <svg
      ref={art}
      className="plan-traveler"
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
    >
      <g className="plan-traveler__float">
        <image href={brandMascot} x="-25" y="-25" width="150" height="150" />
      </g>
    </svg>
  );
}
