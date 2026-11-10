import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { Check, ArrowLeft } from 'lucide-react';
import { resultOptions } from '@/entities/exam-attempt';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
export function ExamResultPage() {
  const { attemptId } = useParams({
    from: '/_public/exam/ort/$attemptId_/result',
  });
  const result = useQuery(resultOptions(attemptId));
  if (result.isPending) return <LoadingState text="Получаем результат…" />;
  if (result.isError)
    return (
      <ErrorState
        error={result.error}
        onRetry={() => {
          void result.refetch();
        }}
      />
    );
  const data = result.data;
  return (
    <section className="result-page">
      <div className="result-icon">
        <Check size={32} aria-hidden="true" />
      </div>
      <h1>Первая попытка позади.</h1>
      <p className="result-lead">Вы сделали шаг к уверенности на экзамене.</p>
      <div className="result-summary">
        <h2>Результат попытки</h2>
        <dl>
          <div>
            <dt>Верные ответы</dt>
            <dd>
              {data.correct} из {data.total}
            </dd>
          </div>
          <div>
            <dt>Отвечено</dt>
            <dd>
              {data.answered} из {data.total}
            </dd>
          </div>
          <div>
            <dt>Без ответа</dt>
            <dd>{data.total - data.answered}</dd>
          </div>
        </dl>
      </div>
      {data.demo && (
        <p className="demo-note">
          Демонстрационный результат на тестовых вопросах. Не является баллом
          ОРТ и не оценивает вашу готовность к экзамену.
        </p>
      )}
      <p className="muted-text">
        Попытка завершена. Ответы больше нельзя изменить.
      </p>
      <Button asChild>
        <Link to="/exam/ort">
          <ArrowLeft size={16} />К описанию экзамена
        </Link>
      </Button>
    </section>
  );
}
