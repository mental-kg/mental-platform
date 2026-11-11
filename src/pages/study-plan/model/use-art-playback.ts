import { useEffect, useRef } from 'react';

export function useArtPlayback(active = true) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !active) return;
    let visible = false;
    const update = () => {
      element.style.setProperty(
        '--plan-art-play-state',
        visible && !document.hidden ? 'running' : 'paused',
      );
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      update();
    });
    observer.observe(element);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, [active]);
  return ref;
}
