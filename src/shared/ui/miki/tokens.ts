/**
 * Цвета игрового слоя. Значения совпадают с src/app/styles/tokens.css платформы
 * (brand-primary, brand-snow, attention, success, error-text) и дополняют их
 * тёмными «кромками» для приподнятых кнопок и узлов пути.
 * Переменные для CSS находятся в src/app/styles/tokens.css.
 */
export const gameColors = {
  sky: '#0593C6',
  skyEdge: '#04729A',
  skyDark: '#00668B',
  skySoft: '#E9F7FC',
  skyBorder: '#B7E2F1',
  skyLight: '#7FD3F2',
  snow: '#FCFFFF',
  pink: '#D83995',
  pinkEdge: '#A8236F',
  pinkSoft: '#FCEAF4',
  pinkText: '#94245F',
  brow: '#03587A',
  bolt: '#F3C53B',
  boltEdge: '#D9A21C',
  gold: '#F7B500',
  success: '#278742',
  successEdge: '#1B6330',
  successSoft: '#E6F7EB',
  error: '#E5484D',
  errorEdge: '#B3261E',
  errorText: '#B3261E',
  errorSoft: '#FFF0F0',
  ink: '#202124',
  muted: '#696A72',
  border: '#E8E8ED',
  locked: '#E5E7EB',
  lockedEdge: '#C9CDD3',
  lockedInk: '#A1A5AD',
} as const;

/** Пресеты движения. Используются всеми игровыми компонентами. */
export const gameMotion = {
  pop: { type: 'spring', stiffness: 520, damping: 26 },
  soft: { type: 'spring', stiffness: 260, damping: 22 },
  bouncy: { type: 'spring', stiffness: 420, damping: 13 },
  sheet: { type: 'spring', stiffness: 380, damping: 34 },
  fast: { duration: 0.15, ease: [0.16, 1, 0.3, 1] },
  base: { duration: 0.25, ease: [0.16, 1, 0.3, 1] },
  slow: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
} as const;
