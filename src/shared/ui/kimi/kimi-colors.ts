import type { KimiShape } from './kimi-paths';
export const KIMI_BACKGROUNDS: Readonly<Record<KimiShape, string>> = {
  hexagon: 'var(--kimi-red)',
  circle: 'var(--kimi-blue)',
  'rounded-square': 'var(--kimi-purple)',
  'rounded-triangle': 'var(--kimi-yellow)',
  'rounded-diamond': 'var(--kimi-teal)',
};
export const KIMI_COLORS = {
  tileBody: 'var(--brand-snow)',
  tileEyes: 'var(--kimi-ink)',
  plainBody: 'var(--brand-primary)',
  plainEyes: 'var(--brand-snow)',
} as const;
