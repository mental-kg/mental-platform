import type { ReactNode } from 'react';

export interface StepItem {
  id: string;
  title: string;
  description: string;
  meta?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

/** Selection only: access rules, completion and navigation belong to the caller. */
export function StepList({
  items,
  currentId,
  onSelect,
}: {
  items: StepItem[];
  currentId?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <ol className="step-list">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className="step-row"
            disabled={item.disabled}
            aria-current={item.id === currentId ? 'step' : undefined}
            onClick={() => {
              onSelect(item.id);
            }}
          >
            {item.icon && (
              <span className="step-icon" aria-hidden="true">
                {item.icon}
              </span>
            )}
            <span className="step-copy">
              <strong>{item.title}</strong>
              <small>{item.description}</small>
            </span>
            {item.meta && <span className="step-meta">{item.meta}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}
