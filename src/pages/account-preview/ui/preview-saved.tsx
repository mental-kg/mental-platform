import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, BookmarkX, Clock3, Search, Undo2 } from 'lucide-react';
import { errorMessage } from '@/shared/api';
import {
  useUpdateAccountPreview,
  type AccountPreview,
} from '@/entities/account-preview';
import {
  courseBlocksIllustration,
  courseReadingIllustration,
  courseConnectionsIllustration,
  courseGrammarIllustration,
  emptyBookIllustration,
} from '@/shared/illustrations';
import './preview-saved.css';

type SavedItem = AccountPreview['saved'][number];
type SavedKind = SavedItem['kind'] | 'all';

const kinds: { id: SavedKind; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'course', label: 'Курсы' },
  { id: 'lesson', label: 'Уроки' },
  { id: 'exercise', label: 'Задания' },
];
const illustrations = {
  math: courseBlocksIllustration,
  reading: courseReadingIllustration,
  analogy: courseConnectionsIllustration,
  grammar: courseGrammarIllustration,
};
const kindLabels: Record<SavedItem['kind'], string> = {
  course: 'Курс',
  lesson: 'Урок',
  exercise: 'Задание',
};

export function PreviewSavedPage({ data }: { data: AccountPreview }) {
  const update = useUpdateAccountPreview();
  const [kind, setKind] = useState<SavedKind>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'recent' | 'title'>('recent');
  const [removedId, setRemovedId] = useState<string | null>(null);
  const [failure, setFailure] = useState('');
  const query = search.trim().toLocaleLowerCase('ru');
  const visible = data.saved
    .filter((item) => kind === 'all' || item.kind === kind)
    .filter((item) =>
      [item.title, item.description, item.subject].some((value) =>
        value.toLocaleLowerCase('ru').includes(query),
      ),
    )
    .sort((a, b) =>
      sort === 'title'
        ? a.title.localeCompare(b.title, 'ru')
        : b.savedOn.localeCompare(a.savedOn),
    );
  const changeSaved = async (
    id: string,
    action: 'remove-saved' | 'restore-saved',
  ) => {
    setFailure('');
    try {
      await update.mutateAsync({ kind: action, revision: data.revision, id });
      setRemovedId(action === 'remove-saved' ? id : null);
    } catch (error) {
      setFailure(errorMessage(error));
    }
  };

  return (
    <section className="ap-saved">
      <header className="ap-saved__heading">
        <h1>Сохранённые</h1>
        <p>Материалы, к которым вы хотите вернуться.</p>
      </header>

      <div className="ap-saved__toolbar">
        <div className="ap-saved__tabs" aria-label="Тип материала">
          {kinds.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={kind === tab.id}
              onClick={() => {
                setKind(tab.id);
              }}
            >
              {tab.label}
              <span>
                {tab.id === 'all'
                  ? data.saved.length
                  : data.saved.filter((item) => item.kind === tab.id).length}
              </span>
            </button>
          ))}
        </div>
        <div className="ap-saved__controls">
          <label className="ap-saved__search">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Поиск по сохранённому</span>
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              placeholder="Найти материал"
            />
          </label>
          <label className="ap-saved__sort">
            <span className="sr-only">Сортировка</span>
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value as typeof sort);
              }}
            >
              <option value="recent">Недавно сохранённые</option>
              <option value="title">По названию</option>
            </select>
          </label>
        </div>
      </div>

      {failure && (
        <p className="ap-saved__error" role="alert">
          Не удалось обновить сохранённое: {failure}
        </p>
      )}
      {removedId && !data.saved.some((item) => item.id === removedId) && (
        <div className="ap-saved__undo" role="status">
          Материал удалён из сохранённого.
          <button
            type="button"
            disabled={update.isPending}
            onClick={() => void changeSaved(removedId, 'restore-saved')}
          >
            <Undo2 size={16} aria-hidden="true" /> Вернуть
          </button>
        </div>
      )}

      {visible.length ? (
        <div className="ap-saved__grid">
          {visible.map((item) => (
            <article key={item.id} className="ap-saved__card">
              <Link
                to="/assignments"
                search={{ section: item.section }}
                className="ap-saved__card-link"
                aria-label={`Открыть: ${item.title}`}
              >
                <div
                  className={`ap-saved__art ap-saved__art--${item.illustration}`}
                >
                  <img
                    src={illustrations[item.illustration]}
                    width="240"
                    height="180"
                    alt=""
                  />
                </div>
                <div className="ap-saved__card-body">
                  <span className="ap-saved__kind">
                    {kindLabels[item.kind]} · {item.subject}
                  </span>
                  <h2>{item.title}</h2>
                  <p>{item.description}</p>
                  <div className="ap-saved__card-foot">
                    <span>
                      <Clock3 size={16} aria-hidden="true" /> {item.minutes} мин
                    </span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </div>
                </div>
              </Link>
              <button
                type="button"
                className="ap-saved__remove"
                aria-label={`Убрать из сохранённого: ${item.title}`}
                title="Убрать из сохранённого"
                disabled={update.isPending}
                onClick={() => void changeSaved(item.id, 'remove-saved')}
              >
                <BookmarkX size={18} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="ap-saved__empty">
          <img src={emptyBookIllustration} width="130" height="110" alt="" />
          <h2>
            {query
              ? 'Ничего не нашлось'
              : data.saved.length
                ? 'Здесь пока пусто'
                : 'Нет сохранённых материалов'}
          </h2>
          <p>
            {query
              ? 'Попробуйте другой запрос или сбросьте поиск.'
              : 'Откройте курсы и сохраните то, к чему захотите вернуться.'}
          </p>
          {query || kind !== 'all' ? (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setKind('all');
              }}
            >
              Показать все
            </button>
          ) : (
            <Link to="/assignments">
              Открыть курсы <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
