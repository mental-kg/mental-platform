import { useEffect, useRef, type CSSProperties } from 'react';
import './miki.css';

/**
 * Miki — маскот Mental Academy.
 *
 * Циклические состояния играют, пока state не сменится.
 * Разовые (hello, excited, celebrate, correct, wrong, surprised) один раз
 * вызывают onDone через MIKI_ONE_SHOT_MS[state] миллисекунд.
 * Чтобы повторить то же разовое состояние, поменяйте replayKey.
 */
export type MikiState =
  | 'idle' // дыхание, моргание, иногда смотрит по сторонам
  | 'hello' // разово: спрыгивает, приземляется, машет телом
  | 'talking' // говорит (пока печатается текст в облачке)
  | 'listening' // ждёт ответа, смотрит на варианты
  | 'thinking' // думает: облачко с точками, бровь вверх
  | 'writing' // записывает ответ в блокнот
  | 'excited' // разово: подпрыгивает, когда выбрали вариант
  | 'happy' // цикл: радостно прыгает (экран итогов / плана)
  | 'celebrate' // разово: прыжок с оборотом и конфетти
  | 'correct' // разово: кивает с довольными глазами
  | 'wrong' // разово: мотает головой, потом остаётся грустной
  | 'focus' // цикл: сосредоточена (режим теста)
  | 'surprised' // разово: «Ой!» (например, осталось 2 минуты)
  | 'loading' // цикл: прыгает с ноги на ногу, ноты (загрузка)
  | 'anticipate' // цикл: замерла и дрожит от нетерпения (считается балл)
  | 'cheer' // цикл: бодро подпрыгивает с решительными бровями («давай!»)
  | 'dash'; // разово: разгон и рывок вправо, уходит в платформу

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

export const MIKI_ONE_SHOT_MS: Partial<Record<MikiState, number>> = {
  hello: 1600,
  excited: 700,
  celebrate: 2200,
  correct: 900,
  wrong: 1100,
  surprised: 900,
  dash: 900,
};

export const isMikiOneShot = (s: MikiState) => s in MIKI_ONE_SHOT_MS;

const DEFAULT_LOOK: Partial<Record<MikiState, MikiLook>> = {
  thinking: 'up-right',
  writing: 'down-right',
  focus: 'down',
  loading: 'up-right',
  anticipate: 'down',
  dash: 'right',
};

export interface MikiProps {
  state?: MikiState;
  /** Куда смотрит Miki. Если не задано, берётся направление по умолчанию для состояния. */
  look?: MikiLook;
  /** Ширина. Число означает px. По умолчанию 160. */
  size?: number | string;
  /** Показывать рот в некоторых состояниях. На логотипе рта нет, поэтому по умолчанию false. */
  mouth?: boolean;
  /** Поменяйте значение, чтобы проиграть разовое состояние ещё раз. */
  replayKey?: string | number;
  /** Вызывается после разового состояния. */
  onDone?: (state: MikiState) => void;
  className?: string;
  style?: CSSProperties;
  /** Подпись для скринридеров. */
  label?: string;
}

const BLUE = '#0593C6';
const BROW = '#03587A';
const EYE = '#FDFDFF';
const CORAL = '#F34E3D';
const CREAM = '#F5E8CC';
const PURPLE = '#55263D';
const SKY = '#7FD3F2';
const SUN = '#FFC93C';

const CONFETTI_COLORS = [BLUE, CORAL, SUN, PURPLE, SKY];
const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const angle = (-170 + (i * 160) / 17) * (Math.PI / 180); // веер вверх
  const dist = 360 + ((i * 97) % 220);
  return {
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist * 0.9) - 80,
    rot: (i % 2 ? 1 : -1) * (360 + ((i * 53) % 360)),
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    w: i % 3 === 0 ? 40 : 30,
    h: i % 3 === 0 ? 40 : 66,
    round: i % 3 === 0,
    delay: (i % 4) * 0.03,
  };
});

const STAR =
  'M0,-40 C6,-9 9,-6 40,0 C9,6 6,9 0,40 C-6,9 -9,6 -40,0 C-9,-6 -6,-9 0,-40 Z';
const SPARKS = [
  { x: 210, y: 270, s: 1, c: SUN },
  { x: 1070, y: 250, s: 0.8, c: CORAL },
  { x: 1130, y: 650, s: 0.65, c: SKY },
  { x: 140, y: 690, s: 0.7, c: CORAL },
];

export function Miki({
  state = 'idle',
  look,
  size = 160,
  mouth = false,
  replayKey,
  onDone,
  className,
  style,
  label = 'Miki',
}: MikiProps) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const ms = MIKI_ONE_SHOT_MS[state];
    if (!ms) return;
    const t = window.setTimeout(() => {
      doneRef.current?.(state);
    }, ms);
    return () => {
      window.clearTimeout(t);
    };
  }, [state, replayKey]);

  const effectiveLook = look ?? DEFAULT_LOOK[state] ?? 'center';

  return (
    <svg
      key={replayKey}
      className={['miki', className].filter(Boolean).join(' ')}
      data-state={state}
      data-look={effectiveLook}
      viewBox="-60 -120 1374 1374"
      width={size}
      style={{ height: 'auto', ...style }}
      role="img"
      aria-label={label}
    >
      {/* тень */}
      <ellipse
        className="m-shadow"
        cx="627"
        cy="1052"
        rx="330"
        ry="34"
        fill="rgba(0,0,0,.08)"
      />

      {/* реквизит, который не двигается вместе с телом */}
      <g transform="translate(-250 -60) scale(1.25)">
        <g className="m-prop m-think">
          <circle
            cx="930"
            cy="262"
            r="12"
            fill="#fff"
            stroke="#E5E5E5"
            strokeWidth="7"
          />
          <circle
            cx="965"
            cy="218"
            r="19"
            fill="#fff"
            stroke="#E5E5E5"
            strokeWidth="7"
          />
          <rect
            x="975"
            y="70"
            width="240"
            height="118"
            rx="59"
            fill="#fff"
            stroke="#E5E5E5"
            strokeWidth="8"
          />
          <g>
            <circle className="m-dot" cx="1040" cy="129" r="19" fill={BLUE} />
            <circle className="m-dot" cx="1095" cy="129" r="19" fill={BLUE} />
            <circle className="m-dot" cx="1150" cy="129" r="19" fill={BLUE} />
          </g>
        </g>
      </g>

      <g>
        {SPARKS.map((p, i) => (
          <g
            key={i}
            transform={`translate(${String(p.x)} ${String(p.y)}) scale(${String(p.s)})`}
          >
            <path
              className={`m-prop m-spark m-s${String(i + 1)}`}
              d={STAR}
              fill={p.c}
            />
          </g>
        ))}
      </g>

      <g transform="translate(925 290) scale(1.5)">
        <g className="m-prop m-note m-note1">
          <ellipse
            cx="0"
            cy="0"
            rx="26"
            ry="19"
            transform="rotate(-20)"
            fill={SKY}
          />
          <rect x="15" y="-110" width="11" height="108" rx="5" fill={SKY} />
          <path d="M20 -110 q46 18 34 66 q-6 -28 -34 -34 z" fill={SKY} />
        </g>
      </g>
      <g transform="translate(1040 430) scale(1.15)">
        <g className="m-prop m-note m-note2">
          <ellipse
            cx="0"
            cy="0"
            rx="26"
            ry="19"
            transform="rotate(-20)"
            fill={SKY}
          />
          <ellipse
            cx="78"
            cy="-16"
            rx="26"
            ry="19"
            transform="rotate(-20 78 -16)"
            fill={SKY}
          />
          <rect x="15" y="-112" width="11" height="110" rx="5" fill={SKY} />
          <rect x="93" y="-128" width="11" height="110" rx="5" fill={SKY} />
          <path d="M15 -112 L104 -128 L104 -104 L15 -88 Z" fill={SKY} />
        </g>
      </g>

      <g>
        {CONFETTI.map((c, i) => (
          <rect
            key={i}
            className="m-confetti"
            x={627 - c.w / 2}
            y={560}
            width={c.w}
            height={c.h}
            rx={c.round ? c.w / 2 : 5}
            fill={c.color}
            style={{
              ['--dx' as string]: `${String(c.dx)}px`,
              ['--dy' as string]: `${String(c.dy)}px`,
              ['--rot' as string]: `${String(c.rot)}deg`,
              animationDelay: `${String(0.7 + c.delay)}s`,
            }}
          />
        ))}
      </g>

      {/* тело */}
      <g className="m-root">
        <g className="m-prop m-speed">
          <rect x="-60" y="500" width="220" height="30" rx="15" fill={SKY} />
          <rect x="-140" y="610" width="280" height="30" rx="15" fill={SKY} />
          <rect x="-40" y="720" width="190" height="30" rx="15" fill={SKY} />
        </g>
        <g className="m-tilt">
          <g className="m-squash">
            <path
              fill={BLUE}
              d="M 478.69 255 H 775.31 A 140 140 0 0 1 895.62 323.41 L 1034.88 557.46 A 136 136 0 0 1 1034.88 696.54 L 895.62 930.59 A 140 140 0 0 1 775.31 999 H 478.69 A 140 140 0 0 1 358.38 930.59 L 219.12 696.54 A 136 136 0 0 1 219.12 557.46 L 358.38 323.41 A 140 140 0 0 1 478.69 255 Z"
            />

            <rect
              className="m-brow m-brow-l"
              x="453"
              y="440"
              width="110"
              height="34"
              rx="17"
              fill={BROW}
            />
            <rect
              className="m-brow m-brow-r"
              x="691"
              y="440"
              width="110"
              height="34"
              rx="17"
              fill={BROW}
            />

            <g className="m-look">
              <g className="m-eye m-eye-l">
                <g className="m-blink">
                  <g className="m-eyeshape">
                    <rect
                      className="m-pill"
                      x="463"
                      y="518"
                      width="90"
                      height="218"
                      rx="45"
                      fill={EYE}
                    />
                    <path
                      className="m-arc"
                      d="M 456 668 Q 508 548 560 668"
                      fill="none"
                      stroke={EYE}
                      strokeWidth="58"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
              </g>
              <g className="m-eye m-eye-r">
                <g className="m-blink">
                  <g className="m-eyeshape">
                    <rect
                      className="m-pill"
                      x="701"
                      y="518"
                      width="90"
                      height="218"
                      rx="45"
                      fill={EYE}
                    />
                    <path
                      className="m-arc"
                      d="M 694 668 Q 746 548 798 668"
                      fill="none"
                      stroke={EYE}
                      strokeWidth="58"
                      strokeLinecap="round"
                    />
                  </g>
                </g>
              </g>
            </g>

            {mouth && (
              <g className="m-mouth">
                <ellipse
                  className="m-mouth-o"
                  cx="627"
                  cy="808"
                  rx="44"
                  ry="34"
                  fill={BROW}
                />
                <path
                  className="m-mouth-smile"
                  d="M 567 782 Q 627 868 687 782 Q 627 810 567 782 Z"
                  fill={BROW}
                />
              </g>
            )}
          </g>
        </g>

        {/* реквизит, который двигается вместе с Miki */}
        <g transform="translate(255 350) scale(1.8)">
          <path
            className="m-prop m-sweat"
            d="M0,-40 C14,-18 24,-2 24,12 A24,24 0 1 1 -24,12 C-24,-2 -14,-18 0,-40 Z"
            fill="#A8E2F7"
          />
        </g>

        <g transform="translate(965 250) rotate(12)">
          <g className="m-prop m-bang">
            <rect
              x="-17"
              y="-140"
              width="34"
              height="100"
              rx="17"
              fill={CORAL}
            />
            <circle cx="0" cy="-8" r="19" fill={CORAL} />
          </g>
        </g>

        <g transform="translate(975 905) rotate(-8) scale(1.38) translate(-1030 -860)">
          <g className="m-prop m-pad">
            <rect
              x="930"
              y="735"
              width="200"
              height="250"
              rx="24"
              fill={CREAM}
              stroke="#E6D3AA"
              strokeWidth="6"
            />
            <rect x="985" y="712" width="90" height="42" rx="14" fill={CORAL} />
            <line
              className="m-line m-line1"
              x1="965"
              y1="810"
              x2="1095"
              y2="810"
              stroke={PURPLE}
              strokeOpacity=".4"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <line
              className="m-line m-line2"
              x1="965"
              y1="860"
              x2="1095"
              y2="860"
              stroke={PURPLE}
              strokeOpacity=".4"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <line
              className="m-line m-line3"
              x1="965"
              y1="910"
              x2="1060"
              y2="910"
              stroke={PURPLE}
              strokeOpacity=".4"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <g transform="translate(1065 905) rotate(30)">
              <g className="m-pencil">
                <rect
                  x="-17"
                  y="-235"
                  width="34"
                  height="34"
                  rx="11"
                  fill="#F7B0A8"
                />
                <rect x="-17" y="-205" width="34" height="22" fill={PURPLE} />
                <rect
                  x="-17"
                  y="-186"
                  width="34"
                  height="146"
                  rx="4"
                  fill={CORAL}
                />
                <polygon
                  points="-17,-41 17,-41 0,0"
                  fill={CREAM}
                  stroke="#E6D3AA"
                  strokeWidth="3"
                />
                <polygon points="-6,-14 6,-14 0,0" fill={PURPLE} />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

export default Miki;
