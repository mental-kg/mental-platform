import type { ComponentProps } from 'react';
import { Check, Minus } from 'lucide-react';
import { cn } from '@/shared/lib/classes';

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type'> & {
  indeterminate?: boolean;
};

/** Native form semantics, including RHF refs; label with htmlFor or a parent label. */
export function Checkbox({
  indeterminate = false,
  className,
  ref,
  ...props
}: CheckboxProps) {
  return (
    <span className={cn('selection-control', className)}>
      <input
        {...props}
        type="checkbox"
        ref={(node) => {
          if (node) node.indeterminate = indeterminate;
          if (typeof ref === 'function') return ref(node);
          if (ref) ref.current = node;
        }}
      />
      <span className="selection-mark" aria-hidden="true">
        <Check className="selection-check" size={14} strokeWidth={2.5} />
        <Minus className="selection-mixed" size={14} strokeWidth={2.5} />
      </span>
    </span>
  );
}
