import { useEffect, useRef, useState } from 'react';
import { AnswerOption, Button, Chip, Progress, Surface } from '@/shared/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Languages,
  Lightbulb,
  ListChecks,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  useCompleteActivity,
  useLearning,
  type LearningOverview,
  type ActivityCompletion,
} from '@/entities/learning';
import './platform-learning-pages.css';

type SubjectId = LearningOverview['subjects'][number]['id'];
type ActivityKind = 'homework' | 'lesson' | 'practice';
type Activity =
  | LearningOverview['lessons'][number]
  | LearningOverview['homework'][number]
  | LearningOverview['practice'][number];
const subjectIcons = {
  math: Calculator,
  analogies: Lightbulb,
  reading: BookOpen,
  grammar: Languages,
};

function SubjectMark({ subjectId }: { subjectId: SubjectId }) {
  const Icon = subjectIcons[subjectId];
  return (
    <span
      className={`platform-learning__subject-icon platform-learning__subject-icon--${subjectId}`}
    >
      <Icon size={26} strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}

function SubjectFilters({
  subjects,
  selected,
  onChange,
}: {
  subjects: LearningOverview['subjects'];
  selected: SubjectId | 'all';
  onChange: (subjectId: SubjectId | 'all') => void;
}) {
  return (
    <div
      className="platform-learning__filters"
      role="group"
      aria-label="Фильтр по предмету"
    >
      <Chip
        selected={selected === 'all'}
        onClick={() => {
          onChange('all');
        }}
      >
        Все предметы
      </Chip>
      {subjects.map((subject) => {
        const Icon = subjectIcons[subject.id];
        return (
          <Chip
            key={subject.id}
            selected={selected === subject.id}
            onClick={() => {
              onChange(subject.id);
            }}
          >
            <Icon size={18} aria-hidden="true" />
            {subject.name}
          </Chip>
        );
      })}
    </div>
  );
}

function LearningState({
  isPending,
  onRetry,
}: {
  isPending: boolean;
  onRetry: () => void;
}) {
  return (
    <section className="platform-learning platform-learning--state">
      <Surface className="platform-learning__empty">
        <BookOpen size={34} aria-hidden="true" />
        <h1>
          {isPending ? 'Загружаем задания…' : 'Не удалось загрузить задания'}
        </h1>
        <p role={isPending ? 'status' : 'alert'}>
          {isPending
            ? 'Скоро можно будет продолжить подготовку.'
            : 'Проверьте соединение и попробуйте ещё раз.'}
        </p>
        {!isPending && <Button onClick={onRetry}>Повторить загрузку</Button>}
      </Surface>
    </section>
  );
}

function EmptyList({ onReset }: { onReset: () => void }) {
  return (
    <Surface className="platform-learning__empty">
      <ListChecks size={34} aria-hidden="true" />
      <h2>Здесь пока нет заданий</h2>
      <p>Выберите другой предмет или посмотрите все задания.</p>
      <Button variant="outline" onClick={onReset}>
        Показать все задания
      </Button>
    </Surface>
  );
}

function dueLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Без срока'
    : `До ${new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(date)}`;
}

function questionCount(count: number) {
  const lastTwo = count % 100;
  const last = count % 10;
  const noun =
    lastTwo >= 11 && lastTwo <= 14
      ? 'вопросов'
      : last === 1
        ? 'вопрос'
        : last >= 2 && last <= 4
          ? 'вопроса'
          : 'вопросов';
  return `${String(count)} ${noun}`;
}

function ActivityRunner({
  item,
  kind,
  subjectName,
  onBack,
}: {
  item: Activity;
  kind: ActivityKind;
  subjectName: string;
  onBack: () => void;
}) {
  const completion = useCompleteActivity();
  const [started, setStarted] = useState(kind !== 'lesson');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ActivityCompletion | null>(null);
  const submitting = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = item.questions[currentIndex];
  const answerCount = item.questions.filter(
    (entry) => answers[entry.id],
  ).length;
  const isLast = currentIndex === item.questions.length - 1;
  useEffect(() => {
    heading.current?.focus();
  }, [currentIndex, started, result]);

  async function submit() {
    if (submitting.current || answerCount !== item.questions.length) return;
    submitting.current = true;
    try {
      setResult(
        await completion.mutateAsync({ kind, itemId: item.id, answers }),
      );
    } catch {
      /* The mutation exposes its error for an explicit retry with the same answers. */
    } finally {
      submitting.current = false;
    }
  }

  function restart() {
    setAnswers({});
    setCurrentIndex(0);
    setResult(null);
    completion.reset();
  }

  return (
    <section className="platform-learning platform-learning--detail">
      <button
        className="platform-learning__back"
        type="button"
        onClick={onBack}
        disabled={completion.isPending}
      >
        <ArrowLeft size={19} aria-hidden="true" />
        {kind === 'homework'
          ? 'К домашним заданиям'
          : kind === 'lesson'
            ? 'К темам'
            : 'К практике'}
      </button>
      <div className="platform-learning__detail-heading">
        <SubjectMark subjectId={item.subjectId} />
        <div>
          <span className="platform-learning__eyebrow">{subjectName}</span>
          <h1>{item.title}</h1>
        </div>
      </div>
      {result ? (
        <>
          <Surface className="platform-learning__result" role="status">
            <span className="platform-learning__result-icon">
              <CheckCircle2 size={36} aria-hidden="true" />
            </span>
            <span className="platform-learning__eyebrow">Ответы проверены</span>
            <h2 ref={heading} tabIndex={-1}>
              {result.correct} из {result.total} верно
            </h2>
            <p>
              {result.completed
                ? 'Задание выполнено. Посмотрите разбор, чтобы закрепить тему.'
                : 'Попытка записана. Разберите ответы и попробуйте ещё раз.'}
            </p>
            <div className="platform-learning__result-actions">
              <Button onClick={onBack}>Продолжить подготовку</Button>
              <Button variant="outline" onClick={restart}>
                <RotateCcw size={17} aria-hidden="true" />
                Решить ещё раз
              </Button>
            </div>
          </Surface>
          <div className="platform-learning__review">
            <h2>Разбор ответов</h2>
            {item.questions.map((entry, index) => {
              const explanation = result.explanations.find(
                (value) => value.questionId === entry.id,
              );
              const correct =
                answers[entry.id] === explanation?.correctOptionId;
              const selectedText = entry.options.find(
                (option) => option.id === answers[entry.id],
              )?.text;
              const correctText = entry.options.find(
                (option) => option.id === explanation?.correctOptionId,
              )?.text;
              return (
                <Surface
                  className="platform-learning__review-card"
                  key={entry.id}
                >
                  <span
                    className={`platform-learning__review-status ${correct ? 'platform-learning__review-status--correct' : ''}`}
                  >
                    {correct && <Check size={17} aria-hidden="true" />}
                    {correct ? 'Верно' : 'Нужно повторить'}
                  </span>
                  <h3>
                    {index + 1}. {entry.prompt}
                  </h3>
                  <p>
                    Ваш ответ: <strong>{selectedText}</strong>
                  </p>
                  {!correct && correctText && (
                    <p>
                      Верный ответ: <strong>{correctText}</strong>
                    </p>
                  )}
                  <p className="platform-learning__explanation">
                    {explanation?.explanation ??
                      'Разбор для этого вопроса пока недоступен.'}
                  </p>
                </Surface>
              );
            })}
          </div>
        </>
      ) : !started && 'body' in item ? (
        <Surface className="platform-learning__lesson">
          <span className="platform-learning__eyebrow">
            Коротко о главном · {item.minutes} мин
          </span>
          <h2 ref={heading} tabIndex={-1}>
            Разберём тему
          </h2>
          {item.body.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
          <div className="platform-learning__lesson-check">
            <Lightbulb size={24} aria-hidden="true" />
            <p>
              Теперь закрепите материал: впереди{' '}
              {questionCount(item.questions.length)} с разбором ответов.
            </p>
          </div>
          <Button
            onClick={() => {
              setStarted(true);
            }}
          >
            Перейти к вопросам
            <ArrowRight size={18} aria-hidden="true" />
          </Button>
        </Surface>
      ) : question ? (
        <Surface className="platform-learning__question">
          <div className="platform-learning__question-top">
            <span>
              Вопрос {currentIndex + 1} из {item.questions.length}
            </span>
            <span>
              <Clock3 size={16} aria-hidden="true" />
              Около {item.minutes} мин
            </span>
          </div>
          <Progress
            value={answerCount}
            max={item.questions.length}
            label="Отвечено на вопросы"
          />
          <h2 ref={heading} tabIndex={-1}>
            {question.prompt}
          </h2>
          <fieldset className="platform-learning__answers">
            <legend className="platform-learning__sr-only">
              Выберите один ответ
            </legend>
            {question.options.map((option, index) => (
              <AnswerOption
                key={option.id}
                name={`learning-question-${question.id}`}
                value={option.id}
                checked={answers[question.id] === option.id}
                disabled={completion.isPending}
                marker={String.fromCharCode(1040 + index)}
                onChange={() => {
                  setAnswers((current) => ({
                    ...current,
                    [question.id]: option.id,
                  }));
                  completion.reset();
                }}
              >
                {option.text}
              </AnswerOption>
            ))}
          </fieldset>
          {completion.isError && (
            <p className="platform-learning__error" role="alert">
              Не удалось проверить ответы. Проверьте соединение и нажмите
              «Проверить ответы» ещё раз.
            </p>
          )}
          <div className="platform-learning__question-actions">
            <Button
              variant="outline"
              disabled={currentIndex === 0 || completion.isPending}
              onClick={() => {
                setCurrentIndex((index) => index - 1);
              }}
            >
              Назад
            </Button>
            {isLast ? (
              <Button
                disabled={answerCount !== item.questions.length}
                loading={completion.isPending}
                loadingLabel="Проверяем ответы…"
                onClick={() => void submit()}
              >
                Проверить ответы
              </Button>
            ) : (
              <Button
                disabled={!answers[question.id] || completion.isPending}
                onClick={() => {
                  setCurrentIndex((index) => index + 1);
                }}
              >
                Дальше
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
            )}
          </div>
          <p className="platform-learning__question-hint">
            Можно вернуться к любому ответу до проверки.
          </p>
        </Surface>
      ) : (
        <Surface className="platform-learning__empty">
          <h2 ref={heading} tabIndex={-1}>
            Вопросы ещё готовятся
          </h2>
          <p>Вернитесь к списку и выберите другое задание.</p>
          <Button onClick={onBack}>К списку заданий</Button>
        </Surface>
      )}
    </section>
  );
}

function LearningHeader({ kind }: { kind: ActivityKind }) {
  const content = {
    homework: {
      title: 'Домашние задания',
      description: 'Закрепляйте темы и разбирайте каждый ответ.',
      Icon: NotebookPen,
      color: 'blue',
    },
    lesson: {
      title: 'Тесты и темы',
      description: 'Изучайте темы и проверяйте себя после каждого урока.',
      Icon: BookOpen,
      color: 'purple',
    },
    practice: {
      title: 'Время потренироваться',
      description: 'Выберите короткий тест или пройдите полный пробник ОРТ.',
      Icon: Target,
      color: 'yellow',
    },
  }[kind];
  return (
    <header className="platform-learning__header">
      <div>
        <h1>{content.title}</h1>
        <p>{content.description}</p>
      </div>
      <span
        className={`platform-learning__header-art platform-learning__header-art--${content.color}`}
      >
        <content.Icon size={42} strokeWidth={1.6} aria-hidden="true" />
      </span>
    </header>
  );
}

export function PlatformHomework({
  initialItemId,
}: {
  initialItemId?: string;
}) {
  const navigate = useNavigate();
  const learning = useLearning();
  const [subject, setSubject] = useState<SubjectId | 'all'>('all');
  const [tab, setTab] = useState<'pending' | 'completed'>('pending');
  function openItem(itemId?: string) {
    void navigate({ to: '/homework', search: itemId ? { item: itemId } : {} });
  }
  const data = learning.data;
  if (!data)
    return (
      <LearningState
        isPending={learning.isPending}
        onRetry={() => void learning.refetch()}
      />
    );
  const selected = data.homework.find((item) => item.id === initialItemId);
  if (selected)
    return (
      <ActivityRunner
        key={selected.id}
        item={selected}
        kind="homework"
        subjectName={
          data.subjects.find((item) => item.id === selected.subjectId)?.name ??
          ''
        }
        onBack={() => {
          openItem();
        }}
      />
    );
  const pending = data.homework.filter((item) => !item.completed);
  const completed = data.homework.length - pending.length;
  const filtered = data.homework.filter(
    (item) =>
      (subject === 'all' || item.subjectId === subject) &&
      item.completed === (tab === 'completed'),
  );
  return (
    <section className="platform-learning">
      <LearningHeader kind="homework" />
      <SubjectFilters
        subjects={data.subjects}
        selected={subject}
        onChange={setSubject}
      />
      <div className="platform-learning__layout">
        <div>
          <div
            className="platform-learning__status-tabs"
            role="group"
            aria-label="Статус домашних заданий"
          >
            <button
              type="button"
              aria-pressed={tab === 'pending'}
              onClick={() => {
                setTab('pending');
              }}
            >
              Нужно сделать <span>{pending.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={tab === 'completed'}
              onClick={() => {
                setTab('completed');
              }}
            >
              Выполнено <span>{completed}</span>
            </button>
          </div>
          <div className="platform-learning__cards">
            {filtered.map((item) => (
              <Surface
                className="platform-learning__homework-card"
                key={item.id}
              >
                <div className="platform-learning__card-top">
                  <SubjectMark subjectId={item.subjectId} />
                  <span className="platform-learning__eyebrow">
                    {
                      data.subjects.find((entry) => entry.id === item.subjectId)
                        ?.name
                    }
                  </span>
                  <span
                    className={`platform-learning__badge ${item.completed ? 'platform-learning__badge--complete' : ''}`}
                  >
                    {item.completed ? (
                      <>
                        <Check size={14} aria-hidden="true" />
                        Выполнено
                      </>
                    ) : (
                      dueLabel(item.dueDate)
                    )}
                  </span>
                </div>
                <h2>{item.title}</h2>
                <p>{item.description}</p>
                <div className="platform-learning__card-bottom">
                  <span>
                    <Clock3 size={16} aria-hidden="true" />
                    {item.minutes} мин · {questionCount(item.questions.length)}
                  </span>
                  <Button
                    variant={item.completed ? 'outline' : 'default'}
                    onClick={() => {
                      openItem(item.id);
                    }}
                  >
                    {item.completed ? 'Повторить' : 'Сделать задание'}
                    <ArrowRight size={17} aria-hidden="true" />
                  </Button>
                </div>
              </Surface>
            ))}
            {!filtered.length && (
              <EmptyList
                onReset={() => {
                  setSubject('all');
                  setTab(pending.length ? 'pending' : 'completed');
                }}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PlatformAssignments({
  initialItemId,
}: {
  initialItemId?: string;
}) {
  const navigate = useNavigate();
  const learning = useLearning();
  const [subject, setSubject] = useState<SubjectId | 'all'>('all');
  function openItem(itemId?: string) {
    void navigate({
      to: '/assignments',
      search: itemId ? { item: itemId } : {},
    });
  }
  const data = learning.data;
  if (!data)
    return (
      <LearningState
        isPending={learning.isPending}
        onRetry={() => void learning.refetch()}
      />
    );
  const selected = data.lessons.find((item) => item.id === initialItemId);
  if (selected)
    return (
      <ActivityRunner
        key={selected.id}
        item={selected}
        kind="lesson"
        subjectName={
          data.subjects.find((item) => item.id === selected.subjectId)?.name ??
          ''
        }
        onBack={() => {
          openItem();
        }}
      />
    );
  const filtered = data.lessons.filter(
    (item) => subject === 'all' || item.subjectId === subject,
  );
  const completed = data.lessons.filter((item) => item.completed).length;
  return (
    <section className="platform-learning">
      <LearningHeader kind="lesson" />
      <SubjectFilters
        subjects={data.subjects}
        selected={subject}
        onChange={setSubject}
      />
      <div className="platform-learning__section-line">
        <h2>Выберите тему</h2>
        <span>
          {completed} из {data.lessons.length} пройдено
        </span>
      </div>
      <div className="platform-learning__lesson-grid">
        {filtered.map((item, index) => (
          <Surface className="platform-learning__lesson-card" key={item.id}>
            <div className="platform-learning__card-top">
              <SubjectMark subjectId={item.subjectId} />
              <span className="platform-learning__eyebrow">
                {
                  data.subjects.find((entry) => entry.id === item.subjectId)
                    ?.name
                }
              </span>
              {item.completed && (
                <span
                  className="platform-learning__lesson-done"
                  aria-label="Тема пройдена"
                >
                  <CheckCircle2 size={22} aria-hidden="true" />
                </span>
              )}
            </div>
            <span className="platform-learning__lesson-number">
              Тема {String(index + 1).padStart(2, '0')}
            </span>
            <h2>{item.title}</h2>
            <p>{item.summary}</p>
            <div className="platform-learning__card-bottom">
              <span>
                <Clock3 size={16} aria-hidden="true" />
                {item.minutes} мин
              </span>
              <Button
                variant="outline"
                onClick={() => {
                  openItem(item.id);
                }}
              >
                {item.completed ? 'Повторить тему' : 'Изучить тему'}
                <ArrowRight size={17} aria-hidden="true" />
              </Button>
            </div>
          </Surface>
        ))}
      </div>
      {!filtered.length && (
        <EmptyList
          onReset={() => {
            setSubject('all');
          }}
        />
      )}
    </section>
  );
}

export function PlatformPractice({
  initialItemId,
}: {
  initialItemId?: string;
}) {
  const navigate = useNavigate();
  const learning = useLearning();
  const [subject, setSubject] = useState<SubjectId | 'all'>('all');
  function openItem(itemId?: string) {
    void navigate({ to: '/practice', search: itemId ? { item: itemId } : {} });
  }
  const data = learning.data;
  if (!data)
    return (
      <LearningState
        isPending={learning.isPending}
        onRetry={() => void learning.refetch()}
      />
    );
  const selected = data.practice.find((item) => item.id === initialItemId);
  if (selected)
    return (
      <ActivityRunner
        key={selected.id}
        item={selected}
        kind="practice"
        subjectName={
          data.subjects.find((item) => item.id === selected.subjectId)?.name ??
          ''
        }
        onBack={() => {
          openItem();
        }}
      />
    );
  const filtered = data.practice.filter(
    (item) => subject === 'all' || item.subjectId === subject,
  );
  return (
    <section className="platform-learning">
      <LearningHeader kind="practice" />
      <Surface className="platform-learning__ort">
        <span className="platform-learning__ort-icon">
          <FileCheck2 size={37} strokeWidth={1.6} aria-hidden="true" />
        </span>
        <div>
          <span className="platform-learning__eyebrow">Большая репетиция</span>
          <h2>Полный пробник ОРТ</h2>
          <p>Все разделы, таймер и подробный разбор после завершения.</p>
        </div>
        <Link className="platform-learning__link-button" to="/ort">
          Начать пробник
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </Surface>
      <div className="platform-learning__section-line">
        <h2>Быстрая практика</h2>
        <span>
          <Sparkles size={16} aria-hidden="true" />
          Без ограничения времени
        </span>
      </div>
      <SubjectFilters
        subjects={data.subjects}
        selected={subject}
        onChange={setSubject}
      />
      <div className="platform-learning__lesson-grid">
        {filtered.map((item) => (
          <Surface className="platform-learning__lesson-card" key={item.id}>
            <div className="platform-learning__card-top">
              <SubjectMark subjectId={item.subjectId} />
              <span className="platform-learning__eyebrow">
                {
                  data.subjects.find((entry) => entry.id === item.subjectId)
                    ?.name
                }
              </span>
            </div>
            <h2>{item.title}</h2>
            <p>Проверьте себя и посмотрите объяснение к каждому ответу.</p>
            <div className="platform-learning__practice-meta">
              <span>
                <Clock3 size={16} aria-hidden="true" />
                {item.minutes} мин
              </span>
              <span>
                <ListChecks size={17} aria-hidden="true" />
                {questionCount(item.questions.length)}
              </span>
            </div>
            <Button
              fullWidth
              variant="outline"
              onClick={() => {
                openItem(item.id);
              }}
            >
              Начать практику
              <ArrowRight size={17} aria-hidden="true" />
            </Button>
          </Surface>
        ))}
      </div>
      {!filtered.length && (
        <EmptyList
          onReset={() => {
            setSubject('all');
          }}
        />
      )}
    </section>
  );
}
