import { useId } from 'react';

export function FlameIcon({ lit, size }: { lit: boolean; size: number }) {
  const gradient = useId();
  return (
    <svg
      className="streak-flame"
      data-lit={lit}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      style={
        { '--streak-gradient': `url(#${gradient})` } as React.CSSProperties
      }
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#ffc23d" />
          <stop offset="1" stopColor="#ff7a00" />
        </linearGradient>
      </defs>
      <path
        fill="var(--flame-outer)"
        d="M26 3c2.7 8.7-4.5 11.3-1.9 17 1.9-1.2 3.2-3.4 4.1-5.7C35.1 18.3 40 25.1 40 32c0 8.7-7 14-16 14S8 40.4 8 32c0-6 2.9-11.8 7.5-16.9.5 4.1 1.8 5.9 3 6.9C17.3 12.9 22 7.5 26 3Z"
      />
      <path
        fill="var(--flame-inner)"
        d="M24 24c-.9 4.3-7 7.5-7 12.4a7 7 0 0 0 14 0c0-4.4-2.6-7.9-7-12.4Z"
      />
    </svg>
  );
}
