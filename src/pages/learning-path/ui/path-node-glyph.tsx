import type { CSSProperties } from 'react';
import type { PathIcon } from '../model/path-node-visual';

const glyphs = {
  star: (
    <>
      <path
        fill="currentColor"
        d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </>
  ),
  check: (
    <>
      <path
        d="M5 12.6l4.4 4.4L19.2 7.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  lock: (
    <>
      <rect
        x="5"
        y="10.5"
        width="14"
        height="10.5"
        rx="2.5"
        fill="currentColor"
      />
      <path
        d="M8 10.5V8a4 4 0 0 1 8 0v2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
      />
    </>
  ),
  cup: (
    <>
      <path d="M7 3.5h10v4.5a5 5 0 0 1-10 0z" fill="currentColor" />
      <path
        d="M7 5H4.2a3 3 0 0 0 3 4.2M17 5h2.8a3 3 0 0 1-3 4.2"
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
      />
      <rect x="10.8" y="12.6" width="2.4" height="4" fill="currentColor" />
      <rect
        x="7.8"
        y="16.4"
        width="8.4"
        height="3.4"
        rx="1.2"
        fill="currentColor"
      />
    </>
  ),
  redo: (
    <>
      <path
        d="M19 12a7 7 0 1 1-2.1-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M17.5 3v4.5H13"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
};

export function NodeGlyph({ icon }: { icon: PathIcon }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="pn-icon"
      aria-hidden="true"
      data-icon={icon}
    >
      {glyphs[icon]}
    </svg>
  );
}

const circumference = 2 * Math.PI * 44;
const length = (circumference * (90 - 14)) / 360;
export function NodeRing({
  done,
  filling,
  appearing,
}: {
  done: number;
  filling: number | undefined;
  appearing: boolean;
}) {
  return (
    <svg
      className={appearing ? 'pn-ring is-appearing' : 'pn-ring'}
      viewBox="0 0 106 106"
      aria-hidden="true"
    >
      {[0, 1, 2, 3].map((i) => (
        <circle
          key={i}
          className={[
            'pn-seg',
            i < done && 'is-done',
            filling !== undefined && i >= filling && i < done && 'is-filling',
          ]
            .filter(Boolean)
            .join(' ')}
          cx="53"
          cy="53"
          r="44"
          strokeDasharray={`${String(length)} ${String(circumference)}`}
          style={{ '--len': length } as CSSProperties}
          transform={`rotate(${String(-83 + i * 90)} 53 53)`}
        />
      ))}
    </svg>
  );
}
