import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight } from 'lucide-react';
import { diagnosticApi, diagnosticError } from '@/entities/diagnostic';
import { sessionOptions } from '@/entities/session';
import { ErrorState, Progress } from '@/shared/ui';
import './diagnostic.css';
import { KimiCompanion } from '@/shared/ui/animated-kimi';
import { DiagnosticTransitionScreen } from './transition-screen';

export function DiagnosticResultPage({ attemptId }: { attemptId: string }) {
  const [revealedAttemptId, setRevealedAttemptId] = useState<string | null>(
    null,
  );
  const session = useQuery(sessionOptions());
  const result = useQuery({
    queryKey: ['diagnostic', attemptId, 'result'],
    queryFn: ({ signal }) => diagnosticApi.result(attemptId, signal),
    retry: false,
  });
  useEffect(() => {
    if (!result.isSuccess) return;
    const timer = window.setTimeout(() => {
      setRevealedAttemptId(attemptId);
    }, 320);
    return () => {
      window.clearTimeout(timer);
    };
  }, [attemptId, result.isSuccess, result.dataUpdatedAt]);
  const transition = (
    <DiagnosticTransitionScreen
      active={
        result.isPending ||
        (result.isSuccess && revealedAttemptId !== attemptId)
      }
      result
    />
  );
  if (result.isPending) return transition;
  if (result.isError)
    return (
      <>
        {transition}
        <ErrorState
          error={diagnosticError(result.error)}
          onRetry={() => {
            setRevealedAttemptId(null);
            void result.refetch();
          }}
          recovery={
            <Link to="/ort/exam/$attemptId" params={{ attemptId }}>
              Вернуться к попытке
            </Link>
          }
        />
      </>
    );
  const { score, summary, sections, skills_preview: skills } = result.data;
  const priorities = [...sections]
    .sort((a, b) => a.correct / a.total - b.correct / b.total)
    .slice(0, 2);
  return (
    <>
      {transition}
      <div
        className="diagnostic diagnostic-result"
        data-revealed={revealedAttemptId === attemptId}
        aria-hidden={revealedAttemptId !== attemptId}
        inert={revealedAttemptId !== attemptId}
      >
        <KimiCompanion
          className="kimi-result"
          size={160}
          decorative
          reaction={{
            id: attemptId,
            state:
              summary.total > 0 && summary.correct / summary.total >= 0.8
                ? 'celebrate'
                : 'hello',
          }}
        />
        <header className="diagnostic-heading">
          <h1>Ваш результат пробника</h1>
          <p>Теперь понятнее, что уже получается и с чего начать подготовку.</p>
        </header>
        <section
          className="diagnostic-result-summary"
          aria-label="Итог пробника"
        >
          <div>
            <h2>
              {score.points}
              <span> из {score.maximum_points}</span>
            </h2>
            <p>{score.disclaimer}</p>
          </div>
          <dl>
            <div>
              <dt>Верно</dt>
              <dd>{summary.correct}</dd>
            </div>
            <div>
              <dt>Ошибки</dt>
              <dd>{summary.incorrect}</dd>
            </div>
            <div>
              <dt>Пропущено</dt>
              <dd>{summary.skipped}</dd>
            </div>
          </dl>
        </section>
        <div className="diagnostic-result-layout">
          <section>
            <h2>По разделам</h2>
            <p>Доля верных ответов в этой попытке.</p>
            <div className="diagnostic-section-results">
              {sections.map((section) => (
                <div key={section.section_id}>
                  <div>
                    <h3>{section.title}</h3>
                    <span>
                      {section.correct} / {section.total}
                    </span>
                  </div>
                  <Progress
                    value={section.correct}
                    max={section.total}
                    label={section.title}
                  />
                </div>
              ))}
            </div>
          </section>
          <aside className="diagnostic-next">
            <h2>С чего начать</h2>
            <p>
              {summary.correct === summary.total
                ? 'Все ответы верные. Продолжайте практиковаться, чтобы закрепить результат.'
                : summary.correct === 0 && summary.incorrect === 0
                  ? 'Без ответов нельзя оценить знания. Пройдите пробник ещё раз, когда будете готовы.'
                  : 'В этих разделах меньше верных ответов. Пропуски тоже влияют на результат. Начните с проверки этих тем.'}
            </p>
            {summary.correct !== summary.total &&
              summary.correct + summary.incorrect > 0 && (
                <ul>
                  {priorities.map((section) => (
                    <li key={section.section_id}>{section.title}</li>
                  ))}
                </ul>
              )}
            <Link
              to={session.data ? '/probniki' : '/ort'}
              className="diagnostic-link diagnostic-link--primary"
            >
              Выбрать пробник <ArrowRight size={18} />
            </Link>
            {session.data === null && (
              <Link to="/login" className="diagnostic-link">
                Войти в платформу <ArrowRight size={18} />
              </Link>
            )}
          </aside>
        </div>
        {skills.length > 0 && (
          <section className="diagnostic-skills">
            <h2>Темы из вашего пробника</h2>
            <ul>
              {skills.map((skill, i) => (
                <li key={`${skill.topic}:${String(i)}`}>
                  <span>{skill.topic}</span>
                  <span>
                    {skill.correct} из {skill.total} верно
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="diagnostic-note">
          Это тренировочная оценка по заданиям пробника. Она не заменяет
          результат официального ОРТ.
        </p>
      </div>
    </>
  );
}
