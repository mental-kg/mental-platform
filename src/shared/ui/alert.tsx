import type { ComponentProps, ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/shared/lib/classes';

export type AlertVariant = 'info' | 'success' | 'warning' | 'error';
const icons = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleAlert,
};
type Props = Omit<ComponentProps<'div'>, 'title'> & {
  variant?: AlertVariant;
  title: string;
  action?: ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
};

/** Persistent by default. Use role="note" for static, non-live information. */
export function Alert({
  variant = 'info',
  title,
  children,
  action,
  onDismiss,
  dismissLabel = 'Закрыть уведомление',
  className,
  role,
  ...props
}: Props) {
  const Icon = icons[variant];
  return (
    <div
      {...props}
      className={cn('ui-alert', className)}
      data-variant={variant}
      role={role ?? (variant === 'error' ? 'alert' : 'status')}
      aria-atomic="true"
    >
      <Icon size={20} aria-hidden="true" className="ui-alert-icon" />
      <div className="ui-alert-content">
        <strong>{title}</strong>
        {children && <div className="ui-alert-description">{children}</div>}
        {action && <div className="ui-alert-actions">{action}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          className="ui-icon-button"
          onClick={onDismiss}
          aria-label={dismissLabel}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
