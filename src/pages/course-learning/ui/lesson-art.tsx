import type { LessonArt } from '@/entities/course-lesson';
import { useEffect, useRef } from 'react';
import quarters from '@/shared/illustrations/lesson-quarters.svg';
import half from '@/shared/illustrations/lesson-half.svg';
import threeQuarters from '@/shared/illustrations/lesson-three-quarters.svg';
import hundred from '@/shared/illustrations/lesson-hundred.svg';
import discount from '@/shared/illustrations/lesson-discount.svg';

const images: Record<LessonArt, string> = {
  quarters,
  half,
  'three-quarters': threeQuarters,
  hundred,
  discount,
};
const descriptions: Record<LessonArt, string> = {
  quarters: 'Из четырёх равных квадратов закрашен один',
  half: 'Из четырёх равных квадратов закрашены два',
  'three-quarters': 'Из четырёх равных квадратов закрашены три',
  hundred: 'Сетка из ста квадратов, двадцать выделены',
  discount: 'Синий рюкзак с жёлтым ярлыком скидки',
};
export function LessonIllustration({ art }: { art: LessonArt }) {
  return (
    <img
      className="lesson-art"
      src={images[art]}
      alt={descriptions[art]}
      width="480"
      height="320"
    />
  );
}

export function LessonCompletionArt() {
  return (
    <svg
      className="lesson-completion-art"
      viewBox="0 0 200 180"
      fill="none"
      aria-hidden="true"
    >
      <circle
        className="lesson-completion-art__disc"
        cx="100"
        cy="90"
        r="61"
        fill="var(--success)"
      />
      <path
        className="lesson-completion-art__check"
        d="m68 90 22 22 44-46"
        stroke="white"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
      />
      <g className="lesson-completion-art__sparks" fill="#F9DF51">
        <path d="m161 25 4 11 11 4-11 4-4 11-4-11-11-4 11-4ZM34 122l3 8 8 3-8 3-3 8-3-8-8-3 8-3ZM160 135l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" />
        <circle cx="38" cy="36" r="4" />
      </g>
      <g
        className="lesson-completion-art__confetti"
        strokeWidth="5"
        strokeLinecap="round"
      >
        <path d="m22 72 5 3m145 32 7 4" stroke="var(--primary)" />
        <path d="m66 12 2 7m61 145 2 8" stroke="#F9DF51" />
        <path d="m17 103 7-2m150-34 7-3" stroke="var(--success)" />
      </g>
    </svg>
  );
}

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
