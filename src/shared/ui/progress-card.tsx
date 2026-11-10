import type { ReactNode } from 'react';
import { Progress } from './progress';

/** Presentational summary for a course, module or task; caller owns progress rules. */
export function ProgressCard({
  title,
  description,
  meta,
  badge,
  progress,
  action,
}: {
  title: string;
  description: string;
  meta: string;
  badge?: ReactNode;
  progress: { value: number; max: number; label: string; summary: string };
  action: ReactNode;
}) {
  return (
    <article className="progress-card">
      <div className="progress-card-meta">
        {badge}
        <span>{meta}</span>
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      <div className="progress-card-progress">
        <span>{progress.label}</span>
        <strong>{progress.summary}</strong>
      </div>
      <Progress
        label={`${progress.label}: ${title}`}
        value={progress.value}
        max={progress.max}
      />
      {action}
    </article>
  );
}
