import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Miki, type MikiState } from './miki';
import './miki-companion.css';

export type MikiReaction = { id: string | number; state: MikiState };

function useIdle(enabled: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    const reset = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setIdle(true);
      }, 60_000);
    };
    timer = window.setTimeout(() => {
      setIdle(true);
    }, 60_000);
    const events = [
      'pointermove',
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ] as const;
    for (const event of events)
      window.addEventListener(event, reset, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, reset);
    };
  }, [enabled]);
  return enabled && idle;
}

export function MikiCompanion({
  state = 'idle',
  reaction,
  size = 72,
  active = true,
  persistent = false,
  decorative = false,
  trackPointer = false,
  className = '',
  claimReaction,
}: {
  state?: MikiState;
  reaction?: MikiReaction | undefined;
  size?: number | string;
  active?: boolean;
  persistent?: boolean;
  decorative?: boolean;
  trackPointer?: boolean;
  className?: string;
  claimReaction?: (() => boolean) | undefined;
}) {
  const element = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState<MikiReaction>();
  const seen = useRef<string | number | undefined>(undefined);
  const inactive = useIdle(persistent);
  const enabled = active && visible;
  const loop = inactive && state === 'idle' ? 'sleep' : state;
  const claim = useEffectEvent(() => claimReaction?.() ?? true);
  const reactionId = reaction?.id;
  const reactionState = reaction?.state;

  useEffect(() => {
    if (!element.current) return;
    let intersecting = false;
    const update = () => {
      const next = intersecting && !document.hidden;
      setVisible(next);
      if (!next) setPlaying(undefined);
    };
    const observer = new IntersectionObserver(([entry]) => {
      intersecting = entry?.isIntersecting ?? false;
      update();
    });
    observer.observe(element.current);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!enabled) {
        setPlaying(undefined);
        return;
      }
      if (
        reactionId === undefined ||
        !reactionState ||
        seen.current === reactionId
      )
        return;
      seen.current = reactionId;
      if (claim()) setPlaying({ id: reactionId, state: reactionState });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [enabled, reactionId, reactionState]);

  return (
    <span
      ref={element}
      className={`miki-companion ${className}`}
      data-visible={enabled}
    >
      <Miki
        frame="platform"
        state={enabled ? (playing?.state ?? loop) : 'idle'}
        replayKey={playing?.id}
        onDone={() => {
          setPlaying(undefined);
        }}
        size={size}
        trackPointer={trackPointer}
        paused={!enabled}
        label={decorative ? '' : 'Мики'}
      />
    </span>
  );
}

export function MikiSpeech({
  messageKey,
  size = 40,
  decorative = false,
}: {
  messageKey: string;
  size?: number;
  decorative?: boolean;
}) {
  const [spoken, setSpoken] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSpoken(messageKey);
    }, 1500);
    return () => {
      window.clearTimeout(timer);
    };
  }, [messageKey]);
  return (
    <MikiCompanion
      size={size}
      decorative={decorative}
      state={spoken === messageKey ? 'idle' : 'talking'}
      persistent
    />
  );
}
