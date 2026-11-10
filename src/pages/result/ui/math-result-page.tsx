import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from '@tanstack/react-router';
import { Check, ArrowRight } from 'lucide-react';
import { mathResultOptions } from '@/entities/exam-attempt';
import {
  ComparisonCard,
  comparisonQuestionsOptions,
  comparisonOptions,
  topicNames,
} from '@/entities/question';
import {
  Accordion,
  Alert,
  Badge,
  Button,
  ErrorState,
  LoadingState,
  Progress,
} from '@/shared/ui';

const labels = { correct: 'Верно', wrong: 'Неверно', skipped: 'Пропущено' };
export function MathResultPage() {
  const { attemptId } = useParams({
    from: '/_public/exam/math/$attemptId_/result',
  });
  const result = useQuery(mathResultOptions(attemptId));
  const questions = useQuery({
    ...comparisonQuestionsOptions(attemptId),
    enabled: result.isSuccess,
  });
  const [filter, setFilter] = useState<'all' | 'correct' | 'wrong' | 'skipped'>(
    'all',
  );
  const [showPlan, setShowPlan] = useState(false);
  if (result.isPending)
    return <LoadingState text="Получаем результат пробника…" />;
  if (result.isError)
    return (
      <ErrorState
        error={result.error}
        onRetry={() => {
          void result.refetch();
        }}
        recovery={
          <Link
            to="/exam/math/$attemptId"
            params={{ attemptId }}
            className="text-link"
          >
            Вернуться к попытке
          </Link>
        }
      />
    );
  const data = result.data;
  const weak = data.topics
    .filter((topic) => topic.correct < topic.total)
    .sort((a, b) => a.correct / a.total - b.correct / b.total);
  const answerLabel = (code: string | null) => {
    const answer = comparisonOptions.find((o) => o.id === code);
    return answer ? `${answer.letter} — ${answer.text}` : 'Нет ответа';
  };
  return (
    <div className="math-result">
      <header className="math-result-header">
        <div className="math-result-check">
          <Check size={24} aria-hidden="true" />
        </div>
        <h1>Пробник завершён</h1>
        <p>
          {data.status === 'expired'
            ? 'Время вышло. Учтены ответы, полученные до дедлайна.'
            : 'Теперь видно, что уже получается и что стоит повторить.'}
        </p>
      </header>
      <section className="math-score-panel" aria-label="Результаты">
        <div className="math-score">
          <strong>
            {data.correctCount}
            <span> / 30</span>
          </strong>
          <p>правильных ответов</p>
          <Progress
            label="Правильные ответы"
            value={data.correctCount}
            max={30}
          />
        </div>
        <dl className="math-result-metrics">
          <div>
            <dt>Точность</dt>
            <dd>{data.accuracyPct.toLocaleString('ru-RU')}%</dd>
          </div>
          <div>
            <dt>Неверных</dt>
            <dd>{data.wrongCount}</dd>
          </div>
          <div>
            <dt>Пропущенных</dt>
            <dd>{data.skippedCount}</dd>
          </div>
          <div>
            <dt>Потрачено времени</dt>
            <dd>
              {String(Math.floor(data.durationSec / 60)).padStart(2, '0')}:
              {String(data.durationSec % 60).padStart(2, '0')}
            </dd>
          </div>
        </dl>
      </section>
      <p className="math-result-disclaimer">
        Этот результат отражает только 30-минутный пробник первой части
        математики. Не является официальным баллом ОРТ.{' '}
        {data.demo && 'Использованы 30 авторских демонстрационных заданий.'}
      </p>
      <section className="math-topic-section">
        <h2>Результат по темам</h2>
        <p className="muted-text">
          Доля правильных ответов в этом варианте, включая пропуски.
        </p>
        <div className="math-topic-grid">
          {data.topics.map((topic) => (
            <div key={topic.topic} className="math-topic-row">
              <div>
                <span>{topicNames[topic.topic] ?? topic.topic}</span>
                <strong>
                  {topic.correct} / {topic.total}
                </strong>
              </div>
              <Progress
                label={`Тема: ${topicNames[topic.topic] ?? topic.topic}`}
                value={topic.correct}
                max={topic.total}
              />
            </div>
          ))}
        </div>
      </section>
      <section className="math-plan">
        <h2>
          {weak.length ? 'Какие темы подтянуть' : 'Все задания решены верно'}
        </h2>
        <p>
          {weak.length
            ? weak
                .slice(0, 4)
                .map((topic) => topicNames[topic.topic] ?? topic.topic)
                .join(' · ')
            : 'Для следующего шага попробуй другой проверенный вариант и более сложные задачи.'}
        </p>
        <div className="math-plan-actions">
          <Button
            aria-expanded={showPlan}
            aria-controls="math-personal-plan"
            onClick={() => {
              setShowPlan(!showPlan);
            }}
          >
            {showPlan
              ? 'Скрыть план подготовки'
              : 'Получить персональный план подготовки'}
            <ArrowRight size={16} aria-hidden="true" />
          </Button>
          <Button asChild variant="outline">
            <Link to="/exam/math">Пройти ещё раз</Link>
          </Button>
        </div>
        <small>
          Повторная попытка использует тот же демонстрационный вариант.
        </small>
        {showPlan && (
          <div id="math-personal-plan" className="math-personal-plan">
            <h3>План по результатам этой попытки</h3>
            <p>
              Это рекомендации по отмеченным темам, а не оценка официальной
              готовности к ОРТ.
            </p>
            <ol>
              {(weak.length ? weak : data.topics).slice(0, 4).map((topic) => (
                <li key={topic.topic}>
                  <strong>{topicNames[topic.topic] ?? topic.topic}.</strong>{' '}
                  Разбери задания этой темы ниже, повтори определения и реши
                  несколько новых задач.{' '}
                  {topic.skipped > 0 && 'Начни с пропущенных заданий.'}
                </li>
              ))}
            </ol>
            <a className="text-link" href="https://www.mental.kg/ru/subjects">
              Выбрать обучение в mental
            </a>
          </div>
        )}
      </section>
      <section className="math-review">
        <h2>Разбор заданий</h2>
        <div
          className="math-review-filters"
          role="group"
          aria-label="Фильтр разбора"
        >
          {(['all', 'correct', 'wrong', 'skipped'] as const).map((value) => (
            <Button
              key={value}
              variant={filter === value ? 'default' : 'outline'}
              aria-pressed={filter === value}
              onClick={() => {
                setFilter(value);
              }}
            >
              {value === 'all'
                ? 'Все 30'
                : `${labels[value]} ${String(value === 'correct' ? data.correctCount : value === 'wrong' ? data.wrongCount : data.skippedCount)}`}
            </Button>
          ))}
        </div>
        {questions.isPending ? (
          <LoadingState text="Загружаем условия для разбора…" />
        ) : questions.isError ? (
          <ErrorState
            error={questions.error}
            onRetry={() => {
              void questions.refetch();
            }}
          />
        ) : (
          data.questions
            .filter((item) => filter === 'all' || item.outcome === filter)
            .map((item, index) => {
              const question = questions.data.find(
                (q) => q.id === item.questionId,
              );
              return (
                <Accordion
                  key={item.questionId}
                  title={
                    <span className="math-review-title">
                      <span>
                        Задание {question?.order ?? index + 1} ·{' '}
                        {topicNames[item.topic] ?? item.topic}
                      </span>
                      <Badge
                        tone={
                          item.outcome === 'correct'
                            ? 'success'
                            : item.outcome === 'wrong'
                              ? 'error'
                              : 'neutral'
                        }
                      >
                        {labels[item.outcome]}
                      </Badge>
                    </span>
                  }
                >
                  {question && <ComparisonCard question={question} />}
                  <dl className="math-review-answers">
                    <div>
                      <dt>Твой ответ</dt>
                      <dd>{answerLabel(item.selectedOption)}</dd>
                    </div>
                    <div>
                      <dt>Правильный ответ</dt>
                      <dd>{answerLabel(item.correctOption)}</dd>
                    </div>
                  </dl>
                  <Alert
                    variant={item.outcome === 'correct' ? 'success' : 'warning'}
                    role="note"
                    title="Объяснение"
                  >
                    {item.explanationRu}
                  </Alert>
                </Accordion>
              );
            })
        )}
        {filter !== 'all' &&
          !data.questions.some((item) => item.outcome === filter) && (
            <p className="math-empty-review">
              В этой категории нет заданий. Выбери другой фильтр.
            </p>
          )}
      </section>
    </div>
  );
}
