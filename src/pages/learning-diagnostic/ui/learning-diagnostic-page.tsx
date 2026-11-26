import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Clock3, ListChecks } from 'lucide-react';
import { learnDiagnosticOptions } from '@/entities/learning-path';
import { LearnStartButton } from '@/features/learn-activity';
import { DiagnosticSummary } from '@/features/learn-diagnostic';
import { ApiError } from '@/shared/api';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import './learning-diagnostic.css';

const date = new Intl.DateTimeFormat('ru', {
  dateStyle: 'long',
  timeZone: 'Asia/Bishkek',
});

export function LearningDiagnosticPage() {
  const diagnostic = useQuery(learnDiagnosticOptions());
  if (diagnostic.isPending)
    return <LoadingState text="Открываем диагностику…" />;
  if (
    diagnostic.isError &&
    !(
      diagnostic.error instanceof ApiError &&
      diagnostic.error.code === 'learn_diagnostic_not_found'
    )
  )
    return (
      <ErrorState
        error={diagnostic.error}
        onRetry={() => void diagnostic.refetch()}
      />
    );
  return (
    <div className="learn-content-page learn-diagnostic-page">
      <h1>Диагностика</h1>
      {diagnostic.data ? (
        <>
          <DiagnosticSummary result={diagnostic.data} />
          <section className="learn-content-card">
            <h2>Повторная диагностика</h2>
            <p>
              Последняя диагностика —{' '}
              {date.format(new Date(diagnostic.data.finishedAt))}.
            </p>
            <LearnStartButton
              className="learn-button"
              action={{ kind: 'diagnostic' }}
              variant="outline"
            >
              Повторить диагностику
            </LearnStartButton>
          </section>
        </>
      ) : (
        <section className="learn-content-card">
          <h2>Узнай, с чего начать</h2>
          <ul className="learn-diagnostic-facts">
            <li>
              <Clock3 size={20} aria-hidden="true" /> 15 минут
            </li>
            <li>
              <ListChecks size={20} aria-hidden="true" /> Около 20 вопросов по
              четырём предметам
            </li>
          </ul>
          <p>
            Выбирай «Не знаю», если не уверен в ответе. Так мы подберём темы для
            твоего пути.
          </p>
          <div className="learn-diagnostic-actions">
            <LearnStartButton
              className="learn-button"
              action={{ kind: 'diagnostic' }}
            >
              Начать
            </LearnStartButton>
            <Button variant="outline" asChild>
              <Link to="/path">К пути</Link>
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
