import { lazy, Suspense } from 'react';
import type { LearnQuestion } from '@/entities/learning-path';
import { LoadingState } from '@/shared/ui';

const BankFigure = lazy(() => import('./bank-figure'));

export function QuestionFigure({
  figure,
}: {
  figure: LearnQuestion['figure'];
}) {
  if (!figure) return null;
  return (
    <Suspense fallback={<LoadingState text="Загружаем рисунок…" />}>
      <BankFigure figure={figure} />
    </Suspense>
  );
}
