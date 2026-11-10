import type { ComponentProps } from 'react';
import { cn } from '@/shared/lib/classes';

type Props = Omit<ComponentProps<'progress'>, 'value' | 'max'> & {
  label: string;
  value?: number;
  max?: number;
};
export function Progress({
  label,
  value,
  max = 100,
  className,
  ...props
}: Props) {
  const maximum = Number.isFinite(max) && max > 0 ? max : 100;
  const current =
    value === undefined
      ? undefined
      : Math.min(maximum, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <progress
      {...props}
      className={cn('ui-progress', className)}
      aria-label={label}
      value={current}
      max={maximum}
    />
  );
}
