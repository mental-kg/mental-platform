import type { ReactNode } from 'react';

export function StreakFlame({
  lit,
  size = 20,
}: {
  lit: boolean;
  size?: number;
}) {
  return (
    <svg
      className="streak-flame"
      data-lit={lit}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M25 4c-.9-.9-2.5-.2-2.4 1.1.5 6.3-2.2 10.1-5.1 14.1-1.1-.8-1.8-1.9-2.2-3.2-.3-1-1.5-1.3-2.3-.6C8.8 19.4 6.5 25 6.5 30.5c0 8.7 7.3 13.9 17.5 13.9s17.5-5.2 17.5-14c0-5.8-2.5-11.7-6.5-16.3-.8-.9-2.1-.5-2.4.5l-.7 2.1C30.4 11.6 27.7 6.6 25 4Z"
        fill="var(--streak-flame-fill)"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M24.1 23.2c-1.3 3.1-3.1 4.9-4.9 6.9-1.4 1.5-2.2 3.1-2.2 5 0 3.5 2.9 5.9 7 5.9s7-2.4 7-5.9c0-4.1-3-8.6-5.6-12.1-.3-.5-1.1-.4-1.3.2Z"
        fill="var(--streak-flame-inner)"
      />
    </svg>
  );
}

export function StreakEmblem({
  lit,
  large = false,
  children,
}: {
  lit: boolean;
  large?: boolean;
  children?: ReactNode;
}) {
  return (
    <span
      className="streak-emblem"
      data-lit={lit}
      data-large={large}
      aria-hidden="true"
    >
      <StreakFlame lit={lit} size={large ? 76 : 36} />
      {children}
    </span>
  );
}
