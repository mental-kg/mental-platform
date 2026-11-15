import { useEffect, useRef, useState } from 'react';
import { Kimi, type KimiState } from './kimi';
import { useIdle, useKimi } from './use-kimi';
import './kimi-companion.css';

export type KimiReaction = { id: string | number; state: KimiState };

/** Integration lifecycle only: the supplied SVG and animation engine stay intact. */
export function KimiCompanion({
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
  state?: KimiState;
  reaction?: KimiReaction | undefined;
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
  const { ref, play } = useKimi();
  const inactive = useIdle(60_000);
  const seen = useRef<string | number | null>(null);
  const enabled = active && visible;
  const loop = enabled
    ? persistent && inactive && state === 'idle'
      ? 'sleep'
      : state
    : 'idle';
  useEffect(() => {
    if (!element.current) return;
    let intersecting = false;
    const update = () => {
      setVisible(intersecting && !document.hidden);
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
    if (!enabled) play('idle');
  }, [enabled, play]);
  useEffect(() => {
    if (!enabled || !reaction || seen.current === reaction.id) return;
    seen.current = reaction.id;
    if (!claimReaction || claimReaction()) play(reaction.state, loop);
  }, [
    enabled,
    reaction?.id,
    reaction?.state,
    reaction,
    claimReaction,
    loop,
    play,
  ]);
  return (
    <span
      ref={element}
      className={`kimi-companion ${className}`}
      data-visible={enabled}
      aria-hidden={decorative || undefined}
    >
      <Kimi
        ref={ref}
        state={loop}
        size={size}
        trackPointer={trackPointer && enabled && loop === 'idle'}
      />
    </span>
  );
}

/** Prepared explanations speak briefly; this does not simulate an API stream. */
export function KimiSpeech({
  messageKey,
  size = 40,
  active = true,
  decorative = false,
}: {
  messageKey: string;
  size?: number;
  active?: boolean;
  decorative?: boolean;
}) {
  const [spoken, setSpoken] = useState<string | null>(null);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => {
      setSpoken(messageKey);
    }, 1500);
    return () => {
      window.clearTimeout(timer);
    };
  }, [messageKey, active]);
  return (
    <KimiCompanion
      size={size}
      decorative={decorative}
      state={active && spoken !== messageKey ? 'talking' : 'idle'}
      active={active}
      persistent
    />
  );
}
