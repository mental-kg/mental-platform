import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/classes';
export function Badge({
  tone = 'neutral',
  className,
  ...props
}: ComponentProps<'span'> & {
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'accent';
}) {
  return (
    <span {...props} className={cn('ui-badge', className)} data-tone={tone} />
  );
}
