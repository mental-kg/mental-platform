import { useStore } from 'zustand';
import { Check, CloudOff } from 'lucide-react';
import type { ExamController } from '../model/controller';
export function SaveIndicator({ controller }: { controller: ExamController }) {
  const status = useStore(controller.store, (state) => state.saveStatus);
  const labels = {
    saved: 'Сохранено',
    saving: 'Сохраняется…',
    offline: 'Ожидает подключения',
    error: 'Не сохранено',
  };
  return (
    <span className={`save-status save-${status}`} role="status">
      {status === 'saved' ? (
        <Check size={16} aria-hidden="true" />
      ) : (
        <CloudOff size={16} aria-hidden="true" />
      )}
      {labels[status]}
    </span>
  );
}
