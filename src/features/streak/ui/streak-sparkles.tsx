import type { CSSProperties } from 'react';

const particles = Array.from({ length: 10 }, (_, index) => {
  const angle = ((index + 0.22) / 10) * 2 * Math.PI;
  const radius = index % 2 ? 42 : 54;
  return {
    '--spark-x': `${String(Math.round(Math.cos(angle) * radius))}px`,
    '--spark-y': `${String(Math.round(Math.sin(angle) * radius))}px`,
  } as CSSProperties;
});

export function StreakSparkles() {
  return (
    <span className="streak-sparkles" aria-hidden="true">
      {particles.map((style, index) => (
        <i key={index} style={style} />
      ))}
    </span>
  );
}
