import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Miki, isMikiOneShot, type MikiLook, type MikiState } from './miki';

/**
 * Miki + облачко, как в Duolingo.
 * Пока текст печатается, Miki в состоянии `talking`, потом переходит в `rest`.
 * Фрагмент текста в {{двойных скобках}} подсвечивается акцентным цветом,
 * например: "Это {{25 слов}} за неделю!"
 *
 * Если передать `state`, он заменяет автоматическое поведение (talking → rest).
 * Так можно включить разовую реакцию поверх облачка.
 */
export interface MikiSaysProps {
  text: string;
  /** "side": маленький Miki слева, облачко справа (экраны вопросов).
   *  "top": Miki по центру, облачко над ним (приветствие, переходы). */
  layout?: 'side' | 'top';
  /** Состояние после того, как текст напечатан. */
  rest?: MikiState;
  /** Принудительное состояние (например, excited после выбора варианта). */
  state?: MikiState;
  look?: MikiLook;
  size?: number;
  mouth?: boolean;
  /** true: облачко скрыто и текст не печатается (например, пока считается балл). */
  hold?: boolean;
  /** Мс на символ. */
  speed?: number;
  /** Сначала проиграть разовое состояние (например, "hello"), потом печатать. */
  intro?: MikiState;
  /** Поменяйте, чтобы повторить разовое состояние Miki (текст при этом не перепечатывается). */
  replayKey?: string | number;
  onTyped?: () => void;
  onMikiDone?: (s: MikiState) => void;
  className?: string;
  children?: ReactNode;
}

type Seg = { t: string; hl: boolean };

function parse(text: string): Seg[] {
  const out: Seg[] = [];
  const re = /\{\{(.+?)\}\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: text.slice(last, m.index), hl: false });
    out.push({ t: m[1] ?? '', hl: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last), hl: false });
  return out;
}

function renderSegs(segs: Seg[], count: number) {
  const nodes: ReactNode[] = [];
  let left = count;
  segs.forEach((s, i) => {
    if (left <= 0) return;
    const part = s.t.slice(0, left);
    left -= s.t.length;
    nodes.push(
      s.hl ? (
        <span key={i} className="miki-says__hl">
          {part}
        </span>
      ) : (
        <span key={i}>{part}</span>
      ),
    );
  });
  return nodes;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function MikiSays(props: MikiSaysProps) {
  return (
    <MikiSaysContent key={`${props.text}/${props.intro ?? ''}`} {...props} />
  );
}

function MikiSaysContent({
  text,
  layout = 'side',
  rest = 'idle',
  state,
  look,
  size,
  mouth,
  speed = 28,
  hold = false,
  intro,
  replayKey,
  onTyped,
  onMikiDone,
  className,
  children,
}: MikiSaysProps) {
  const segs = useMemo(() => parse(text), [text]);
  const total = useMemo(() => segs.reduce((n, s) => n + s.t.length, 0), [segs]);
  const [phase, setPhase] = useState<'intro' | 'typing' | 'done'>(() =>
    prefersReducedMotion() ? 'done' : intro ? 'intro' : 'typing',
  );
  const [count, setCount] = useState(() =>
    prefersReducedMotion() ? total : 0,
  );
  const typedRef = useRef(onTyped);
  useEffect(() => {
    typedRef.current = onTyped;
  }, [onTyped]);
  useEffect(() => {
    if (phase === 'done' && !hold) typedRef.current?.();
  }, [phase, hold]);

  useEffect(() => {
    if (phase !== 'typing' || hold) return;
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      setCount(n);
      if (n >= total) {
        window.clearInterval(id);
        setPhase('done');
      }
    }, speed);
    return () => {
      window.clearInterval(id);
    };
  }, [phase, total, speed, hold]);

  const mikiState: MikiState =
    state ??
    (hold
      ? rest
      : phase === 'intro' && intro
        ? intro
        : phase === 'typing'
          ? 'talking'
          : rest);

  const showBubble = phase !== 'intro' && !hold;
  const mikiSize = size ?? (layout === 'side' ? 120 : 200);

  return (
    <div
      className={['miki-says', `miki-says--${layout}`, className]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="miki-says__mascot">
        <Miki
          state={mikiState}
          {...(look ? { look } : {})}
          size={mikiSize}
          {...(mouth !== undefined ? { mouth } : {})}
          replayKey={
            isMikiOneShot(mikiState)
              ? `${String(replayKey ?? '')}-${mikiState}`
              : (replayKey ?? '')
          }
          onDone={(s) => {
            if (phase === 'intro' && s === intro) setPhase('typing');
            onMikiDone?.(s);
          }}
        />
      </div>
      {showBubble && (
        <div className="miki-says__bubble" aria-live="polite">
          <span className="miki-says__text">
            {/* невидимая копия держит размер облачка, чтобы оно не прыгало */}
            <span className="miki-says__ghost" aria-hidden="true">
              {renderSegs(segs, total)}
            </span>
            <span className="miki-says__typed" aria-hidden="true">
              {renderSegs(segs, count)}
            </span>
            <span className="miki-says__sr">
              {segs.map((x) => x.t).join('')}
            </span>
          </span>
          {children}
        </div>
      )}
    </div>
  );
}

export default MikiSays;
