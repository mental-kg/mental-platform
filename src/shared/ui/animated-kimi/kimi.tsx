import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import './kimi.css';

/** Все состояния маскота. */
export type KimiState =
  | 'idle'
  | 'hello'
  | 'thinking'
  | 'talking'
  | 'correct'
  | 'wrong'
  | 'celebrate'
  | 'sleep';

/** Разовые реакции: сколько мс играют, прежде чем вернуться в `returnTo`. */
export const KIMI_ONE_SHOT: Partial<Record<KimiState, number>> = {
  hello: 2250,
  correct: 1600,
  wrong: 1400,
  celebrate: 2400,
};

export const isOneShot = (s: KimiState): boolean => s in KIMI_ONE_SHOT;

export type KimiHandle = {
  /** Проиграть состояние заново (даже если оно уже активно). */
  play: (state: KimiState, returnTo?: KimiState) => void;
};

export type KimiProps = {
  /** Текущее состояние. Разовые реакции сами вернутся в `returnTo`. */
  state?: KimiState;
  /** Куда возвращаться после разовой реакции. По умолчанию — idle. */
  returnTo?: KimiState;
  /** Ширина/высота (px или любая CSS-величина). По умолчанию 120. */
  size?: number | string;
  /** Глаза следят за курсором в состоянии idle. */
  trackPointer?: boolean;
  /** Вызывается, когда разовая реакция доиграла. */
  onDone?: (state: KimiState) => void;
  className?: string;
  style?: CSSProperties;
  /** Подпись для скринридеров. */
  label?: string;
};

const BODY_D =
  'M 478.69 255 H 775.31 A 140 140 0 0 1 895.62 323.41 L 1034.88 557.46 A 136 136 0 0 1 1034.88 696.54 L 895.62 930.59 A 140 140 0 0 1 775.31 999 H 478.69 A 140 140 0 0 1 358.38 930.59 L 219.12 696.54 A 136 136 0 0 1 219.12 557.46 L 358.38 323.41 A 140 140 0 0 1 478.69 255 Z';
const STAR = 'M0 -62 Q6 -6 62 0 Q6 6 0 62 Q-6 6 -62 0 Q-6 -6 0 -62Z';
const CONFETTI_COLORS = [
  '#F34E3D',
  '#55263D',
  '#0593C6',
  '#FFC93C',
  '#8FD6F2',
  '#F34E3D',
];

type ConfettiPiece = { circle: boolean; color: string; style: CSSProperties };

function makeConfetti(): ConfettiPiece[] {
  return Array.from({ length: 18 }, (_, i) => {
    const a = ((-90 + (i - 8.5) * 17) * Math.PI) / 180;
    const sp = 230 + ((i * 53) % 170);
    const x1 = Math.round(Math.cos(a) * sp);
    const y1 = Math.round(Math.sin(a) * sp);
    const x2 = Math.round(x1 * 1.45);
    const y2 = Math.round(y1 * 0.6 + 420);
    const r = ((i * 97) % 540) - 270;
    return {
      circle: i % 3 === 0,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? '#0593C6',
      style: {
        '--x1': `${String(x1)}px`,
        '--y1': `${String(y1)}px`,
        '--x2': `${String(x2)}px`,
        '--y2': `${String(y2)}px`,
        '--r': `${String(r)}deg`,
      } as CSSProperties,
    };
  });
}

export const Kimi = forwardRef<KimiHandle, KimiProps>(function Kimi(
  {
    state = 'idle',
    returnTo = 'idle',
    size = 120,
    trackPointer = false,
    onDone,
    className,
    style,
    label = 'Kimi — ИИ-тьютор',
  },
  ref,
) {
  const [current, setCurrent] = useState<KimiState>(state);
  // меняем key у <svg>, чтобы перезапустить CSS-анимации с нуля
  const [runId, setRunId] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const start = useCallback((next: KimiState, back: KimiState) => {
    window.clearTimeout(timer.current);
    setCurrent(next);
    setRunId((n) => n + 1);
    const ms = KIMI_ONE_SHOT[next];
    if (ms !== undefined) {
      timer.current = window.setTimeout(() => {
        setCurrent(back);
        setRunId((n) => n + 1);
        onDoneRef.current?.(next);
      }, ms);
    }
  }, []);

  useEffect(() => {
    start(state, returnTo);
  }, [state, returnTo, start]);

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      play: (s, back = returnTo) => {
        start(s, back);
      },
    }),
    [start, returnTo],
  );

  // слежение глаз за курсором (только визуально влияет в idle)
  useEffect(() => {
    if (!trackPointer) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const svg = svgRef.current;
        if (!svg) return;
        const r = svg.getBoundingClientRect();
        const clamp = (v: number) => Math.max(-1, Math.min(1, v));
        const dx = clamp(
          (e.clientX - (r.left + r.width / 2)) / (r.width * 1.5),
        );
        const dy = clamp(
          (e.clientY - (r.top + r.height / 2)) / (r.height * 1.5),
        );
        svg.style.setProperty('--lx', `${(dx * 62).toFixed(1)}px`);
        svg.style.setProperty('--ly', `${(dy * 48).toFixed(1)}px`);
        svg.classList.add('k-track');
      });
    };
    const onLeave = () => {
      svgRef.current?.classList.remove('k-track');
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [trackPointer, runId]);

  const confetti = useMemo(makeConfetti, []);
  const dim = typeof size === 'number' ? `${String(size)}px` : size;

  return (
    <svg
      key={runId}
      ref={svgRef}
      className={['kimi', className].filter(Boolean).join(' ')}
      data-state={current}
      viewBox="0 0 1254 1254"
      role="img"
      aria-label={label}
      style={{ width: dim, height: dim, ...style }}
    >
      <ellipse className="k-shadow" cx="627" cy="1110" rx="300" ry="38" />
      <g className="k-root">
        <g className="k-squash">
          <g className="k-tilt">
            <path className="k-body" d={BODY_D} />
            <g className="k-face">
              <g className="k-eyes k-open">
                <rect
                  className="k-eye k-eye-l"
                  x="463"
                  y="518"
                  width="90"
                  height="218"
                  rx="45"
                />
                <rect
                  className="k-eye k-eye-r"
                  x="701"
                  y="518"
                  width="90"
                  height="218"
                  rx="45"
                />
              </g>
              <g className="k-eyes k-happy">
                <path d="M448 668 Q508 548 568 668" />
                <path d="M686 668 Q746 548 806 668" />
              </g>
              <g className="k-eyes k-oops">
                <path d="M472 574 L546 627 L472 680" />
                <path d="M782 574 L708 627 L782 680" />
              </g>
              <g className="k-eyes k-sleepy">
                <path d="M458 625 Q508 682 558 625" />
                <path d="M696 625 Q746 682 796 625" />
              </g>
            </g>
          </g>
        </g>
      </g>
      <g className="k-fx" aria-hidden="true">
        <path
          className="k-sweat"
          d="M965 300 C992 348 1004 372 1004 394 A39 39 0 0 1 926 394 C926 372 938 348 965 300Z"
        />
        <g className="k-zz">
          {[0, 1, 2].map((i) => (
            <text key={i} className="k-z" x="930" y="330">
              z
            </text>
          ))}
        </g>
        <g className="k-sparks">
          <path className="k-spark" transform="translate(170 330)" d={STAR} />
          <path className="k-spark" transform="translate(1090 300)" d={STAR} />
          <path
            className="k-spark"
            transform="translate(1110 820) scale(.7)"
            d={STAR}
          />
          <path
            className="k-spark"
            transform="translate(140 800) scale(.7)"
            d={STAR}
          />
        </g>
        <g className="k-confetti">
          {confetti.map((c, i) =>
            c.circle ? (
              <circle
                key={i}
                cx="627"
                cy="380"
                r="24"
                fill={c.color}
                style={c.style}
              />
            ) : (
              <rect
                key={i}
                x="599"
                y="366"
                width="56"
                height="28"
                rx="8"
                fill={c.color}
                style={c.style}
              />
            ),
          )}
        </g>
      </g>
    </svg>
  );
});
