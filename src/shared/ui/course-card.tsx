import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/classes';

export function CourseCard({
  title,
  description,
  meta,
  preview,
  action,
  className,
}: {
  title: string;
  description: string;
  meta: ReactNode;
  preview: ReactNode;
  action: ReactNode;
  className?: string;
}) {
  return (
    <article className={cn('course-card', className)}>
      <div className="course-card-preview">{preview}</div>
      <div className="course-card-copy">
        <h2>{title}</h2>
        <p>{description}</p>
        <div className="course-card-meta">{meta}</div>
        <div className="course-card-action">{action}</div>
      </div>
    </article>
  );
}
