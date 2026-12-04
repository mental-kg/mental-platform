import { useEffect, useRef, useState } from 'react';
import { track } from '@/shared/lib/analytics';
import { SaveButton } from '@/features/save-item';
import {
  StreakCelebration,
  refreshStreak,
  useStreakCelebration,
} from '@/features/streak';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  checkLessonExample,
  completeLesson,
  lessonOptions,
} from '../api/lesson';
import type { Lesson } from '../model/schema';
import {
  learningHistoryOptions,
  learningProgressOptions,
} from '@/entities/learning';
import { errorMessage } from '@/shared/api';
import {
  Alert,
  Button,
  ErrorState,
  LoadingState,
  MathText,
  QuestionVisuals,
  Radio,
  TextField,
} from '@/shared/ui';
import './course-learning.css';
import { optionsGridClass } from '@/shared/lib/options-grid';

export function CourseLearningPage({ lessonId }: { lessonId: string }) {
  const query = useQuery(lessonOptions(lessonId));
  useEffect(() => {
    if (query.data) document.title = `${query.data.title} · mental`;
  }, [query.data]);
  if (query.isPending) return <LoadingState text="Загружаем занятие…" />;
  if (query.isError)
    return (
      <ErrorState
        title="Не удалось открыть занятие"
        error={query.error}
        onRetry={() => void query.refetch()}
        recovery={<Link to="/library">Библиотека</Link>}
      />
    );
  return <LessonContent lesson={query.data} />;
}

function LessonContent({ lesson }: { lesson: Lesson }) {
  const opened = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (opened.current === lesson.id) return;
    opened.current = lesson.id;
    track('lesson_start', { item_id: lesson.id });
  }, [lesson.id]);
  const client = useQueryClient();
  const navigate = useNavigate();
  const celebration = useStreakCelebration();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const submission = useMutation({
    mutationFn: () =>
      completeLesson(lesson.id, answers, new AbortController().signal),
    onSuccess: async (result) => {
      if (result.completed) track('lesson_finish', { item_id: lesson.id });
      refreshStreak(client);
      await Promise.all([
        client.invalidateQueries({
          queryKey: learningHistoryOptions().queryKey,
        }),
        client.invalidateQueries({
          queryKey: learningProgressOptions().queryKey,
        }),
      ]);
    },
    retry: false,
  });
  const question = lesson.questions[step];
  const passage = lesson.passages.find(
    (item) => item.id === question?.passageId,
  );
  const last = step === lesson.questions.length - 1;
  const courseLink = <Link to="/library">К библиотеке</Link>;

  return (
    <main id="platform-main" className="course-lesson">
      {!submission.data?.completed && courseLink}
      <header className="course-lesson__heading">
        <h1>{lesson.title}</h1>
        <SaveButton kind="lesson" id={lesson.id} labeled />
      </header>
      {lesson.concept && (
        <p>
          <MathText text={lesson.concept} />
        </p>
      )}
      {lesson.example && (
        <section>
          <h2>Пример решения</h2>
          <p>
            <MathText text={lesson.example.problem} />
          </p>
          <ol>
            {lesson.example.steps.map((item, index) => (
              <li key={index}>
                <MathText text={item} />
              </li>
            ))}
          </ol>
          <p>
            <strong>Ответ</strong> <MathText text={lesson.example.answer} />
          </p>
        </section>
      )}
      {lesson.pitfall && (
        <p>
          <MathText text={lesson.pitfall} />
        </p>
      )}
      {lesson.try && <TryExample lessonId={lesson.id} example={lesson.try} />}
      {submission.data?.completed ? (
        <section>
          <div role="status">
            <h2>Занятие завершено</h2>
            <p>
              {submission.data.correct} из {submission.data.total} верно
            </p>
          </div>
          {submission.data.explanations.length > 0 && (
            <details>
              <summary>Разбор ответов</summary>
              <ol>
                {submission.data.explanations.map((item) => {
                  const answered = lesson.questions.find(
                    ({ id }) => id === item.questionId,
                  );
                  return (
                    <li key={item.questionId}>
                      {answered && (
                        <p>
                          <MathText text={answered.stem} />
                        </p>
                      )}
                      <MathText text={item.explanation} />
                    </li>
                  );
                })}
              </ol>
            </details>
          )}
          <div className="course-lesson__actions">
            <Button
              onClick={() => {
                celebration.continueAfterResult(submission.data.streak, () => {
                  void navigate({
                    to: '/library',
                  });
                });
              }}
            >
              К библиотеке
            </Button>
          </div>
        </section>
      ) : question ? (
        <section key={question.id} aria-labelledby="course-lesson-question">
          <h2 id="course-lesson-question">
            Вопрос {step + 1} из {lesson.questions.length}
          </h2>
          {passage && (
            <article>
              <h3>{passage.title}</h3>
              {passage.paragraphs?.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
              {[passage.textA, passage.textB].map(
                (part, index) =>
                  part && (
                    <div key={index}>
                      <h4>{part.title}</h4>
                      {part.paragraphs.map((paragraph, paragraphIndex) => (
                        <p key={paragraphIndex}>{paragraph}</p>
                      ))}
                    </div>
                  ),
              )}
              {passage.attribution && <p>{passage.attribution}</p>}
            </article>
          )}
          <p id="course-lesson-stem">
            <MathText text={question.stem} />
          </p>
          <QuestionVisuals figure={question.figure} />
          {question.columnA && (
            <p>
              Колонка А <MathText text={question.columnA} />
            </p>
          )}
          {question.columnB && (
            <p>
              Колонка Б <MathText text={question.columnB} />
            </p>
          )}
          {question.answerKind === 'input' ? (
            <TextField
              label="Ваш ответ"
              value={answers[question.id] ?? ''}
              disabled={submission.isPending}
              onChange={(event) => {
                setAnswers({ ...answers, [question.id]: event.target.value });
              }}
            />
          ) : (
            <fieldset
              className={optionsGridClass(question.options)}
              aria-labelledby="course-lesson-stem"
              disabled={submission.isPending}
            >
              {question.options.map((option) => (
                <label className="choice-card" key={option.id}>
                  <Radio
                    name={question.id}
                    value={option.id}
                    checked={answers[question.id] === option.id}
                    onChange={() => {
                      setAnswers({ ...answers, [question.id]: option.id });
                    }}
                  />
                  <MathText text={option.text} />
                </label>
              ))}
            </fieldset>
          )}
          {(submission.isError || submission.data?.completed === false) && (
            <Alert variant="error" title="Не удалось сохранить ответы">
              {submission.isError
                ? errorMessage(submission.error)
                : 'Попробуйте отправить ответы ещё раз.'}
            </Alert>
          )}
          <div className="course-lesson__actions">
            {step > 0 && (
              <Button
                variant="outline"
                disabled={submission.isPending}
                onClick={() => {
                  setStep(step - 1);
                }}
              >
                Назад
              </Button>
            )}
            <Button
              disabled={!answers[question.id]?.trim()}
              loading={submission.isPending}
              onClick={() => {
                if (last) submission.mutate();
                else setStep(step + 1);
              }}
            >
              {last ? 'Отправить ответы' : 'Следующий вопрос'}
            </Button>
          </div>
        </section>
      ) : (
        <p>Задания к этому занятию пока недоступны.</p>
      )}
      {celebration.active && (
        <StreakCelebration
          change={celebration.active}
          onContinue={celebration.acknowledge}
        />
      )}
    </main>
  );
}

function TryExample({
  lessonId,
  example,
}: {
  lessonId: string;
  example: NonNullable<Lesson['try']>;
}) {
  const [value, setValue] = useState('');
  const check = useMutation({
    mutationFn: () =>
      checkLessonExample(lessonId, value.trim(), new AbortController().signal),
    retry: false,
  });
  return (
    <section>
      <h2>Попробуйте сами</h2>
      <p>
        <MathText text={example.problem} />
      </p>
      {example.hint && (
        <details>
          <summary>Подсказка</summary>
          <p>
            <MathText text={example.hint} />
          </p>
        </details>
      )}
      {example.answerFormat && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (value.trim() && !check.isPending) check.mutate();
          }}
        >
          <TextField
            label="Ответ на пример"
            value={value}
            disabled={check.isPending}
            onChange={(event) => {
              setValue(event.target.value);
              check.reset();
            }}
          />
          <Button
            type="submit"
            disabled={!value.trim()}
            loading={check.isPending}
          >
            Проверить ответ
          </Button>
        </form>
      )}
      {check.isError && <p role="alert">{errorMessage(check.error)}</p>}
      {check.data && (
        <div role="status">
          <p>{check.data.correct ? 'Верно' : 'Есть ошибка'}</p>
          <MathText text={check.data.explanation} />
          {check.data.answer && (
            <p>
              <MathText text={check.data.answer} />
            </p>
          )}
        </div>
      )}
    </section>
  );
}
