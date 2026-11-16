import { Link } from '@tanstack/react-router';
import { Bookmark, BookmarkCheck } from 'lucide-react';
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
}: {
  kind: SavedKind;
  id: string;
  initiallySaved?: boolean;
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
  const Icon = saved ? BookmarkCheck : Bookmark;
  if (!savedIdSchema.safeParse(id).success) return null;
  const label = saved ? 'Убрать из сохранённых' : 'Сохранить задание';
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
        className="ui-icon-button save-control__button"
        aria-label={label}
        title={label}
        aria-pressed={saved}
        disabled={pending}
        onClick={() => {
          toggle.mutate({ kind, id, saved: !saved });
        }}
      >
        <Icon size={19} aria-hidden="true" />
      </button>
      {notice && (
        <span className="save-control__error" role="alert">
          {notice}
        </span>
      )}
    </span>
  );
}
