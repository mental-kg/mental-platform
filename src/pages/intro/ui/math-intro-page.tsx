import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, Clock3, ListChecks } from 'lucide-react';
import { mathExamOptions } from '@/entities/exam';
import { mathActiveAttemptOptions } from '@/entities/exam-attempt';
import {
  ComparisonCard,
  comparisonExampleOptions,
  comparisonOptions,
  exampleExplanationOptions,
} from '@/entities/question';
import { StartExam } from '@/features/take-exam';
import { Badge, Button, ErrorState, LoadingState } from '@/shared/ui';

export function MathIntroPage() {
  const exam = useQuery(mathExamOptions());
  const active = useQuery(mathActiveAttemptOptions());
  const example = useQuery(comparisonExampleOptions());
  const [showExplanation, setShowExplanation] = useState(false);
  const explanation = useQuery(exampleExplanationOptions(showExplanation));
  const navigate = useNavigate();
  if (exam.isPending)
    return <LoadingState text="Загружаем математический пробник…" />;
  if (exam.isError)
    return (
      <ErrorState
        error={exam.error}
        onRetry={() => {
          void exam.refetch();
        }}
      />
    );
  return (
    <div className="math-intro">
      <Link to="/probniki" className="math-back-link">
        <ArrowLeft size={16} aria-hidden="true" />
        Все пробные экзамены
      </Link>
      <header className="math-intro-heading">
        <h1>
          Проверь свои знания
          <br className="desktop-break" /> по математике ОРТ
        </h1>
        <p>
          30 заданий на сравнение величин за 30 минут. Узнай, какие темы уже
          получаются, а какие стоит подтянуть.
        </p>
      </header>
      <div className="math-intro-layout">
        <div className="math-intro-body">
          <section className="math-example" aria-label="Пример задания">
            <div className="math-section-title">
              <h2>Две колонки. Один ответ.</h2>
              <Badge>Пример</Badge>
            </div>
            <p className="muted-text">
              Сравни величины с учётом общего условия.
            </p>
            {example.isPending ? (
              <LoadingState text="Загружаем пример…" />
            ) : example.isError ? (
              <ErrorState
                error={example.error}
                onRetry={() => {
                  void example.refetch();
                }}
              />
            ) : (
              <ComparisonCard question={example.data} />
            )}
            <Button
              variant="outline"
              aria-expanded={showExplanation}
              aria-controls="math-example-explanation"
              onClick={() => {
                setShowExplanation(!showExplanation);
              }}
            >
              {showExplanation ? 'Скрыть объяснение' : 'Как это работает'}
            </Button>
            {showExplanation && (
              <div
                id="math-example-explanation"
                className="math-example-explanation"
              >
                {explanation.isPending ? (
                  <p role="status">Загружаем объяснение…</p>
                ) : explanation.isError ? (
                  <ErrorState
                    error={explanation.error}
                    onRetry={() => {
                      void explanation.refetch();
                    }}
                  />
                ) : (
                  <p>{explanation.data.explanation} Здесь нужно выбрать Б.</p>
                )}
              </div>
            )}
          </section>
          <section className="math-rules">
            <h2>Как отвечать</h2>
            <ol>
              {comparisonOptions.map((option) => (
                <li key={option.id}>
                  <span className="math-option-key">{option.letter}</span>
                  <span>{option.text}</span>
                </li>
              ))}
            </ol>
            <p>
              <strong>Г — не «не знаю».</strong> Выбирай этот ответ, когда
              данных математически недостаточно для однозначного сравнения.
            </p>
          </section>
        </div>
        <aside className="math-start-panel">
          <div className="math-start-title">
            <h2>Математика · часть I</h2>
            <Badge tone="accent">Бесплатно</Badge>
          </div>
          <div className="math-start-facts">
            <span>
              <ListChecks size={18} aria-hidden="true" />
              30 вопросов
            </span>
            <span>
              <Clock3 size={18} aria-hidden="true" />
              30 минут
            </span>
          </div>
          <ul>
            <li>Приготовь бумагу и ручку. Калькулятор не понадобится.</li>
            <li>Каждый ответ можно исправить только один раз.</li>
            <li>Пропускай сложные задания и отмечай их, чтобы вернуться.</li>
            <li>Таймер начнётся после нажатия кнопки и создания попытки.</li>
          </ul>
          {active.isPending ? (
            <LoadingState text="Проверяем незавершённую попытку…" />
          ) : active.isError ? (
            <ErrorState
              error={active.error}
              onRetry={() => {
                void active.refetch();
              }}
            />
          ) : active.data.attemptId ? (
            <div className="resume-block">
              <p>У тебя есть незавершённая попытка. Таймер продолжает идти.</p>
              <Button asChild>
                <Link
                  to="/exam/math/$attemptId"
                  params={{ attemptId: active.data.attemptId }}
                >
                  Продолжить тест
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : (
            <StartExam
              kind="math"
              onStarted={(attemptId) => {
                void navigate({
                  to: '/exam/math/$attemptId',
                  params: { attemptId },
                });
              }}
            />
          )}
          <p className="math-storage-note">
            Ответы сохраняются автоматически. Не очищай данные браузера:
            локальная копия и доступ к анонимной попытке могут исчезнуть.
          </p>
        </aside>
      </div>
    </div>
  );
}
