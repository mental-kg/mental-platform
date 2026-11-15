import { useEffect, useRef } from 'react';

export function ResultCount({
  value,
  suffix = '',
}: {
  value: number;
  suffix?: string;
}) {
  const node = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      if (node.current) node.current.textContent = `${String(value)}${suffix}`;
    };
    if (media.matches) return;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 650);
      if (node.current)
        node.current.textContent = `${String(Math.round(value * (1 - (1 - progress) ** 3)))}${suffix}`;
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    media.addEventListener('change', finish);
    return () => {
      finish();
      media.removeEventListener('change', finish);
    };
  }, [value, suffix]);
  return (
    <span>
      <span className="sr-only">
        {value}
        {suffix}
      </span>
      <span ref={node} aria-hidden="true">
        {value}
        {suffix}
      </span>
    </span>
  );
}
