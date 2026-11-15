import type { SVGProps } from 'react';
import { gameColors as c } from '../miki/tokens';

/** Собственные иконки игрового слоя. Молния совпадает с lightning-streak.svg платформы. */
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number, props: IconProps) => ({
  width: size,
  height: size,
  'aria-hidden': true as const,
  focusable: false as const,
  ...props,
});

export const BOLT_PATH =
  'M638 224C649 210 663 203 678 203C705 203 726 224 726 251C726 256 725 261 724 266L672 488C669 500 673 514 685 514H899C928 514 947 530 951 552C954 568 948 583 938 595L584 1029C572 1043 559 1049 545 1049C520 1049 503 1030 503 1007C503 1003 504 999 505 995L571 750C575 734 569 722 557 722H345C319 722 299 702 299 676C299 658 307 643 319 628L638 224Z';
export const HEX_PATH =
  'M15.9 2.1a6 6 0 0 1 6.2 0l12.8 7.7a6 6 0 0 1 2.9 5.1v16.2a6 6 0 0 1-2.9 5.1l-12.8 7.7a6 6 0 0 1-6.2 0L3.1 36.2a6 6 0 0 1-2.9-5.1V14.9a6 6 0 0 1 2.9-5.1L15.9 2.1Z';

export function BoltIcon({
  size = 24,
  active = true,
  ...props
}: IconProps & { active?: boolean }) {
  return (
    <svg viewBox="280 184 692 886" {...base(size, props)}>
      <path d={BOLT_PATH} fill={active ? c.bolt : c.locked} />
      <path
        d="M640 300 L470 540"
        stroke={active ? '#FFF3C4' : '#F3F4F6'}
        strokeWidth="48"
        strokeLinecap="round"
        opacity=".8"
      />
    </svg>
  );
}

/** XP: шестиугольник как у Miki, со звездой. */
export function XpIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 38 46" {...base(size, props)}>
      <path d={HEX_PATH} fill={c.sky} />
      <path
        d="M19 12.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8 2.6-5.4Z"
        fill="#FCFFFF"
      />
    </svg>
  );
}

export function StarIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" {...base(size, props)}>
      <path
        d="M12 2.8l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 2.8Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CheckIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...base(size, props)}>
      <path
        d="M5 12.5l4.5 4.5L19 7.5"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CloseIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...base(size, props)}>
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LockIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...base(size, props)}>
      <rect
        x="5"
        y="10.5"
        width="14"
        height="10"
        rx="2.5"
        fill="currentColor"
      />
      <path
        d="M8.3 10.5V8a3.7 3.7 0 0 1 7.4 0v2.5"
        stroke="currentColor"
        strokeWidth="2.4"
      />
    </svg>
  );
}

export function BookIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...base(size, props)}>
      <path
        d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"
        fill="currentColor"
        opacity=".25"
      />
      <path
        d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Zm0 0v-15A2.5 2.5 0 0 1 6.5 3H20v15"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TrophyIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...base(size, props)}>
      <path d="M7 3h10v6a5 5 0 0 1-10 0V3Z" fill="currentColor" />
      <path
        d="M7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8M9.5 18h5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ChestIcon({
  size = 24,
  open = false,
  ...props
}: IconProps & { open?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" {...base(size, props)}>
      <rect x="6" y="20" width="36" height="22" rx="4" fill={c.gold} />
      <rect x="6" y="20" width="36" height="6" fill={c.boltEdge} />
      <path
        d={
          open
            ? 'M8 20 L12 6 H36 L40 20 Z'
            : 'M6 20 Q6 8 18 8 H30 Q42 8 42 20 Z'
        }
        fill="#FFD45C"
      />
      <rect x="20" y="22" width="8" height="10" rx="2" fill={c.brow} />
    </svg>
  );
}

export function DumbbellIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...base(size, props)}>
      <path
        d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SoundIcon({
  size = 24,
  on = true,
  ...props
}: IconProps & { on?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...base(size, props)}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" />
      {on ? (
        <path
          d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M16 9.5l5 5M21 9.5l-5 5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
