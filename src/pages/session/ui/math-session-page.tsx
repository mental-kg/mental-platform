import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate, useParams } from '@tanstack/react-router';
import { mathAttemptOptions } from '@/entities/exam-attempt';
import { comparisonQuestionsOptions } from '@/entities/question';
import { MathWorkspace } from '@/features/take-exam';
import { Alert, ErrorState, LoadingState } from '@/shared/ui';
export function MathSessionPage() {
  const { attemptId } = useParams({ from: '/_public/exam/math/$attemptId' });
  const attempt = useQuery(mathAttemptOptions(attemptId));
  const questions = useQuery(comparisonQuestionsOptions(attemptId));
  const navigate = useNavigate();
  const onFinished = useCallback(() => {
    void navigate({
      to: '/exam/math/$attemptId/result',
      params: { attemptId },
      replace: true,
    });
  }, [navigate, attemptId]);
  if (attempt.isPending || questions.isPending)
    return <LoadingState text="Загружаем задания…" />;
  if ((attempt.isError && !attempt.data) || questions.isError)
    return (
      <ErrorState
        error={attempt.error ?? questions.error}
        onRetry={() => {
          void attempt.refetch();
          void questions.refetch();
        }}
      />
    );
  if (attempt.data.status === 'completed')
    return (
      <Navigate
        to="/exam/math/$attemptId/result"
        params={{ attemptId }}
        replace
      />
    );
  return (
    <>
      {attempt.isError && (
        <Alert variant="warning" title="Время сервера не обновлено">
          Таймер продолжает отсчёт. Окончательный срок проверит сервер.
        </Alert>
      )}
      <MathWorkspace
        key={attemptId}
        attempt={attempt.data}
        questions={questions.data}
        onFinished={onFinished}
      />
    </>
  );
}
