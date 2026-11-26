import { Link } from '@tanstack/react-router';
import { Bookmark } from 'lucide-react';
import {
  savedIdSchema,
  useIsSaved,
  useSaveToggle,
  type SavedKind,
} from '@/entities/saved';
import { ApiError, errorMessage } from '@/shared/api';
import { track } from '@/shared/lib/analytics';
import { useToast } from '@/shared/ui';
import './save-button.css';

export function SaveButton({
  kind,
  id,
  initiallySaved = false,
  labeled = false,
}: {
  kind: SavedKind;
  id: string;
  initiallySaved?: boolean;
  labeled?: boolean;
}) {
  const { saved, pending } = useIsSaved(kind, id, initiallySaved);
  const toast = useToast();
  const toggle = useSaveToggle(kind, id, (changed) => {
    if (changed) track('saved_add', { item_id: id, src: kind });
    toast({
      text: changed ? 'Сохранено' : 'Убрано из сохранённых',
      action: (
        <Link to="/saved" className="text-link">
          Открыть сохранённые
        </Link>
      ),
    });
  });
  if (!savedIdSchema.safeParse(id).success) return null;
  const label = saved
    ? 'Убрать из сохранённых'
    : kind === 'lesson'
      ? 'Сохранить урок'
      : 'Сохранить задание';
  const notice =
    toggle.error instanceof ApiError &&
    toggle.error.code === 'saved_limit_reached'
      ? 'Достигнут предел в 500 сохранённых. Удалите лишнее.'
      : toggle.error
        ? errorMessage(toggle.error)
        : '';
  return (
    <span className="save-control">
      <button
        type="button"
        className="material-action save-control__button"
        data-labeled={labeled}
        aria-label={label}
        aria-pressed={saved}
        aria-busy={pending}
        disabled={pending}
        onClick={() => {
          toggle.mutate({ kind, id, saved: !saved });
        }}
      >
        <Bookmark
          size={18}
          fill={saved ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
        {labeled && <span>{saved ? 'Сохранено' : 'Сохранить'}</span>}
      </button>
      {notice && (
        <span className="save-control__error" role="alert">
          {notice}
        </span>
      )}
    </span>
  );
}
