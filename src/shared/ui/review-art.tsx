import { useEffect, useRef } from 'react';

export function LessonReviewArt() {
  const art = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const element = art.current;
    if (!element) return;
    let visible = false;
    const update = () => {
      element.style.setProperty(
        '--review-play-state',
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
  }, []);
  return (
    <svg
      ref={art}
      className="lesson-review-art"
      viewBox="0 0 200 180"
      fill="none"
      aria-hidden="true"
    >
      <g
        className="lesson-review-art__arrows"
        stroke="#F59B37"
        strokeWidth="15"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path pathLength="1" d="M48 80V65q0-24 24-24h74m-24-22 24 22-24 22" />
        <path pathLength="1" d="M152 100v15q0 24-24 24H54m24 22-24-22 24-22" />
      </g>
    </svg>
  );
}
