import { useEffect, useRef, useState, type SVGProps } from 'react';
import {
  BODY_PATHS,
  EYE_PATHS,
  type KimiEmotion,
  type KimiShape,
} from './kimi-paths';
import { KIMI_BACKGROUNDS, KIMI_COLORS } from './kimi-colors';
import styles from './kimi.module.css';

export type KimiProps = Omit<
  SVGProps<SVGSVGElement>,
  | 'children'
  | 'viewBox'
  | 'width'
  | 'height'
  | 'role'
  | 'aria-label'
  | 'aria-labelledby'
  | 'aria-hidden'
> & {
  shape?: KimiShape;
  emotion?: KimiEmotion;
  /** Colored tile by default; plain preserves the original transparent mascot. */
  variant?: 'tile' | 'plain' | 'cutout';
  /** Width and height of the square SVG canvas. */
  size?: number | string;
  /** Enables only gentle breathing and blinking, not geometric morphing. */
  animated?: boolean;
  /** Accessible name when the character conveys information. */
  label?: string;
  /** Use when nearby text already conveys the same information. */
  decorative?: boolean;
};

export function Kimi({
  shape = 'hexagon',
  emotion = 'idle',
  variant = 'tile',
  size = 160,
  animated = false,
  label = 'Kimi — помощник mental',
  decorative = false,
  className,
  ...svgProps
}: KimiProps) {
  const ref = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!animated || !ref.current) return;
    let inView = false;
    const update = () => {
      setActive(inView && document.visibilityState === 'visible');
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting ?? false;
      update();
    });
    observer.observe(ref.current);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [animated]);
  const eyePaths = EYE_PATHS[emotion];
  const isTile = variant === 'tile';
  const classes = [
    styles.root,
    animated && active ? styles.animated : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      {...svgProps}
      ref={ref}
      data-kimi-animated={animated && active}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={classes}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
      data-kimi-shape={shape}
      data-kimi-emotion={emotion}
      data-kimi-variant={variant}
    >
      {!decorative && <title>{label}</title>}
      {isTile && (
        <rect
          width="512"
          height="512"
          rx="120"
          fill={KIMI_BACKGROUNDS[shape]}
        />
      )}
      <g className={styles.pose}>
        <path
          d={BODY_PATHS[shape]}
          fill={
            variant === 'plain' ? KIMI_COLORS.plainBody : KIMI_COLORS.tileBody
          }
        />
        <g
          className={styles.eyes}
          fill={
            variant === 'plain' ? KIMI_COLORS.plainEyes : KIMI_COLORS.tileEyes
          }
        >
          <path d={eyePaths.left} />
          <path d={eyePaths.right} />
        </g>
      </g>
    </svg>
  );
}
