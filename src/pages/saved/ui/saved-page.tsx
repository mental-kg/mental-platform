import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  loadSavedPage,
  type SavedItem,
  type SavedKind,
} from '@/entities/saved';
import { sectionLabels } from '@/entities/learning';
import { subjectSchema } from '@/entities/learning-path';
import { SaveButton } from '@/features/save-item';
import { savedEmptyIllustration } from '@/shared/illustrations';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import './saved.css';

const filters = {
  all: { title: 'Все', kinds: [undefined] },
  bank: { title: 'Задания', kinds: ['bank_item'] },
  plan: { title: 'Задания плана', kinds: ['plan_task', 'plan_question'] },
  lesson: { title: 'Уроки', kinds: ['lesson'] },
  exam: { title: 'Пробники', kinds: ['exam_question'] },
} satisfies Record<string, { title: string; kinds: (SavedKind | undefined)[] }>;
const kindLabels: Record<SavedKind, string> = {
  bank_item: 'Задание',
  plan_task: 'Задание плана',
  plan_question: 'Вопрос плана',
  lesson: 'Урок',
  exam_question: 'Вопрос пробника',
};

function MaterialLink({ item }: { item: SavedItem }) {
  const title = item.title ?? kindLabels[item.kind];
  if (!item.available) return title;
  if (item.kind === 'bank_item' && item.section) {
    const subject = subjectSchema.safeParse(
      item.subject === 'analogy' ? 'analogies' : item.subject,
    );
    return subject.success ? (
      <Link
        className="text-link"
        to="/library/$subject"
        params={{ subject: subject.data }}
      >
        {title}
      </Link>
    ) : (
      <Link className="text-link" to="/library">
        {title}
      </Link>
    );
  }
  if (item.kind === 'lesson')
    return (
      <Link
        className="text-link"
        to="/lessons/$lessonId"
        params={{ lessonId: item.id }}
      >
        {title}
      </Link>
    );
  if (item.kind === 'exam_question')
    return (
      <Link className="text-link" to="/progress" hash="attempt-history">
        {title}
      </Link>
    );
  return title;
}

export function SavedPage() {
  const [filter, setFilter] = useState<keyof typeof filters>('all');
  const query = useInfiniteQuery({
    queryKey: ['saved', 'collection', filter],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      Promise.all(
        filters[filter].kinds.map((kind) =>
          loadSavedPage(kind, pageParam, signal),
        ),
      ),
    getNextPageParam: (pages) =>
      pages.some((page) => page.page * page.page_size < page.total)
        ? (pages[0]?.page ?? 0) + 1
        : undefined,
    retry: false,
  });
  const pages = query.data?.pages.flat() ?? [];
  const counters = pages[0];
  const items = [
    ...new Map(
      pages
        .flatMap((page) => page.items)
        .map((item) => [item.kind + ':' + item.id, item]),
    ).values(),
  ].sort((a, b) => Date.parse(b.saved_at) - Date.parse(a.saved_at));

  return (
    <div className="saved-page">
      <header className="saved-heading">
        <h1>Сохранённые</h1>
        {counters && (
          <p
            className="saved-capacity"
            aria-label="Использовано мест в сохранённых"
          >
            {counters.used} из {counters.limit}
          </p>
        )}
      </header>
      <div className="saved-filters" role="group" aria-label="Виды материалов">
        {(Object.keys(filters) as (keyof typeof filters)[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === filter}
            onClick={() => {
              setFilter(key);
            }}
          >
            {filters[key].title}
          </button>
        ))}
      </div>
      {query.isPending ? (
        <LoadingState text="Загружаем сохранённые…" />
      ) : !query.data ? (
        <ErrorState
          title="Не удалось загрузить сохранённые"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : items.length ? (
        <ul className="saved-grid">
          {items.map((item) => (
            <li
              key={item.kind + ':' + item.id}
              className="saved-card"
              data-unavailable={!item.available}
            >
              <div className="saved-card__body">
                <p className="saved-card__kind">{kindLabels[item.kind]}</p>
                <h2>
                  <MaterialLink item={item} />
                </h2>
                {!item.available ? (
                  <p>Материал больше недоступен</p>
                ) : (
                  item.subject && (
                    <p>{sectionLabels[item.subject] ?? item.subject}</p>
                  )
                )}
              </div>
              <SaveButton kind={item.kind} id={item.id} initiallySaved />
            </li>
          ))}
        </ul>
      ) : (
        <section className="saved-empty">
          <img src={savedEmptyIllustration} alt="" width={160} height={120} />
          <h2>
            {filter === 'all' ? 'Пока ничего не сохранено' : 'Здесь пока пусто'}
          </h2>
          <p>
            {filter === 'all'
              ? 'Нажмите на закладку в задании или уроке, чтобы вернуться к нему позже.'
              : 'Выберите другой вид материала.'}
          </p>
          {filter === 'all' ? (
            <Button asChild>
              <Link to="/practice">К практике</Link>
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setFilter('all');
              }}
            >
              Показать все
            </Button>
          )}
        </section>
      )}
      {query.hasNextPage && (
        <Button
          variant="outline"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Показать ещё
        </Button>
      )}
      {query.isFetchNextPageError && (
        <p role="alert">
          Не удалось загрузить следующую страницу. Повторите попытку.
        </p>
      )}
    </div>
  );
}
