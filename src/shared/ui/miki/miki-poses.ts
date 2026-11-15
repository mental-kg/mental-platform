import type { TargetAndTransition, Transition } from 'motion/react';

/**
 * Состояния Miki. Объединяют состояния Miki с лендинга (17), Kimi с платформы (8)
 * и новые игровые реакции (sad, streak, love).
 */
export type MikiState =
  | 'idle' // дыхание, моргание, иногда смотрит по сторонам
  | 'hello' // разово: прыжок-приветствие
  | 'talking' // говорит, пока печатается реплика
  | 'listening' // ждёт ответа, наклонился к вариантам
  | 'thinking' // облачко с точками, бровь вверх
  | 'writing' // записывает в блокнот
  | 'excited' // разово: подпрыгнул, когда выбрали вариант
  | 'happy' // цикл: радостно прыгает
  | 'celebrate' // разово: прыжок с оборотом и конфетти
  | 'correct' // разово: довольный кивок
  | 'wrong' // разово: мотает головой, потом грустит
  | 'focus' // цикл: сосредоточен (тест, таймер)
  | 'surprised' // разово: «Ой!»
  | 'loading' // цикл: переминается, ноты
  | 'anticipate' // цикл: замер и дрожит (считается балл)
  | 'cheer' // цикл: «Давай!» решительные брови
  | 'dash' // разово: рывок вправо (переход в платформу)
  | 'sleep' // цикл: спит, Z-z-z (неактивность)
  | 'sad' // цикл: серия сгорела, долго не заходил
  | 'streak' // цикл: серия продлена, молнии вокруг
  | 'love'; // цикл: урок без ошибок, глаза-сердечки

export type MikiLook =
  | 'center'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'up-left'
  | 'up-right'
  | 'down-left'
  | 'down-right';

export type MikiEyes = 'pill' | 'arc' | 'closed' | 'wide' | 'small' | 'heart';
export type MikiMouth = 'none' | 'smile' | 'o' | 'talk' | 'flat' | 'frown';
export type MikiBrows =
  'none' | 'neutral' | 'up' | 'sad' | 'determined' | 'quizzical';
export type MikiProp =
  | 'think'
  | 'sparks'
  | 'confetti'
  | 'sweat'
  | 'bang'
  | 'pad'
  | 'notes'
  | 'speed'
  | 'zzz'
  | 'tear'
  | 'bolts'
  | 'hearts';

export type MikiPose = {
  /** Движение всего тела: y, x, rotate. */
  root: TargetAndTransition;
  /** Сжатие/растяжение от нижней точки. */
  squash: TargetAndTransition;
  /** Тень под Miki: scaleX/opacity. */
  shadow?: TargetAndTransition;
  eyes: MikiEyes;
  brows: MikiBrows;
  mouth: MikiMouth;
  look: MikiLook;
  props: readonly MikiProp[];
  /** Разовое состояние: через сколько мс вызвать onDone. */
  oneShotMs?: number;
};

const loop = (duration: number, extra: Transition = {}): Transition => ({
  duration,
  repeat: Infinity,
  ease: 'easeInOut',
  ...extra,
});

const once = (duration: number, extra: Transition = {}): Transition => ({
  duration,
  ease: 'easeInOut',
  ...extra,
});

const breathe: TargetAndTransition = {
  scaleY: [1, 1.018, 1],
  scaleX: [1, 0.99, 1],
  transition: loop(3.2),
};

const shadowBreathe: TargetAndTransition = {
  scaleX: [1, 0.96, 1],
  transition: loop(3.2),
};

export const MIKI_POSES: Record<MikiState, MikiPose> = {
  idle: {
    root: { x: 0, y: [0, -10, 0], rotate: 0, transition: { y: loop(3.2) } },
    squash: breathe,
    shadow: shadowBreathe,
    eyes: 'pill',
    brows: 'none',
    mouth: 'none',
    look: 'center',
    props: [],
  },
  hello: {
    root: {
      x: 0,
      y: [0, -150, 0, -46, 0],
      rotate: [0, 0, -9, 9, 0],
      transition: once(1.5, { times: [0, 0.32, 0.58, 0.78, 1] }),
    },
    squash: {
      scaleY: [1, 0.84, 1.1, 0.9, 1.04, 1],
      scaleX: [1, 1.12, 0.94, 1.08, 0.98, 1],
      transition: once(1.5, { times: [0, 0.12, 0.32, 0.58, 0.8, 1] }),
    },
    shadow: {
      scaleX: [1, 1.1, 0.6, 1.1, 0.85, 1],
      transition: once(1.5, { times: [0, 0.12, 0.32, 0.58, 0.8, 1] }),
    },
    eyes: 'arc',
    brows: 'up',
    mouth: 'none',
    look: 'center',
    props: ['sparks'],
    oneShotMs: 1600,
  },
  talking: {
    root: {
      x: 0,
      y: [0, -9, 0],
      rotate: [-1.6, 1.6, -1.6],
      transition: { y: loop(0.46), rotate: loop(1.3) },
    },
    squash: {
      scaleY: [1, 1.03, 1],
      scaleX: [1, 0.985, 1],
      transition: loop(0.46),
    },
    shadow: { scaleX: [1, 0.95, 1], transition: loop(0.46) },
    eyes: 'pill',
    brows: 'up',
    mouth: 'talk',
    look: 'center',
    props: [],
  },
  listening: {
    root: {
      x: 0,
      y: [0, -6, 0],
      rotate: 5,
      transition: { y: loop(2.4), rotate: once(0.4) },
    },
    squash: breathe,
    shadow: shadowBreathe,
    eyes: 'pill',
    brows: 'quizzical',
    mouth: 'none',
    look: 'down',
    props: [],
  },
  thinking: {
    root: {
      x: 0,
      y: [0, -8, 0],
      rotate: [-5, -3, -5],
      transition: { y: loop(2.2), rotate: loop(2.2) },
    },
    squash: breathe,
    shadow: shadowBreathe,
    eyes: 'pill',
    brows: 'quizzical',
    mouth: 'flat',
    look: 'up-right',
    props: ['think'],
  },
  writing: {
    root: {
      x: 0,
      y: [0, -5, 0],
      rotate: [-2, 1, -2],
      transition: { y: loop(0.9), rotate: loop(1.8) },
    },
    squash: breathe,
    shadow: shadowBreathe,
    eyes: 'pill',
    brows: 'determined',
    mouth: 'none',
    look: 'down-right',
    props: ['pad'],
  },
  excited: {
    root: {
      x: 0,
      y: [0, -95, 0],
      rotate: 0,
      transition: once(0.6, { times: [0, 0.45, 1] }),
    },
    squash: {
      scaleY: [1, 0.86, 1.12, 0.94, 1],
      scaleX: [1, 1.1, 0.93, 1.05, 1],
      transition: once(0.6, { times: [0, 0.15, 0.45, 0.8, 1] }),
    },
    shadow: { scaleX: [1, 1.08, 0.7, 1.05, 1], transition: once(0.6) },
    eyes: 'arc',
    brows: 'up',
    mouth: 'none',
    look: 'center',
    props: ['sparks'],
    oneShotMs: 700,
  },
  happy: {
    root: {
      x: 0,
      y: [0, -72, 0],
      rotate: 0,
      transition: { y: loop(0.72, { ease: 'easeOut' }) },
    },
    squash: {
      scaleY: [0.9, 1.08, 0.9],
      scaleX: [1.08, 0.95, 1.08],
      transition: loop(0.72, { ease: 'easeOut' }),
    },
    shadow: {
      scaleX: [1.06, 0.72, 1.06],
      transition: loop(0.72, { ease: 'easeOut' }),
    },
    eyes: 'arc',
    brows: 'up',
    mouth: 'none',
    look: 'center',
    props: ['sparks'],
  },
  celebrate: {
    root: {
      x: 0,
      y: [0, 34, -270, -270, 0, 0],
      rotate: [0, 0, 0, 360, 360, 360],
      transition: once(2, { times: [0, 0.14, 0.38, 0.62, 0.84, 1] }),
    },
    squash: {
      scaleY: [1, 0.8, 1.12, 1, 0.86, 1.04, 1],
      scaleX: [1, 1.16, 0.92, 1, 1.12, 0.98, 1],
      transition: once(2, { times: [0, 0.14, 0.3, 0.62, 0.86, 0.94, 1] }),
    },
    shadow: {
      scaleX: [1, 1.14, 0.5, 0.5, 1.14, 1],
      transition: once(2, { times: [0, 0.14, 0.38, 0.62, 0.86, 1] }),
    },
    eyes: 'arc',
    brows: 'up',
    mouth: 'smile',
    look: 'center',
    props: ['confetti', 'sparks'],
    oneShotMs: 2200,
  },
  correct: {
    root: {
      x: 0,
      y: [0, -34, 0, -14, 0],
      rotate: [0, -4, 0, 3, 0],
      transition: once(0.85, { times: [0, 0.3, 0.55, 0.75, 1] }),
    },
    squash: {
      scaleY: [1, 1.06, 0.92, 1.03, 1],
      scaleX: [1, 0.96, 1.06, 0.99, 1],
      transition: once(0.85),
    },
    shadow: { scaleX: [1, 0.86, 1.04, 0.94, 1], transition: once(0.85) },
    eyes: 'arc',
    brows: 'up',
    mouth: 'smile',
    look: 'center',
    props: [],
    oneShotMs: 900,
  },
  wrong: {
    root: {
      x: [0, -30, 30, -22, 22, -10, 0],
      y: [0, 0, 0, 0, 0, 0, 14],
      rotate: [0, -6, 6, -4, 4, 0, 0],
      transition: once(0.7),
    },
    squash: {
      scaleY: [1, 0.97, 0.95],
      scaleX: [1, 1.02, 1.03],
      transition: once(0.7),
    },
    shadow: { scaleX: [1, 1, 1.03], transition: once(0.7) },
    eyes: 'small',
    brows: 'sad',
    mouth: 'frown',
    look: 'down',
    props: ['sweat'],
    oneShotMs: 1100,
  },
  focus: {
    root: { x: 0, y: [0, -4, 0], rotate: 0, transition: { y: loop(2) } },
    squash: breathe,
    shadow: shadowBreathe,
    eyes: 'pill',
    brows: 'determined',
    mouth: 'none',
    look: 'down',
    props: [],
  },
  surprised: {
    root: {
      x: 0,
      y: [0, -60, 0],
      rotate: 0,
      transition: once(0.5, { times: [0, 0.4, 1] }),
    },
    squash: {
      scaleY: [1, 1.14, 0.96, 1],
      scaleX: [1, 0.92, 1.03, 1],
      transition: once(0.5),
    },
    shadow: { scaleX: [1, 0.75, 1.02, 1], transition: once(0.5) },
    eyes: 'wide',
    brows: 'up',
    mouth: 'o',
    look: 'center',
    props: ['bang'],
    oneShotMs: 900,
  },
  loading: {
    root: {
      x: [-22, 22, -22],
      y: [0, -44, 0, -44, 0],
      rotate: [-7, 7, -7],
      transition: { x: loop(1.1), y: loop(1.1), rotate: loop(1.1) },
    },
    squash: {
      scaleY: [0.94, 1.05, 0.94, 1.05, 0.94],
      scaleX: [1.04, 0.97, 1.04, 0.97, 1.04],
      transition: loop(1.1),
    },
    shadow: { scaleX: [1, 0.8, 1, 0.8, 1], transition: loop(1.1) },
    eyes: 'pill',
    brows: 'up',
    mouth: 'none',
    look: 'up-right',
    props: ['notes'],
  },
  anticipate: {
    root: {
      x: [-3, 3, -3],
      y: 18,
      rotate: 0,
      transition: { x: loop(0.09, { ease: 'linear' }), y: once(0.3) },
    },
    squash: { scaleY: 0.9, scaleX: 1.06, transition: once(0.3) },
    shadow: { scaleX: 1.06, transition: once(0.3) },
    eyes: 'pill',
    brows: 'determined',
    mouth: 'flat',
    look: 'down',
    props: [],
  },
  cheer: {
    root: {
      x: 0,
      y: [0, -52, 0],
      rotate: 0,
      transition: { y: loop(0.55, { ease: 'easeOut' }) },
    },
    squash: {
      scaleY: [0.92, 1.06, 0.92],
      scaleX: [1.06, 0.96, 1.06],
      transition: loop(0.55, { ease: 'easeOut' }),
    },
    shadow: {
      scaleX: [1.05, 0.8, 1.05],
      transition: loop(0.55, { ease: 'easeOut' }),
    },
    eyes: 'pill',
    brows: 'determined',
    mouth: 'smile',
    look: 'center',
    props: ['sparks'],
  },
  dash: {
    root: {
      x: [0, -60, 900],
      y: [0, 10, -20],
      rotate: [0, -10, 10],
      opacity: [1, 1, 0],
      transition: once(0.85, {
        times: [0, 0.4, 1],
        ease: ['easeOut', 'easeIn'],
      }),
    },
    squash: {
      scaleY: [1, 0.9, 1.04],
      scaleX: [1, 1.1, 1.2],
      transition: once(0.85),
    },
    shadow: { scaleX: [1, 1.1, 0], opacity: [1, 1, 0], transition: once(0.85) },
    eyes: 'pill',
    brows: 'determined',
    mouth: 'smile',
    look: 'right',
    props: ['speed'],
    oneShotMs: 900,
  },
  sleep: {
    root: {
      x: 0,
      y: 16,
      rotate: [-2, 2, -2],
      transition: { y: once(0.6), rotate: loop(4.2) },
    },
    squash: {
      scaleY: [0.95, 0.99, 0.95],
      scaleX: [1.03, 1, 1.03],
      transition: loop(4.2),
    },
    shadow: { scaleX: [1.03, 1, 1.03], transition: loop(4.2) },
    eyes: 'closed',
    brows: 'none',
    mouth: 'none',
    look: 'center',
    props: ['zzz'],
  },
  sad: {
    root: {
      x: 0,
      y: [20, 26, 20],
      rotate: -3,
      transition: { y: loop(3.6), rotate: once(0.6) },
    },
    squash: {
      scaleY: [0.95, 0.97, 0.95],
      scaleX: [1.03, 1.02, 1.03],
      transition: loop(3.6),
    },
    shadow: { scaleX: 1.04, transition: once(0.6) },
    eyes: 'small',
    brows: 'sad',
    mouth: 'frown',
    look: 'down-left',
    props: ['tear'],
  },
  streak: {
    root: {
      x: 0,
      y: [0, -60, 0],
      rotate: [0, -4, 0, 4, 0],
      transition: { y: loop(0.8, { ease: 'easeOut' }), rotate: loop(1.6) },
    },
    squash: {
      scaleY: [0.92, 1.08, 0.92],
      scaleX: [1.06, 0.95, 1.06],
      transition: loop(0.8, { ease: 'easeOut' }),
    },
    shadow: {
      scaleX: [1.05, 0.76, 1.05],
      transition: loop(0.8, { ease: 'easeOut' }),
    },
    eyes: 'arc',
    brows: 'determined',
    mouth: 'smile',
    look: 'center',
    props: ['bolts'],
  },
  love: {
    root: { x: 0, y: [0, -14, 0], rotate: 0, transition: { y: loop(0.9) } },
    squash: {
      scaleY: [1, 1.05, 1],
      scaleX: [1, 1.03, 1],
      transition: loop(0.9),
    },
    shadow: { scaleX: [1, 0.94, 1], transition: loop(0.9) },
    eyes: 'heart',
    brows: 'up',
    mouth: 'smile',
    look: 'center',
    props: ['hearts'],
  },
};

export const MIKI_ONE_SHOT_MS: Partial<Record<MikiState, number>> =
  Object.fromEntries(
    Object.entries(MIKI_POSES)
      .filter(([, pose]) => pose.oneShotMs !== undefined)
      .map(([state, pose]) => [state, pose.oneShotMs]),
  );

export const isMikiOneShot = (state: MikiState): boolean =>
  MIKI_POSES[state].oneShotMs !== undefined;

export const MIKI_STATES = Object.keys(MIKI_POSES) as MikiState[];
