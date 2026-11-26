import { useQuery } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import {
  learnMistakesOptions,
  learnUnitOptions,
  mistakeCount,
} from '@/entities/learning-path';
import { LearnStartButton } from '@/features/learn-activity';
import { pluralRu } from '@/shared/lib/plural-ru';
import { ErrorState, LoadingState } from '@/shared/ui';
import './learning-mistakes.css';

const titles: Record<string, string> = {
  other: 'Другие ошибки',
  place_value: 'Разряды числа',
  percent: 'Проценты',
  decimal_conversion: 'Перевод десятичной дроби',
};

function MistakeItem({
  slug,
  correctDays,
}: {
  slug: string | null;
  correctDays: number;
}) {
  const unit = useQuery({
    ...learnUnitOptions(slug ?? ''),
    enabled: Boolean(slug),
  });
  return (
    <li>
      <strong>{unit.data?.title ?? 'Задание для повтора'}</strong>
      <span>{correctDays} из 2 верных повторов</span>
      {correctDays === 1 && (
        <small>Реши похожую задачу верно ещё раз в другой день.</small>
      )}
    </li>
  );
}

export function LearningMistakesPage() {
  const mistakes = useQuery(learnMistakesOptions());
  const count = mistakeCount(mistakes.data);
  return (
    <div className="learn-content-page learn-mistakes">
      <header>
        <h1>Мои ошибки</h1>
        {count > 0 && (
          <p>
            {count} {pluralRu(count, ['задание', 'задания', 'заданий'])} для
            разбора
          </p>
        )}
      </header>
      {mistakes.isPending && <LoadingState text="Загружаем ошибки…" />}
      {mistakes.isError && (
        <ErrorState
          error={mistakes.error}
          onRetry={() => void mistakes.refetch()}
        />
      )}
      {mistakes.isSuccess && count === 0 && (
        <section className="learn-content-card">
          <CircleCheck size={26} aria-hidden="true" />
          <h2>Ошибок нет</h2>
          <p>Новые появятся здесь после занятий.</p>
        </section>
      )}
      {count > 0 && (
        <LearnStartButton
          className="learn-button"
          action={{ kind: 'mistakes' }}
        >
          Разобрать все
        </LearnStartButton>
      )}
      {mistakes.data?.groups.map((group, index) => (
        <section className="learn-content-card" key={group.code}>
          <h2>
            {titles[group.code] ?? `Ошибки одного типа · ${String(index + 1)}`}
          </h2>
          <p>
            {group.items.length}{' '}
            {pluralRu(group.items.length, ['задание', 'задания', 'заданий'])}
          </p>
          <ul>
            {group.items.map((item) => (
              <MistakeItem
                key={item.itemId}
                slug={item.unitSlug}
                correctDays={item.correctDays}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
