import { useState } from 'react';
import { ArrowRight, Check, LockKeyhole, Play, BookOpen } from 'lucide-react';

import {
  Accordion,
  Alert,
  Badge,
  Button,
  Checkbox,
  ChoiceCard,
  ConfirmDialog,
  CourseCard,
  Dropdown,
  EmptyState,
  Progress,
  ProgressCard,
  StepList,
  Radio,
  Skeleton,
  TextField,
  MathExpression,
} from '@/shared/ui';

interface ExampleLesson {
  id: string;
  title: string;
  duration: string;
  kind: 'video' | 'reading' | 'quiz';
  status: 'available' | 'completed' | 'locked';
}
const initialLessons: ExampleLesson[] = [
  {
    id: 'intro',
    title: 'Как работать с процентами',
    duration: '04:20',
    kind: 'video',
    status: 'completed',
  },
  {
    id: 'practice',
    title: 'Процент от числа',
    duration: '06:15',
    kind: 'reading',
    status: 'available',
  },
  {
    id: 'quiz',
    title: 'Проверьте себя',
    duration: '5 вопросов',
    kind: 'quiz',
    status: 'locked',
  },
];

export function ComponentLibraryPage() {
  const [formulaIndex, setFormulaIndex] = useState(0);
  const formulas = [
    String.raw`\frac{-b \pm \sqrt{b^2-4ac}}{2a}`,
    String.raw`\sum_{k=1}^{n} k = \frac{n(n+1)}{2}`,
    String.raw`\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}`,
    String.raw`(a+b)^2 = a^2 + 2ab + b^2`,
  ];
  const [subject, setSubject] = useState('math');
  const [level, setLevel] = useState('');
  const [practice, setPractice] = useState('');
  const [choice, setChoice] = useState('b');
  const [reviewed, setReviewed] = useState(false);
  const [selectedTopics, setSelectedTopics] = useState(['math']);
  const [notice, setNotice] = useState(true);
  const [name, setName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [lessons, setLessons] = useState(initialLessons);
  const [currentId, setCurrentId] = useState('practice');
  const [loading, setLoading] = useState(false);
  const completed = lessons.filter(
    (lesson) => lesson.status === 'completed',
  ).length;
  const currentLesson = lessons.find((lesson) => lesson.id === currentId);
  const topics = [
    { id: 'math', label: 'Математика' },
    { id: 'reading', label: 'Чтение и понимание' },
  ];
  return (
    <div className="component-library">
      <header className="catalog-header">
        <h1>Компоненты mental</h1>
        <p>
          Интерактивная библиотека для сборки экзаменов и обучения. Примеры
          работают локально и не меняют данные ученика.
        </p>
      </header>
      <nav className="catalog-nav" aria-label="Разделы библиотеки">
        <a className="text-link" href="#foundations">
          Основы системы
        </a>
        <a className="text-link" href="#selection">
          Выбор и ответы
        </a>
        <a className="text-link" href="#alerts">
          Уведомления
        </a>
        <a className="text-link" href="#dropdown">
          Выпадающие списки
        </a>
        <a className="text-link" href="#forms">
          Формы
        </a>
        <a className="text-link" href="#math">
          Формулы
        </a>
        <a className="text-link" href="#learning">
          Обучение
        </a>
        <a className="text-link" href="#states">
          Состояния
        </a>
      </nav>

      <section id="foundations" className="catalog-section">
        <h2>Основы системы</h2>
        <p>
          Google Sans для текста, действий и заголовков. Голубой обозначает
          основное действие и выбор, розовый привлекает внимание. Скругления:
          12px у карточек, 8px у кнопок, полей и вариантов.
        </p>
        <dl className="foundation-grid">
          <div>
            <div className="foundation-color foundation-color-ink" />
            <dt>Действие</dt>
            <dd>#0593C6 · тёмный текст</dd>
          </div>
          <div>
            <div className="foundation-color foundation-color-selection" />
            <dt>Выбор</dt>
            <dd>#00668B · светлая подложка #E9F7FC</dd>
          </div>
          <div>
            <div className="foundation-color foundation-color-progress" />
            <dt>Прогресс</dt>
            <dd>#0593C6 · трек #F6F6F6</dd>
          </div>
          <div>
            <div className="foundation-color foundation-color-surface" />
            <dt>Учебная область</dt>
            <dd>#FCFFFF · белые карточки</dd>
          </div>
        </dl>
      </section>

      <section id="selection" className="catalog-section">
        <h2>Выбор и ответы</h2>
        <p>
          Один вариант — radio. Несколько вариантов — checkbox. Состояние
          проверки показывается только после получения результата.
        </p>
        <div className="catalog-columns">
          <div className="catalog-stack">
            <fieldset className="catalog-options">
              <legend>Темы для повторения</legend>
              <label className="control-label">
                <Checkbox
                  checked={selectedTopics.length === topics.length}
                  indeterminate={
                    selectedTopics.length > 0 &&
                    selectedTopics.length < topics.length
                  }
                  onChange={(event) => {
                    setSelectedTopics(
                      event.target.checked
                        ? topics.map((topic) => topic.id)
                        : [],
                    );
                  }}
                />
                Все темы
              </label>
              {topics.map((topic) => (
                <label className="control-label" key={topic.id}>
                  <Checkbox
                    name="topics"
                    value={topic.id}
                    checked={selectedTopics.includes(topic.id)}
                    onChange={(event) => {
                      setSelectedTopics(
                        event.target.checked
                          ? [...selectedTopics, topic.id]
                          : selectedTopics.filter((id) => id !== topic.id),
                      );
                    }}
                  />
                  {topic.label}
                </label>
              ))}
              <label className="control-label">
                <Checkbox disabled defaultChecked />
                Архивная тема · недоступна
              </label>
              <label className="control-label">
                <Checkbox
                  aria-invalid="true"
                  aria-describedby="example-checkbox-error"
                />
                Согласие не получено
              </label>
              <p id="example-checkbox-error" className="field-error">
                Пример состояния ошибки.
              </p>
            </fieldset>
            <fieldset className="catalog-options">
              <legend>Темп обучения</legend>
              <label className="control-label">
                <Radio name="pace" value="steady" defaultChecked />
                15 минут в день
              </label>
              <label className="control-label">
                <Radio name="pace" value="intensive" />
                30 минут в день
              </label>
              <label className="control-label">
                <Radio name="pace" value="unavailable" disabled />
                Занятия с наставником · недоступны
              </label>
            </fieldset>
          </div>
          <div className="catalog-stack">
            <fieldset className="catalog-options" disabled={reviewed}>
              <legend>Сколько будет 25% от 80?</legend>
              {[
                { id: 'a', label: '15' },
                { id: 'b', label: '20' },
                { id: 'c', label: '25' },
              ].map((option, index) => (
                <ChoiceCard
                  key={option.id}
                  name="example-answer"
                  value={option.id}
                  checked={choice === option.id}
                  onChange={() => {
                    setChoice(option.id);
                  }}
                  label={option.label}
                  marker={String.fromCharCode(1040 + index)}
                  {...(reviewed && (option.id === 'b' || option.id === choice)
                    ? {
                        feedback:
                          option.id === 'b'
                            ? ('correct' as const)
                            : ('incorrect' as const),
                      }
                    : {})}
                />
              ))}
            </fieldset>
            {reviewed && (
              <Alert
                variant={choice === 'b' ? 'success' : 'error'}
                title={choice === 'b' ? 'Верно' : 'Попробуйте ещё раз'}
              >
                25% — это четверть числа: 80 ÷ 4 = 20.
              </Alert>
            )}
            <Button
              variant={reviewed ? 'outline' : 'default'}
              onClick={() => {
                setReviewed(!reviewed);
              }}
            >
              {reviewed ? 'Ответить снова' : 'Проверить ответ'}
            </Button>
            <fieldset className="catalog-options">
              <legend>Несколько ответов</legend>
              <ChoiceCard
                type="checkbox"
                name="materials"
                value="notes"
                label="Конспект"
                description="Краткие определения и формулы"
              />
              <ChoiceCard
                type="checkbox"
                name="materials"
                value="practice"
                label="Практика"
                description="Дополнительные задания по теме"
              />
            </fieldset>
          </div>
        </div>
      </section>

      <section id="alerts" className="catalog-section">
        <h2>Уведомления</h2>
        <p>
          Ошибка требует действия, предупреждение объясняет ограничение, успех
          подтверждает результат. Важные сообщения остаются на экране.
        </p>
        <div className="catalog-columns">
          <div className="catalog-stack">
            <Alert
              variant="error"
              role="note"
              title="Ответ не сохранён"
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setNotice(true);
                  }}
                >
                  Повторить в примере
                </Button>
              }
            >
              Проверьте соединение и попробуйте ещё раз.
            </Alert>
            <Alert variant="warning" role="note" title="Осталось 5 минут">
              Завершите текущий вопрос или вернитесь к пропущенным.
            </Alert>
          </div>
          <div className="catalog-stack">
            {notice ? (
              <Alert
                variant="success"
                title="Пример сохранён"
                onDismiss={() => {
                  setNotice(false);
                }}
              >
                Можно продолжить работу.
              </Alert>
            ) : (
              <Button
                variant="outline"
                onClick={() => {
                  setNotice(true);
                }}
              >
                Показать сообщение об успехе
              </Button>
            )}
            <Alert variant="info" role="note" title="Можно вернуться к вопросу">
              Ваш выбор сохранится при переходе к следующему заданию.
            </Alert>
          </div>
        </div>
      </section>

      <section id="dropdown" className="catalog-section">
        <h2>Выпадающие списки</h2>
        <p>
          Выберите предмет. Стрелки перемещают фокус, Enter подтверждает выбор,
          Escape закрывает список. Можно начать печатать название.
        </p>
        <div className="catalog-columns">
          <div className="catalog-stack">
            <Dropdown
              label="Предмет"
              icon={<BookOpen />}
              value={subject}
              onValueChange={setSubject}
              hint="Выбор в этом примере не влияет на ваш учебный план."
              options={[
                {
                  value: 'math',
                  label: 'Математика',
                  description: 'Числа, формулы и логика',
                },
                {
                  value: 'reading',
                  label: 'Чтение и понимание',
                  description: 'Тексты и работа с информацией',
                },
                {
                  value: 'grammar',
                  label: 'Практическая грамматика',
                  description: 'Правила и применение',
                },
                {
                  value: 'physics',
                  label: 'Физика',
                  description: 'Скоро в примере',
                  disabled: true,
                },
              ]}
            />
            <Dropdown
              label="Уровень подготовки"
              value={level}
              onValueChange={setLevel}
              placeholder="Выберите свой уровень"
              required
              {...(!level
                ? { error: 'Выберите уровень, чтобы продолжить.' }
                : {})}
              options={[
                { value: 'start', label: 'Начинаю с основ' },
                { value: 'practice', label: 'Закрепляю знания' },
                { value: 'exam', label: 'Готовлюсь к экзамену' },
              ]}
            />
          </div>
          <div className="catalog-stack">
            <Dropdown
              label="Номер задания"
              value={practice}
              onValueChange={setPractice}
              placeholder="Перейти к заданию"
              hint="Пример длинного списка с прокруткой."
              options={Array.from({ length: 30 }, (_, i) => ({
                value: String(i + 1),
                label: `Задание ${String(i + 1)}`,
              }))}
            />
            <Dropdown
              label="Учебная группа"
              value=""
              onValueChange={setPractice}
              placeholder="Пока не назначена"
              disabled
              options={[{ value: 'demo', label: 'Демонстрационная группа' }]}
            />
            <Dropdown
              label="Доступные занятия"
              value=""
              onValueChange={setPractice}
              options={[]}
            />
          </div>
        </div>
      </section>

      <section id="forms" className="catalog-section">
        <h2>Формы и действия</h2>
        <p>
          Подпись, подсказка и ошибка связаны с полем. Нажмите «Проверить
          форму», чтобы увидеть валидацию.
        </p>
        <div className="catalog-columns">
          <form
            className="catalog-stack"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setSubmitted(true);
            }}
          >
            <TextField
              label="Имя ученика"
              name="student-name"
              autoComplete="given-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setSubmitted(false);
              }}
              hint="Так к вам будут обращаться на платформе."
              required
              {...(submitted && !name.trim()
                ? { error: 'Введите имя ученика.' }
                : {})}
            />
            <TextField
              label="Учебная группа"
              value="Пока не назначена"
              disabled
            />
            <Button type="submit">Проверить форму</Button>
            {submitted && name.trim() && (
              <Alert variant="success" title="Форма заполнена">
                Демонстрационная проверка выполнена. Данные никуда не
                отправлены.
              </Alert>
            )}
          </form>
          <div className="catalog-stack">
            <h3>Кнопки</h3>
            <div className="catalog-actions">
              <Button>
                Продолжить
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
              <Button variant="outline">Назад</Button>
              <Button variant="ghost">Отмена</Button>
              <Button disabled>Недоступно</Button>
            </div>
            <ConfirmDialog
              disabled={false}
              trigger="Сбросить пример формы"
              title="Сбросить введённое имя?"
              description="Изменится только пример в библиотеке компонентов."
              confirmLabel="Сбросить"
              cancelLabel="Отмена"
              onConfirm={() => {
                setName('');
                setSubmitted(false);
              }}
            />
            <h3>Метки</h3>
            <div className="catalog-actions">
              <Badge>Черновик</Badge>
              <Badge tone="info">Текущий</Badge>
              <Badge tone="success">Завершён</Badge>
              <Badge tone="warning">Ожидает</Badge>
              <Badge tone="error">Ошибка</Badge>
              <Badge tone="accent">Бесплатно</Badge>
            </div>
          </div>
        </div>
      </section>

      <section id="math" className="catalog-section">
        <h2>Формулы и вычисления</h2>
        <p>
          Дроби, корни, суммы и матрицы. Короткие выражения остаются в строке,
          большие формулы занимают отдельную область.
        </p>
        <div className="catalog-math-preview">
          <MathExpression
            format="latex"
            value={formulas[formulaIndex] ?? ''}
            displayMode
          />
        </div>
        <div className="catalog-actions">
          <Button
            variant="outline"
            onClick={() => {
              setFormulaIndex((current) => (current + 1) % formulas.length);
            }}
          >
            Следующая формула <ArrowRight size={16} aria-hidden="true" />
          </Button>
          <span className="muted-text" role="status">
            Пример {formulaIndex + 1} из {formulas.length}
          </span>
        </div>
        <p>
          В строке:{' '}
          <MathExpression
            format="latex"
            value={String.raw`\frac{1}{2} + \frac{1}{4} = \frac{3}{4}`}
          />
          .
        </p>
      </section>

      <section id="learning" className="catalog-section">
        <h2>Курс и программа</h2>
        <p>
          Пример программы: выберите урок и отметьте его пройденным. Завершение
          материала открывает следующий шаг. Это демонстрация компонентов, а не
          подключённый учебный курс.
        </p>
        <CourseCard
          className="catalog-course"
          title="Проценты без сложностей"
          description="Карточка курса с математическим примером, метаданными и действием."
          meta={
            <>
              <span>3 урока</span>
              <span>15 минут</span>
              <Badge tone="info">Пример</Badge>
            </>
          }
          preview={
            <MathExpression value={'25\\% \\cdot 80 = 20'} format="latex" />
          }
          action={
            <Button
              onClick={() => {
                setLessons(initialLessons);
                setCurrentId('practice');
              }}
            >
              Открыть пример курса
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          }
        />
        <div className="catalog-columns">
          <ProgressCard
            title="Проценты без сложностей"
            description="Разбираем процент от числа на коротких примерах и закрепляем в тесте."
            meta="15 минут"
            badge={
              <Badge
                tone={completed === lessons.length ? 'success' : 'neutral'}
              >
                {completed === lessons.length ? 'Пройден' : 'В процессе'}
              </Badge>
            }
            progress={{
              value: completed,
              max: lessons.length,
              label: 'Пройдено уроков',
              summary: `${String(completed)} из ${String(lessons.length)}`,
            }}
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setLessons(initialLessons);
                  setCurrentId('practice');
                }}
              >
                Начать пример заново
              </Button>
            }
          />
          <div className="catalog-stack">
            <Accordion title="Проценты и доли" open>
              <StepList
                items={lessons.map((lesson) => ({
                  id: lesson.id,
                  title: lesson.title,
                  meta: lesson.duration,
                  disabled: lesson.status === 'locked',
                  description: `${{ video: 'Видео', reading: 'Материал', quiz: 'Тест' }[lesson.kind]} · ${lesson.status === 'completed' ? 'Пройден' : lesson.status === 'locked' ? 'Недоступен' : lesson.id === currentId ? 'Текущий урок' : 'Доступен'}`,
                  icon:
                    lesson.status === 'locked' ? (
                      <LockKeyhole size={19} />
                    ) : lesson.status === 'completed' ? (
                      <Check size={19} />
                    ) : (
                      <Play size={19} />
                    ),
                }))}
                currentId={currentId}
                onSelect={setCurrentId}
              />
            </Accordion>
            <p className="muted-text">Выбран урок: {currentLesson?.title}</p>
            <Button
              disabled={currentLesson?.status === 'completed'}
              onClick={() => {
                setLessons(
                  lessons.map((lesson) =>
                    lesson.id === currentId
                      ? { ...lesson, status: 'completed' }
                      : lesson.status === 'locked'
                        ? { ...lesson, status: 'available' }
                        : lesson,
                  ),
                );
              }}
            >
              Отметить урок пройденным
            </Button>
            <Accordion title="Как считается прогресс?">
              <p>
                Прогресс — доля завершённых уроков. В приложении подтверждение
                завершения и доступ к урокам определяет сервер.
              </p>
            </Accordion>
          </div>
        </div>
      </section>

      <section id="states" className="catalog-section">
        <h2>Прогресс и состояния</h2>
        <p>
          Загрузка и отсутствие данных различаются. Skeleton не заменяет подпись
          для скринридера.
        </p>
        <div className="catalog-columns">
          <div>
            <h3>Учебный план</h3>
            <p className="progress-copy">
              {completed} из {lessons.length} уроков
            </p>
            <Progress
              label="Прогресс учебного плана"
              value={completed}
              max={lessons.length}
            />
            <Button
              variant="outline"
              onClick={() => {
                setLoading(!loading);
              }}
            >
              {loading ? 'Показать пустое состояние' : 'Показать загрузку'}
            </Button>
          </div>
          {loading ? (
            <div aria-busy="true" className="catalog-stack">
              <p role="status">Загружаем материалы…</p>
              <Skeleton className="h-8 w-3/4" />
              <Skeleton />
              <Skeleton className="w-2/3" />
            </div>
          ) : (
            <EmptyState
              title="Материалов пока нет"
              description="Когда к уроку добавят конспекты и задания, они появятся здесь."
            />
          )}
        </div>
      </section>
    </div>
  );
}
