import { useCallback, useEffect, useRef, useState } from 'react';
import type { KimiHandle, KimiState } from './kimi';

/**
 * Удобное управление маскотом.
 *
 *   const kimi = useKimi();
 *   <Kimi ref={kimi.ref} state={kimi.state} />
 *   kimi.set("thinking");      // зацикленные: idle · thinking · talking · sleep
 *   kimi.play("correct");      // разовые: hello · correct · wrong · celebrate
 */
export function useKimi(initial: KimiState = 'idle') {
  const ref = useRef<KimiHandle>(null);
  const [state, setState] = useState<KimiState>(initial);

  const set = useCallback((s: KimiState) => {
    setState(s);
  }, []);
  const play = useCallback((s: KimiState, returnTo?: KimiState) => {
    ref.current?.play(s, returnTo);
  }, []);

  return { ref, state, set, play };
}

/**
 * Возвращает true, если пользователь ничего не делал `ms` миллисекунд
 * (мышь, клавиатура, касания, скролл). Для состояния "sleep".
 */
export function useIdle(ms = 60_000): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    let t = window.setTimeout(() => {
      setIdle(true);
    }, ms);
    const reset = () => {
      setIdle(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        setIdle(true);
      }, ms);
    };
    const events: (keyof WindowEventMap)[] = [
      'pointermove',
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((e) => {
      window.addEventListener(e, reset, { passive: true });
    });
    return () => {
      window.clearTimeout(t);
      events.forEach((e) => {
        window.removeEventListener(e, reset);
      });
    };
  }, [ms]);

  return idle;
}
