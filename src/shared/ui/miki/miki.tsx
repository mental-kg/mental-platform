import {
  AnimatePresence,
  motion,
  useAnimationControls,
  type TargetAndTransition,
} from 'motion/react';
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import { gameColors as c } from './tokens';
import { useMikiReducedMotion } from './reduced-motion';
import { SantaHat, isNewYearSeason } from './new-year-hat';
import {
  MIKI_POSES,
  type MikiBrows,
  type MikiEyes,
  type MikiLook,
  type MikiProp,
  type MikiState,
} from './miki-poses';

export type { MikiLook, MikiState } from './miki-poses';
export { MIKI_ONE_SHOT_MS, MIKI_STATES, isMikiOneShot } from './miki-poses';

export type MikiProps = {
  /** Текущее состояние. Разовые реакции вызывают onDone и остаются на последнем кадре. */
  state?: MikiState | undefined;
  /** Куда смотрит Miki. По умолчанию — направление состояния. */
  look?: MikiLook | undefined;
  /** Ширина: число — px, строка — любая CSS-величина. По умолчанию 160. */
  size?: number | string | undefined;
  /** Кадр для прежних компактных позиций на платформе. */
  frame?: 'platform' | undefined;
  /** Показывать рот. На логотипе рта нет; true по умолчанию только в игровых экранах. */
  mouth?: boolean | undefined;
  /** Глаза следят за курсором в idle. */
  trackPointer?: boolean | undefined;
  /** Поменяйте значение, чтобы проиграть разовое состояние ещё раз. */
  replayKey?: string | number | undefined;
  /** Вызывается, когда разовая реакция доиграла. */
  onDone?: ((state: MikiState) => void) | undefined;
  /** Остановить циклы (вне экрана, скрытая вкладка, под диалогом). */
  paused?: boolean | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  /** Доступное имя. Передайте пустую строку, если Miki декоративный. */
  label?: string | undefined;
};

const BODY_D =
  'M 478.69 255 H 775.31 A 140 140 0 0 1 895.62 323.41 L 1034.88 557.46 A 136 136 0 0 1 1034.88 696.54 L 895.62 930.59 A 140 140 0 0 1 775.31 999 H 478.69 A 140 140 0 0 1 358.38 930.59 L 219.12 696.54 A 136 136 0 0 1 219.12 557.46 L 358.38 323.41 A 140 140 0 0 1 478.69 255 Z';
const STAR =
  'M0,-40 C6,-9 9,-6 40,0 C9,6 6,9 0,40 C-6,9 -9,6 -40,0 C-9,-6 -6,-9 0,-40 Z';
const HEART = 'M0,46 C-86,-8 -70,-92 0,-50 C70,-92 86,-8 0,46 Z';
const DROP =
  'M0,-40 C14,-18 24,-2 24,12 A24,24 0 1 1 -24,12 C-24,-2 -14,-18 0,-40 Z';
const BOLT =
  'M638 224C649 210 663 203 678 203C705 203 726 224 726 251C726 256 725 261 724 266L672 488C669 500 673 514 685 514H899C928 514 947 530 951 552C954 568 948 583 938 595L584 1029C572 1043 559 1049 545 1049C520 1049 503 1030 503 1007C503 1003 504 999 505 995L571 750C575 734 569 722 557 722H345C319 722 299 702 299 676C299 658 307 643 319 628L638 224Z';
const Z_PATH = 'M -30 -30 H 30 L -30 30 H 30';

const EYE_L = { x: 508, y: 627 };
const EYE_R = { x: 746, y: 627 };

const LOOK: Record<MikiLook, { x: number; y: number }> = {
  center: { x: 0, y: 0 },
  left: { x: -34, y: 0 },
  right: { x: 34, y: 0 },
  up: { x: 0, y: -32 },
  down: { x: 0, y: 30 },
  'up-left': { x: -28, y: -26 },
  'up-right': { x: 28, y: -26 },
  'down-left': { x: -28, y: 26 },
  'down-right': { x: 28, y: 26 },
};

const BROWS: Record<
  MikiBrows,
  { l: TargetAndTransition; r: TargetAndTransition }
> = {
  none: {
    l: { opacity: 0, y: 20, rotate: 0 },
    r: { opacity: 0, y: 20, rotate: 0 },
  },
  neutral: {
    l: { opacity: 1, y: 0, rotate: 0 },
    r: { opacity: 1, y: 0, rotate: 0 },
  },
  up: {
    l: { opacity: 1, y: -34, rotate: -4 },
    r: { opacity: 1, y: -34, rotate: 4 },
  },
  sad: {
    l: { opacity: 1, y: -8, rotate: -16 },
    r: { opacity: 1, y: -8, rotate: 16 },
  },
  determined: {
    l: { opacity: 1, y: 22, rotate: 14 },
    r: { opacity: 1, y: 22, rotate: -14 },
  },
  quizzical: {
    l: { opacity: 1, y: 4, rotate: 0 },
    r: { opacity: 1, y: -42, rotate: 10 },
  },
};

const CONFETTI_COLORS = [c.sky, c.pink, c.bolt, c.skyLight, c.pinkEdge];
const CONFETTI = Array.from({ length: 22 }, (_, i) => {
  const angle = ((-168 + (i * 156) / 21) * Math.PI) / 180;
  const dist = 380 + ((i * 97) % 240);
  return {
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist * 0.9) - 80,
    rot: (i % 2 ? 1 : -1) * (360 + ((i * 53) % 360)),
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    w: i % 3 === 0 ? 40 : 28,
    h: i % 3 === 0 ? 40 : 64,
    round: i % 3 === 0,
    delay: 0.62 + (i % 5) * 0.025,
  };
});

const SPARKS = [
  { x: 150, y: 250, s: 1.3, color: c.bolt },
  { x: 1110, y: 230, s: 1.05, color: c.pink },
  { x: 1170, y: 660, s: 0.85, color: c.skyLight },
  { x: 90, y: 700, s: 0.9, color: c.pink },
];
const BOLTS = [
  { x: 150, y: 300, s: 0.17, r: -14 },
  { x: 1120, y: 270, s: 0.15, r: 16 },
  { x: 1150, y: 720, s: 0.12, r: 8 },
  { x: 100, y: 730, s: 0.12, r: -8 },
];
const FLOAT_HEARTS = [
  { x: 210, y: 520, s: 0.7, d: 0 },
  { x: 1050, y: 470, s: 0.9, d: 0.5 },
  { x: 1000, y: 800, s: 0.6, d: 1 },
  { x: 260, y: 820, s: 0.55, d: 1.4 },
];

function useBlink(enabled: boolean) {
  const controls = useAnimationControls();
  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          void controls.start({
            scaleY: [1, 0.08, 1],
            transition: { duration: 0.18 },
          });
          schedule();
        },
        2400 + Math.random() * 2800,
      );
    };
    schedule();
    return () => {
      window.clearTimeout(timer);
    };
  }, [controls, enabled]);
  return controls;
}

/** В idle Miki иногда смотрит по сторонам. */
function useWander(enabled: boolean): MikiLook | undefined {
  const [look, setLook] = useState<MikiLook>();
  useEffect(() => {
    if (!enabled) return;
    const options: MikiLook[] = [
      'left',
      'right',
      'up-left',
      'up-right',
      'down',
    ];
    let timer = 0;
    let away = false;
    const tick = () => {
      away = !away;
      setLook(
        away ? options[Math.floor(Math.random() * options.length)] : undefined,
      );
      timer = window.setTimeout(
        tick,
        away ? 900 + Math.random() * 700 : 3800 + Math.random() * 3200,
      );
    };
    timer = window.setTimeout(tick, 3000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [enabled]);
  return enabled ? look : undefined;
}

function usePointerLook(
  enabled: boolean,
  svg: RefObject<SVGSVGElement | null>,
) {
  const [offset, setOffset] = useState<{ x: number; y: number }>();
  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = svg.current?.getBoundingClientRect();
        if (!box) return;
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height / 2);
        const len = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, len / 320);
        setOffset({ x: (dx / len) * 34 * k, y: (dy / len) * 30 * k });
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, [enabled, svg]);
  return enabled ? offset : undefined;
}

/** Фиксирует первый кадр в режиме reduced motion и на паузе. */
function still(target: TargetAndTransition): TargetAndTransition {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(target)) {
    if (key === 'transition') continue;
    out[key] = Array.isArray(value) ? value[0] : value;
  }
  return { ...(out as TargetAndTransition), transition: { duration: 0.2 } };
}

export function Miki({
  state = 'idle',
  look,
  size = 160,
  frame,
  mouth = false,
  trackPointer = false,
  replayKey,
  onDone,
  paused = false,
  className,
  style,
  label = 'Мики',
}: MikiProps) {
  const reduced = useMikiReducedMotion();
  const calm = reduced || paused;
  const compact = frame === 'platform';
  const pose = MIKI_POSES[state];
  const svgRef = useRef<SVGSVGElement>(null);
  const finish = useEffectEvent((done: MikiState) => {
    onDone?.(done);
  });

  useEffect(() => {
    const ms = pose.oneShotMs;
    if (!ms || paused) return;
    const timer = window.setTimeout(
      () => {
        finish(state);
      },
      reduced ? 0 : ms,
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [pose.oneShotMs, state, replayKey, reduced, paused]);

  const openEyes =
    pose.eyes === 'pill' || pose.eyes === 'wide' || pose.eyes === 'small';
  const blink = useBlink(openEyes && !calm);
  const wander = useWander(state === 'idle' && !look && !trackPointer && !calm);
  const pointer = usePointerLook(
    state === 'idle' && trackPointer && !calm,
    svgRef,
  );
  const lookTarget = pointer ?? LOOK[look ?? wander ?? pose.look];

  const root = calm ? still(pose.root) : pose.root;
  const squash = calm ? still(pose.squash) : pose.squash;
  const shadow = pose.shadow
    ? calm
      ? still(pose.shadow)
      : pose.shadow
    : { scaleX: 1 };
  const has = (prop: MikiProp) =>
    pose.props.includes(prop) && !(calm && prop === 'confetti');
  const showMouth = mouth && pose.mouth !== 'none';

  return (
    <svg
      key={replayKey}
      ref={svgRef}
      className={['miki', className].filter(Boolean).join(' ')}
      data-state={state}
      data-paused={calm}
      viewBox={compact ? '0 0 1254 1254' : '-60 -120 1374 1374'}
      style={{
        width: size,
        height: 'auto',
        overflow: 'visible',
        display: 'block',
        ...style,
      }}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <motion.ellipse
        cx="627"
        cy={compact ? 1110 : 1052}
        rx={compact ? 300 : 330}
        ry={compact ? 38 : 34}
        fill={compact ? '#55263D' : '#000'}
        fillOpacity={compact ? 0.12 : 0.08}
        style={{ originX: 0.5, originY: 0.5 }}
        animate={shadow}
      />

      {/* Реквизит вокруг Miki: не двигается вместе с телом */}
      <AnimatePresence>
        {has('think') && <ThinkBubble key="think" calm={calm} />}
        {has('sparks') && <Sparks key="sparks" calm={calm} />}
        {has('notes') && <Notes key="notes" calm={calm} />}
        {has('zzz') && <Zzz key="zzz" calm={calm} />}
        {has('bolts') && <Bolts key="bolts" calm={calm} />}
        {has('hearts') && <FloatHearts key="hearts" calm={calm} />}
        {has('confetti') && (
          <Confetti key={`confetti-${String(replayKey ?? '')}`} />
        )}
      </AnimatePresence>

      <motion.g style={{ originX: 0.5, originY: 0.5 }} animate={root}>
        {/* Невидимая рамка: центр поворота всегда в центре тела */}
        <rect x="-223" y="-223" width="1700" height="1700" fill="none" />

        <AnimatePresence>
          {has('speed') && <SpeedLines key="speed" />}
        </AnimatePresence>

        <motion.g style={{ originX: 0.5, originY: 1 }} animate={squash}>
          <path fill={c.sky} d={BODY_D} />

          <Brow x={453} target={BROWS[pose.brows].l} />
          <Brow x={691} target={BROWS[pose.brows].r} />

          <motion.g
            initial={false}
            animate={lookTarget}
            transition={
              pointer
                ? { duration: 0.12 }
                : { type: 'spring', stiffness: 260, damping: 22 }
            }
          >
            <Eye center={EYE_L} side="l" shape={pose.eyes} blink={blink} />
            <Eye center={EYE_R} side="r" shape={pose.eyes} blink={blink} />
          </motion.g>

          <AnimatePresence>
            {showMouth && (
              <Mouth key={pose.mouth} kind={pose.mouth} calm={calm} />
            )}
          </AnimatePresence>
          {isNewYearSeason() && <SantaHat />}
        </motion.g>

        {/* Реквизит, который двигается вместе с Miki */}
        <AnimatePresence>
          {has('sweat') && <Sweat key="sweat" calm={calm} />}
          {has('tear') && <Tear key="tear" calm={calm} />}
          {has('bang') && <Bang key="bang" />}
          {has('pad') && <Pad key="pad" calm={calm} />}
        </AnimatePresence>
      </motion.g>
    </svg>
  );
}

function Brow({ x, target }: { x: number; target: TargetAndTransition }) {
  return (
    <motion.rect
      x={x}
      y="440"
      width="110"
      height="34"
      rx="17"
      fill={c.brow}
      style={{ originX: 0.5, originY: 0.5 }}
      initial={false}
      animate={target}
      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
    />
  );
}

function Eye({
  center,
  side,
  shape,
  blink,
}: {
  center: { x: number; y: number };
  side: 'l' | 'r';
  shape: MikiEyes;
  blink: ReturnType<typeof useAnimationControls>;
}) {
  const pill = shape === 'pill' || shape === 'wide' || shape === 'small';
  const pillScale =
    shape === 'wide'
      ? { scaleX: 1.16, scaleY: 0.86, y: 0 }
      : shape === 'small'
        ? { scaleX: 0.86, scaleY: 0.72, y: 26 }
        : { scaleX: 1, scaleY: 1, y: 0 };
  const spring = { type: 'spring', stiffness: 380, damping: 24 } as const;
  const arcD =
    side === 'l'
      ? 'M 456 668 Q 508 548 560 668'
      : 'M 694 668 Q 746 548 798 668';
  return (
    <motion.g style={{ originX: 0.5, originY: 0.5 }} animate={blink}>
      <rect
        x={center.x - 80}
        y={center.y - 130}
        width="160"
        height="260"
        fill="none"
      />
      <motion.rect
        x={center.x - 45}
        y={center.y - 109}
        width="90"
        height="218"
        rx="45"
        fill="#FDFDFF"
        style={{ originX: 0.5, originY: 0.5 }}
        initial={false}
        animate={
          pill
            ? { opacity: 1, ...pillScale }
            : { opacity: 0, scaleX: 1, scaleY: 0.2, y: 0 }
        }
        transition={spring}
      />
      <motion.path
        d={arcD}
        fill="none"
        stroke="#FDFDFF"
        strokeWidth="58"
        strokeLinecap="round"
        style={{ originX: 0.5, originY: 0.5 }}
        initial={false}
        animate={
          shape === 'arc'
            ? { opacity: 1, scale: 1 }
            : { opacity: 0, scale: 0.5 }
        }
        transition={spring}
      />
      <motion.path
        d={`M ${String(center.x - 46)} ${String(center.y + 20)} Q ${String(center.x)} ${String(center.y + 58)} ${String(center.x + 46)} ${String(center.y + 20)}`}
        fill="none"
        stroke={c.snow}
        strokeWidth="34"
        strokeLinecap="round"
        style={{ originX: 0.5, originY: 0.5 }}
        initial={false}
        animate={
          shape === 'closed'
            ? { opacity: 1, scaleX: 1 }
            : { opacity: 0, scaleX: 0.3 }
        }
        transition={spring}
      />
      <g transform={`translate(${String(center.x)} ${String(center.y)})`}>
        <motion.path
          d={HEART}
          fill={c.pink}
          stroke={c.snow}
          strokeWidth="14"
          style={{ originX: 0.5, originY: 0.5 }}
          initial={false}
          animate={
            shape === 'heart'
              ? { opacity: 1, scale: [1.1, 1.3, 1.1] }
              : { opacity: 0, scale: 0 }
          }
          transition={
            shape === 'heart'
              ? {
                  opacity: { duration: 0.2 },
                  scale: { duration: 0.9, repeat: Infinity, ease: 'easeInOut' },
                }
              : { duration: 0.2 }
          }
        />
      </g>
    </motion.g>
  );
}

function Mouth({ kind, calm }: { kind: string; calm: boolean }) {
  const pop = {
    initial: { opacity: 0, scale: 0.4 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.4 },
    transition: { duration: 0.18 },
    style: { originX: 0.5, originY: 0.5 },
  };
  if (kind === 'smile')
    return (
      <motion.path
        {...pop}
        d="M 567 782 Q 627 868 687 782 Q 627 810 567 782 Z"
        fill={c.brow}
      />
    );
  if (kind === 'o')
    return (
      <motion.ellipse
        {...pop}
        cx="627"
        cy="812"
        rx="40"
        ry="36"
        fill={c.brow}
      />
    );
  if (kind === 'flat')
    return (
      <motion.rect
        {...pop}
        x="597"
        y="800"
        width="60"
        height="18"
        rx="9"
        fill={c.brow}
      />
    );
  if (kind === 'frown')
    return (
      <motion.path
        {...pop}
        d="M 587 834 Q 627 798 667 834"
        fill="none"
        stroke={c.brow}
        strokeWidth="18"
        strokeLinecap="round"
      />
    );
  return (
    <motion.ellipse
      cx="627"
      cy="808"
      rx="42"
      initial={{ opacity: 0, ry: 6 }}
      animate={
        calm ? { opacity: 1, ry: 20 } : { opacity: 1, ry: [8, 32, 12, 28, 8] }
      }
      exit={{ opacity: 0 }}
      transition={
        calm
          ? { duration: 0.2 }
          : {
              ry: { duration: 0.55, repeat: Infinity },
              opacity: { duration: 0.15 },
            }
      }
      fill={c.brow}
    />
  );
}

function ThinkBubble({ calm }: { calm: boolean }) {
  return (
    <motion.g
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6 }}
      style={{ originX: 0, originY: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
    >
      <circle
        cx="905"
        cy="275"
        r="16"
        fill={c.snow}
        stroke={c.border}
        strokeWidth="8"
      />
      <circle
        cx="955"
        cy="205"
        r="25"
        fill={c.snow}
        stroke={c.border}
        strokeWidth="8"
      />
      <rect
        x="960"
        y="22"
        width="290"
        height="140"
        rx="70"
        fill={c.snow}
        stroke={c.border}
        strokeWidth="9"
      />
      {[1035, 1105, 1175].map((cx, i) => (
        <motion.circle
          key={cx}
          cx={cx}
          cy="92"
          r="22"
          fill={c.sky}
          animate={calm ? { y: 0 } : { y: [0, -20, 0] }}
          transition={{
            duration: 0.9,
            repeat: Infinity,
            delay: i * 0.15,
            ease: 'easeInOut',
          }}
        />
      ))}
    </motion.g>
  );
}

function Sparks({ calm }: { calm: boolean }) {
  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {SPARKS.map((spark, i) => (
        <g
          key={i}
          transform={`translate(${String(spark.x)} ${String(spark.y)}) scale(${String(spark.s)})`}
        >
          <motion.path
            d={STAR}
            fill={spark.color}
            style={{ originX: 0.5, originY: 0.5 }}
            animate={
              calm
                ? { scale: 1, rotate: 0 }
                : { scale: [0, 1.2, 0], rotate: [0, 90, 180] }
            }
            transition={{
              duration: 1.4,
              repeat: Infinity,
              delay: i * 0.3,
              ease: 'easeInOut',
            }}
          />
        </g>
      ))}
    </motion.g>
  );
}

function Notes({ calm }: { calm: boolean }) {
  return (
    <g>
      {[
        { x: 960, y: 300, s: 1.5, d: 0 },
        { x: 1090, y: 440, s: 1.15, d: 0.7 },
      ].map((n) => (
        <g
          key={n.x}
          transform={`translate(${String(n.x)} ${String(n.y)}) scale(${String(n.s)})`}
        >
          <motion.g
            initial={{ opacity: 0 }}
            animate={
              calm
                ? { opacity: 1 }
                : {
                    opacity: [0, 1, 0],
                    y: [20, -60, -110],
                    rotate: [-8, 8, -4],
                  }
            }
            exit={{ opacity: 0 }}
            transition={{
              duration: 1.6,
              repeat: Infinity,
              delay: n.d,
              ease: 'easeOut',
            }}
          >
            <ellipse
              cx="0"
              cy="0"
              rx="26"
              ry="19"
              transform="rotate(-20)"
              fill={c.skyLight}
            />
            <rect
              x="15"
              y="-110"
              width="11"
              height="108"
              rx="5"
              fill={c.skyLight}
            />
            <path
              d="M20 -110 q46 18 34 66 q-6 -28 -34 -34 z"
              fill={c.skyLight}
            />
          </motion.g>
        </g>
      ))}
    </g>
  );
}

function Zzz({ calm }: { calm: boolean }) {
  return (
    <g>
      {[
        { x: 960, y: 330, s: 1, d: 0 },
        { x: 1060, y: 220, s: 1.35, d: 0.8 },
        { x: 1170, y: 90, s: 1.7, d: 1.6 },
      ].map((z) => (
        <g
          key={z.x}
          transform={`translate(${String(z.x)} ${String(z.y)}) scale(${String(z.s)})`}
        >
          <motion.path
            d={Z_PATH}
            fill="none"
            stroke={c.skyDark}
            strokeWidth="13"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ opacity: 0 }}
            animate={
              calm
                ? { opacity: 0.8 }
                : { opacity: [0, 1, 0], y: [20, -10, -40], x: [0, 10, 20] }
            }
            exit={{ opacity: 0 }}
            transition={{
              duration: 2.4,
              repeat: Infinity,
              delay: z.d,
              ease: 'easeOut',
            }}
          />
        </g>
      ))}
    </g>
  );
}

function Bolts({ calm }: { calm: boolean }) {
  return (
    <g>
      {BOLTS.map((b, i) => (
        <g
          key={i}
          transform={`translate(${String(b.x)} ${String(b.y)}) rotate(${String(b.r)}) scale(${String(b.s)}) translate(-626 -627)`}
        >
          <motion.path
            d={BOLT}
            fill={c.bolt}
            stroke={c.boltEdge}
            strokeWidth="24"
            style={{ originX: 0.5, originY: 0.5 }}
            initial={{ scale: 0 }}
            animate={calm ? { scale: 1 } : { scale: [0, 1.15, 1, 0] }}
            exit={{ scale: 0 }}
            transition={{
              duration: 1.3,
              repeat: Infinity,
              delay: i * 0.22,
              times: [0, 0.25, 0.7, 1],
            }}
          />
        </g>
      ))}
    </g>
  );
}

function FloatHearts({ calm }: { calm: boolean }) {
  return (
    <g>
      {FLOAT_HEARTS.map((h, i) => (
        <g
          key={i}
          transform={`translate(${String(h.x)} ${String(h.y)}) scale(${String(h.s)})`}
        >
          <motion.path
            d={HEART}
            fill={c.pink}
            initial={{ opacity: 0 }}
            animate={
              calm
                ? { opacity: 1 }
                : {
                    opacity: [0, 1, 0],
                    y: [40, -120, -220],
                    scale: [0.6, 1, 0.8],
                  }
            }
            exit={{ opacity: 0 }}
            transition={{
              duration: 2,
              repeat: Infinity,
              delay: h.d,
              ease: 'easeOut',
            }}
          />
        </g>
      ))}
    </g>
  );
}

function Confetti() {
  return (
    <g>
      {CONFETTI.map((p, i) => (
        <motion.rect
          key={i}
          x={627 - p.w / 2}
          y={560}
          width={p.w}
          height={p.h}
          rx={p.round ? p.w / 2 : 6}
          fill={p.color}
          style={{ originX: 0.5, originY: 0.5 }}
          initial={{ opacity: 0, x: 0, y: 0, rotate: 0 }}
          animate={{
            opacity: [0, 1, 1, 0],
            x: [0, p.dx, p.dx * 1.35],
            y: [0, p.dy, p.dy * 0.55 + 440],
            rotate: [0, p.rot * 0.6, p.rot],
          }}
          exit={{ opacity: 0 }}
          transition={{
            duration: 1.5,
            delay: p.delay,
            ease: 'easeOut',
            times: [0, 0.35, 1],
          }}
        />
      ))}
    </g>
  );
}

function SpeedLines() {
  return (
    <motion.g
      initial={{ opacity: 0, x: 60, scaleX: 0.3 }}
      animate={{ opacity: [0, 1, 1], x: [60, 0, -40], scaleX: [0.3, 1, 1.2] }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6, delay: 0.3 }}
      style={{ originX: 1, originY: 0.5 }}
    >
      <rect x="-60" y="500" width="220" height="30" rx="15" fill={c.skyLight} />
      <rect
        x="-140"
        y="610"
        width="280"
        height="30"
        rx="15"
        fill={c.skyLight}
      />
      <rect x="-40" y="720" width="190" height="30" rx="15" fill={c.skyLight} />
    </motion.g>
  );
}

function Sweat({ calm }: { calm: boolean }) {
  return (
    <g transform="translate(300 360) scale(1.8)">
      <motion.path
        d={DROP}
        fill="#A8E2F7"
        initial={{ opacity: 0, y: -10 }}
        animate={
          calm
            ? { opacity: 1, y: 0 }
            : { opacity: [0, 1, 1, 0], y: [-10, 0, 20, 40] }
        }
        exit={{ opacity: 0 }}
        transition={{ duration: 1.4, repeat: Infinity, delay: 0.3 }}
      />
    </g>
  );
}

function Tear({ calm }: { calm: boolean }) {
  return (
    <g transform="translate(470 770) scale(1.1)">
      <motion.path
        d={DROP}
        fill="#A8E2F7"
        initial={{ opacity: 0 }}
        animate={
          calm
            ? { opacity: 1 }
            : { opacity: [0, 1, 1, 0], y: [0, 30, 120, 170] }
        }
        exit={{ opacity: 0 }}
        transition={{
          duration: 2.4,
          repeat: Infinity,
          delay: 0.6,
          ease: 'easeIn',
        }}
      />
    </g>
  );
}

function Bang() {
  return (
    <g transform={isNewYearSeason() ? 'translate(1140 170) rotate(12)' : 'translate(985 250) rotate(12)'}>
      <motion.g
        style={{ originX: 0.5, originY: 1 }}
        initial={{ scale: 0 }}
        animate={{ scale: [0, 1.25, 1] }}
        exit={{ scale: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
      >
        <rect x="-17" y="-140" width="34" height="100" rx="17" fill={c.pink} />
        <circle cx="0" cy="-8" r="19" fill={c.pink} />
      </motion.g>
    </g>
  );
}

function Pad({ calm }: { calm: boolean }) {
  return (
    <g transform="translate(975 905) rotate(-8) scale(1.38) translate(-1030 -860)">
      <motion.g
        initial={{ opacity: 0, x: 80, rotate: 12 }}
        animate={{ opacity: 1, x: 0, rotate: 0 }}
        exit={{ opacity: 0, x: 80 }}
        transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      >
        <rect
          x="930"
          y="735"
          width="200"
          height="250"
          rx="24"
          fill={c.snow}
          stroke={c.skyBorder}
          strokeWidth="6"
        />
        <rect x="985" y="712" width="90" height="42" rx="14" fill={c.pink} />
        {[
          { y: 810, x2: 1095 },
          { y: 860, x2: 1095 },
          { y: 910, x2: 1060 },
        ].map((line, i) => (
          <motion.line
            key={line.y}
            x1="965"
            y1={line.y}
            x2={line.x2}
            y2={line.y}
            stroke={c.brow}
            strokeOpacity=".35"
            strokeWidth="13"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={calm ? { pathLength: 1 } : { pathLength: [0, 1, 1] }}
            transition={{
              duration: 2.4,
              repeat: Infinity,
              delay: i * 0.6,
              times: [0, 0.3, 1],
            }}
          />
        ))}
        <g transform="translate(1065 905) rotate(30)">
          <motion.g
            animate={
              calm ? { rotate: 0 } : { rotate: [-6, 6, -6], y: [0, -6, 0] }
            }
            transition={{ duration: 0.32, repeat: Infinity }}
            style={{ originX: 0.5, originY: 1 }}
          >
            <rect
              x="-17"
              y="-235"
              width="34"
              height="34"
              rx="11"
              fill="#F7B6D9"
            />
            <rect x="-17" y="-205" width="34" height="22" fill={c.brow} />
            <rect
              x="-17"
              y="-186"
              width="34"
              height="146"
              rx="4"
              fill={c.pink}
            />
            <polygon points="-17,-41 17,-41 0,0" fill="#FDE7C8" />
            <polygon points="-6,-14 6,-14 0,0" fill={c.brow} />
          </motion.g>
        </g>
      </motion.g>
    </g>
  );
}
