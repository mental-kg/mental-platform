import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/classes';
/** Decorative only; parent owns aria-busy and a single loading announcement. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      {...props}
      className={cn('ui-skeleton', className)}
      aria-hidden="true"
    />
  );
}
