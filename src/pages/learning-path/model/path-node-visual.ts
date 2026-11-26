import type { LearnUnit } from '@/entities/learning-path';

export const nodeVisual = {
  locked: {
    label: 'Пока закрыт',
    icon: 'lock',
    badge: null,
    action: 'Закрыто',
  },
  paused: { label: 'На паузе', icon: 'lock', badge: null, action: 'Закрыто' },
  available: {
    label: 'Можно начать',
    icon: 'star',
    badge: null,
    action: 'Начать',
  },
  entry: { label: 'Вход', icon: 'star', badge: null, action: 'Продолжить' },
  learning: {
    label: 'Теория или практика',
    icon: 'star',
    badge: null,
    action: 'Продолжить',
  },
  mini_test: {
    label: 'Мини-тест',
    icon: 'star',
    badge: null,
    action: 'Продолжить',
  },
  fixing: {
    label: 'Работа над ошибками',
    icon: 'star',
    badge: null,
    action: 'Продолжить',
  },
  closed: { label: 'Закрыт', icon: 'check', badge: null, action: 'Повторить' },
  closed_by_test: {
    label: 'Закрыт по тесту',
    icon: 'check',
    badge: 'тест',
    action: 'Повторить',
  },
  reopened: {
    label: 'Нужна доработка',
    icon: 'redo',
    badge: null,
    action: 'Доработать',
  },
  needs_help: {
    label: 'Нужна помощь',
    icon: 'star',
    badge: '?',
    action: 'Попробовать снова',
  },
} as const satisfies Record<
  LearnUnit['state'],
  { label: string; icon: string; badge: string | null; action: string }
>;
export type PathIcon = (typeof nodeVisual)[LearnUnit['state']]['icon'] | 'cup';

export function popoverPosition(
  columnLeft: number,
  columnWidth: number,
  viewportWidth: number,
  buttonCenter: number,
  width: number,
) {
  const left = Math.max(
    16,
    Math.min(
      viewportWidth - 16 - width,
      columnLeft + (columnWidth - width) / 2,
    ),
  );
  return {
    left: left - columnLeft,
    arrow: Math.max(24, Math.min(width - 24, buttonCenter - left)),
  };
}
