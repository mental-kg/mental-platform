import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useNavigate, useParams } from '@tanstack/react-router';
import { attemptOptions } from '@/entities/exam-attempt';
import { questionsOptions } from '@/entities/question';
import { ExamWorkspace } from '@/features/take-exam';
import { ErrorState, LoadingState } from '@/shared/ui';
export function ExamSessionPage() {
  const { attemptId } = useParams({ from: '/_public/exam/ort/$attemptId' });
  const attempt = useQuery(attemptOptions(attemptId));
  const questions = useQuery(questionsOptions(attemptId));
  const navigate = useNavigate();
  const onFinished = useCallback(() => {
    void navigate({
      to: '/exam/ort/$attemptId/result',
      params: { attemptId },
      replace: true,
    });
  }, [navigate, attemptId]);
  if (attempt.isPending || questions.isPending) return <LoadingState />;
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
        to="/exam/ort/$attemptId/result"
        params={{ attemptId }}
        replace
      />
    );
  return (
    <>
      <div className="breadcrumb">
        Экзамены<span>/</span>ОРТ<span>/</span>Прохождение
      </div>
      {attempt.isError && (
        <p role="status" className="demo-note">
          Не удалось обновить время с сервера. Таймер продолжает отсчёт;
          окончательный срок проверит сервер.
        </p>
      )}
      <ExamWorkspace
        key={attemptId}
        attempt={attempt.data}
        questions={questions.data}
        onFinished={onFinished}
      />
    </>
  );
}
