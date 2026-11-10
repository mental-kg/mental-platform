import type { ComponentProps, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/shared/lib/classes';
export function Accordion({
  title,
  children,
  className,
  ...props
}: Omit<ComponentProps<'details'>, 'title'> & { title: ReactNode }) {
  return (
    <details {...props} className={cn('ui-accordion', className)}>
      <summary>
        {title}
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div className="ui-accordion-content">{children}</div>
    </details>
  );
}
