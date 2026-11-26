import { useEffect, useState, type RefObject } from 'react';
import type { LearnPath } from '@/entities/learning-path';

export function useBannerSection(
  path: LearnPath | undefined,
  banner: RefObject<HTMLElement | null>,
  road: RefObject<HTMLDivElement | null>,
) {
  const [sectionSlug, setSectionSlug] = useState<string>();
  useEffect(() => {
    const heading = banner.current;
    const route = road.current;
    if (!heading || !route || !path) return;
    const sections = Array.from(
      route.querySelectorAll<HTMLElement>('[data-path-section]'),
    );
    let frame = 0;
    function update() {
      frame = 0;
      if (!heading || !route) return;
      const bounds = heading.getBoundingClientRect();
      const pinnedTop = Number.parseFloat(window.getComputedStyle(heading).top);
      const edge = bounds.bottom + 4;
      const section =
        bounds.top <= pinnedTop + 1 && route.getBoundingClientRect().top <= edge
          ? (sections.find(
              (item) => item.getBoundingClientRect().bottom > edge,
            ) ?? sections.at(-1))
          : undefined;
      setSectionSlug(section?.dataset.pathSection);
    }
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(heading);
    observer.observe(route);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
    };
  }, [path, banner, road]);
  return sectionSlug;
}
