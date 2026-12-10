import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { diagnosticApi } from '@/entities/diagnostic';
import { SaveButton } from '@/features/save-item';
import { ComparisonColumns, ReviewPassage } from '@/features/learn-material';
import { ReportItem } from '@/features/report-item';
import { Button, ErrorState, LoadingState, MathText } from '@/shared/ui';

const outcomes = {
  correct: 'Верно',
  incorrect: 'Неверно',
  skipped: 'Пропущено',
};

export function ResultReviews({
  attemptId,
  signedIn,
}: {
  attemptId: string;
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const query = useInfiniteQuery({
    queryKey: ['diagnostic', attemptId, 'reviews'],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      diagnosticApi.reviews(attemptId, pageParam, signal),
    getNextPageParam: (page) =>
      page.page < page.total_pages ? page.page + 1 : undefined,
    enabled: open,
    retry: false,
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const locked = query.data?.pages[0]?.locked_count ?? 0;
  return (
    <details
      className="diagnostic-reviews"
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
      }}
    >
      <summary>Разбор ответов</summary>
      {open &&
        (query.isPending ? (
          <LoadingState text="Загружаем разбор…" />
        ) : !query.data ? (
          <ErrorState
            title="Не удалось загрузить разбор"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <>
            {items.length === 0 && <p>Для этой попытки пока нет разбора.</p>}
            <ol>
              {items.map(
                ({
                  question,
                  passage,
                  outcome,
                  correct_option_id,
                  explanation,
                }) => (
                  <li key={question.id}>
                    <strong>{outcomes[outcome]}</strong>
                    {passage && (
                      <ReviewPassage
                        title={passage.title}
                        blocks={[
                          passage,
                          passage.textA ?? passage.text_a,
                          passage.textB ?? passage.text_b,
                        ]}
                      />
                    )}
                    <p>
                      <MathText text={question.stem} />
                    </p>
                    {question.condition && (
                      <p>
                        <MathText text={question.condition} />
                      </p>
                    )}
                    <ComparisonColumns
                      a={question.column_a}
                      b={question.column_b}
                    />
                    <p>
                      Верный ответ. {correct_option_id}.{' '}
                      <MathText
                        text={
                          question.options.find(
                            (option) => option.id === correct_option_id,
                          )?.text ?? ''
                        }
                      />
                    </p>
                    {explanation && (
                      <p>
                        <MathText text={explanation} />
                      </p>
                    )}
                    {signedIn && (
                      <div className="diagnostic-review-actions">
                        <SaveButton kind="exam_question" id={question.id} />
                        <ReportItem itemId={question.id} labeled />
                      </div>
                    )}
                  </li>
                ),
              )}
            </ol>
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
              <p role="alert">Не удалось загрузить следующую страницу.</p>
            )}
            {locked > 0 && (
              <p>
                Вопросов с разбором по подписке ещё {locked}.{' '}
                <Link className="text-link" to="/premium">
                  Посмотреть тарифы
                </Link>
              </p>
            )}
          </>
        ))}
    </details>
  );
}
