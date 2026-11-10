import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/classes';

export type RadioProps = Omit<ComponentProps<'input'>, 'type'>;

/** Radios with the same name use native arrow-key navigation. */
export function Radio({ className, ...props }: RadioProps) {
  return (
    <span className={cn('selection-control selection-radio', className)}>
      <input {...props} type="radio" />
      <span className="selection-mark" aria-hidden="true">
        <span className="selection-dot" />
      </span>
    </span>
  );
}
