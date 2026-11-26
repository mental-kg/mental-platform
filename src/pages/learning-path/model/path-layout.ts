import type { CSSProperties } from 'react';
import {
  AlertCircle,
  Check,
  CircleHelp,
  LockKeyhole,
  Play,
  Star,
} from 'lucide-react';
import type { LearnUnit } from '@/entities/learning-path';

const wideOffsets = [0, -60, -90, -60, 0, 60, 90, 60] as const;
const narrowOffsets = [0, -26, -40, -26, 0, 26, 40, 26] as const;

export function pathOffset(index: number) {
  return {
    wide: wideOffsets[index % wideOffsets.length] ?? 0,
    narrow: narrowOffsets[index % narrowOffsets.length] ?? 0,
  };
}

export function unitColors(color: LearnUnit['color']) {
  return {
    '--unit-color': color.main,
    '--unit-shadow': color.shadow,
    '--unit-on': color.on,
  } as CSSProperties;
}

export const nodeState = {
  locked: { Icon: LockKeyhole, label: 'Пока закрыт' },
  paused: { Icon: LockKeyhole, label: 'На паузе' },
  available: { Icon: Star, label: 'Можно начать' },
  entry: { Icon: Play, label: 'Вход' },
  learning: { Icon: Play, label: 'Теория или практика' },
  mini_test: { Icon: Play, label: 'Мини-тест' },
  fixing: { Icon: Play, label: 'Работа над ошибками' },
  closed: { Icon: Check, label: 'Закрыт' },
  closed_by_test: { Icon: Check, label: 'Закрыт по тесту' },
  reopened: { Icon: AlertCircle, label: 'Нужна доработка' },
  needs_help: { Icon: CircleHelp, label: 'Нужна помощь' },
} satisfies Record<LearnUnit['state'], { Icon: typeof Star; label: string }>;

export const stepLabels: Record<string, string> = {
  entry: 'Вход',
  theory: 'Теория',
  practice: 'Практика',
  mini_test: 'Мини-тест',
  fixing: 'Разбор ошибок',
  prerequisites: 'Проверка основ',
  rework_theory: 'Теория',
  rework_practice: 'Доработка',
  rework_test: 'Повторный тест',
  review: 'Повтор',
};

export function stepPosition(step: string | null | undefined) {
  return ['entry', 'theory', 'practice', 'mini_test'].indexOf(step ?? '');
}
