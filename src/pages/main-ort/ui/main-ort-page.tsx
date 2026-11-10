import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useBlocker } from '@tanstack/react-router';
import { Clock3, Flag, Check, ArrowLeft, ArrowRight } from 'lucide-react';
import { useLocalOrt } from '../model/use-local-ort';
import { examProfileSchema, getExamTime, type Question } from '../model/exam';
import {
  Alert,
  Button,
  ConfirmDialog,
  Dropdown,
  LoadingState,
  Radio,
  Sheet,
  TextField,
} from '@/shared/ui';
import { MathText, QuestionContent, ReadingText } from './question-content';
import { OrtReportPage } from './ort-report-page';
import { brandLogo, brandMascot } from '@/shared/branding';
import comparisonIcon from './assets/01-comparison.svg';
import choiceIcon from './assets/02-multiple-choice.svg';
import analogyIcon from './assets/03-analogies.svg';
import readingIcon from './assets/04-reading.svg';
import grammarIcon from './assets/05-russian-grammar.svg';

const sectionIcons = [
  comparisonIcon,
  choiceIcon,
  analogyIcon,
  readingIcon,
  grammarIcon,
];

const phonePrefix = '+996 (';

function localPhoneDigits(value: string) {
  const digits = value.replace(/\D/g, '');
  const withoutCountry = digits.startsWith('996') ? digits.slice(3) : digits;
  return (
    withoutCountry.startsWith('0') ? withoutCountry.slice(1) : withoutCountry
  ).slice(0, 9);
}

function formatPhone(digits: string) {
  const area = digits.slice(0, 3);
  const first = digits.slice(3, 5);
  const second = digits.slice(5, 7);
  const third = digits.slice(7, 9);
  return `${phonePrefix}${area}${digits.length >= 3 ? ')' : ''}${first ? ` ${first}` : ''}${second ? `-${second}` : ''}${third ? `-${third}` : ''}`;
}

function phoneCaretPosition(value: string, count: number) {
  if (count === 0) return phonePrefix.length;
  let seen = 0;
  for (let index = phonePrefix.length; index < value.length; index += 1) {
    if (/\d/.test(value[index] ?? '')) seen += 1;
    if (seen === count) return index + 1;
  }
  return value.length;
}

function isCompletePhone(value: string) {
  return /^\+996 \(\d{3}\) \d{2}-\d{2}-\d{2}$/.test(value);
}

export function MainOrtPage({
  mode = 'intro',
  attemptId,
}: {
  mode?: 'intro' | 'exam' | 'result';
  attemptId?: string;
}) {
  const engine = useLocalOrt();
  const { exam, attempt, now, writable, corrupt, storageError, dispatch } =
    engine;
  const navigate = useNavigate();
  const [language, setLanguage] = useState('ru');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [school, setSchool] = useState('');
  const [region, setRegion] = useState('');
  const [profileTried, setProfileTried] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [textOpen, setTextOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const time =
    exam && attempt
      ? getExamTime(
          exam,
          attempt.startedAtEpochMs,
          now,
          attempt.sectionCompletedAt,
        )
      : null;
  const section = exam && time ? exam.sections[time.sectionIndex] : undefined;
  const questions =
    exam?.questions.filter((q) => q.sectionId === section?.id) ?? [];
  const question =
    questions.find((q) => q.id === attempt?.lastViewedQuestionId) ??
    questions[0];
  const questionId = question?.id;
  useBlocker({
    shouldBlockFn: ({ action }) =>
      mode === 'exam' &&
      attempt?.status === 'in_progress' &&
      !time?.finished &&
      (action === 'BACK' || action === 'FORWARD') &&
      !window.confirm(
        'Выйти из экзамена? Ответы останутся на устройстве, если хранилище доступно. Таймер продолжит идти.',
      ),
    enableBeforeUnload: false,
  });
  useEffect(() => {
    if (mode === 'exam') {
      heading.current?.focus({ preventScroll: true });
      heading.current?.closest('.ort-paper')?.scrollTo({ top: 0 });
      window.scrollTo({ top: 0 });
    }
  }, [questionId, mode]);
  useEffect(() => {
    const oldTitle = document.title;
    document.title =
      mode === 'intro'
        ? 'Пробный тест ОРТ | mental'
        : mode === 'exam'
          ? 'Пробный тест ОРТ · Экзамен'
          : 'Пробный тест ОРТ · Результат';
    const meta = document.createElement('meta');
    meta.name = mode === 'intro' ? 'description' : 'robots';
    meta.content =
      mode === 'intro'
        ? 'Бесплатный пробный тест: основной ОРТ, математика, аналогии, чтение и грамматика.'
        : 'noindex, nofollow';
    document.head.append(meta);
    return () => {
      document.title = oldTitle;
      meta.remove();
    };
  }, [mode]);
  useEffect(() => {
    if (!exam || !attempt || attempt.id !== attemptId || corrupt) return;
    if (
      mode === 'exam' &&
      (attempt.status === 'completed' ||
        getExamTime(
          exam,
          attempt.startedAtEpochMs,
          now,
          attempt.sectionCompletedAt,
        ).finished)
    )
      void navigate({
        to: '/ort/result/$attemptId',
        params: { attemptId: attempt.id },
        replace: true,
      });
    if (
      mode === 'result' &&
      attempt.status === 'in_progress' &&
      !getExamTime(
        exam,
        attempt.startedAtEpochMs,
        now,
        attempt.sectionCompletedAt,
      ).finished
    )
      void navigate({
        to: '/ort/exam/$attemptId',
        params: { attemptId: attempt.id },
        replace: true,
      });
  }, [exam, attempt, attemptId, mode, now, navigate, corrupt]);
  useEffect(() => {
    if (mode !== 'exam') return;
    const before = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', before);
    return () => {
      window.removeEventListener('beforeunload', before);
    };
  }, [mode]);
  if (engine.error) return <Alert variant="error" title={engine.error} />;
  if (!exam) return <LoadingState text="Загружаем 150 заданий…" />;
  const start = () => {
    const profile = examProfileSchema.safeParse(
      attempt?.profile ?? { fullName, phone, school, region },
    );
    setProfileTried(true);
    if (
      !profile.success ||
      (!attempt?.profile &&
        (!isCompletePhone(phone) || !/^\d{1,5}$/.test(school.trim())))
    )
      return;
    const a = engine.start(profile.data);
    if (a)
      void navigate({
        to: '/ort/exam/$attemptId',
        params: { attemptId: a.id },
      });
  };
  const recoverCorrupt = (
    <ConfirmDialog
      disabled={!writable}
      trigger="Сбросить повреждённый тест"
      title="Начать новый пробник?"
      description="Ответы и результат текущей попытки будут заменены. Новый экзамен займёт 3 ч 35 мин."
      confirmLabel="Начать новый тест"
      cancelLabel="Отмена"
      onConfirm={start}
    />
  );
  const notices = (
    <>
      {storageError && (
        <Alert
          variant="warning"
          title="Прогресс не получится восстановить после закрытия вкладки"
        >
          Продолжайте в этой вкладке: ответы остаются в текущем сеансе.
        </Alert>
      )}
      {!writable && (
        <Alert variant="warning" title="Попытка открыта в другой вкладке">
          Закройте другую вкладку, чтобы продолжить здесь.
        </Alert>
      )}
    </>
  );
  if (mode === 'intro')
    return (
      <div className="ort-intro">
        <header className="intro-heading">
          <h1>Пробный тест ОРТ</h1>
          <p>150 заданий. Пять разделов. 3 часа 35 минут.</p>
        </header>
        <div className="ort-intro-grid">
          <section>
            <ol className="ort-sections">
              {exam.sections.map((s, i) => (
                <li key={s.id}>
                  <span className="ort-step">{i + 1}</span>
                  <img
                    className="ort-section-icon"
                    src={sectionIcons[i]}
                    alt=""
                    aria-hidden="true"
                  />
                  <div>
                    <h3>{s.title}</h3>
                    <p>30 заданий · {s.durationSec / 60} минут</p>
                  </div>
                  <Clock3 size={20} aria-hidden="true" />
                </li>
              ))}
            </ol>
          </section>
          <aside className="ort-start">
            <h2>Готовы попробовать?</h2>
            <Dropdown
              id="ort-language"
              label="Язык тестирования"
              value={language}
              onValueChange={setLanguage}
              options={[
                { value: 'ru', label: 'Русский' },
                {
                  value: 'ky',
                  label: 'Кыргызча',
                  description: 'Версия готовится',
                },
              ]}
            />
            {(!attempt || !attempt.profile) && (
              <div className="ort-profile-fields">
                <TextField
                  label="ФИО"
                  value={fullName}
                  autoComplete="name"
                  required
                  onChange={(event) => {
                    setFullName(event.target.value);
                  }}
                  {...(profileTried && fullName.trim().length < 3
                    ? { error: 'Укажите фамилию, имя и отчество.' }
                    : {})}
                />
                <TextField
                  label="Номер телефона"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  placeholder="+996 (XXX) XX-XX-XX"
                  required
                  onFocus={(event) => {
                    if (phone) return;
                    const input = event.currentTarget;
                    setPhone(phonePrefix);
                    requestAnimationFrame(() => {
                      if (document.activeElement === input)
                        input.setSelectionRange(
                          phonePrefix.length,
                          phonePrefix.length,
                        );
                    });
                  }}
                  onClick={(event) => {
                    const input = event.currentTarget;
                    if ((input.selectionStart ?? 0) < phonePrefix.length)
                      input.setSelectionRange(
                        phonePrefix.length,
                        phonePrefix.length,
                      );
                  }}
                  onKeyDown={(event) => {
                    const input = event.currentTarget;
                    if (
                      event.key === 'Backspace' &&
                      input.selectionStart === input.selectionEnd &&
                      (input.selectionStart ?? 0) <= phonePrefix.length
                    )
                      event.preventDefault();
                  }}
                  onChange={(event) => {
                    const input = event.currentTarget;
                    const raw = input.value;
                    let cursorDigits = localPhoneDigits(
                      raw.slice(0, input.selectionStart ?? raw.length),
                    ).length;
                    let digits = localPhoneDigits(raw);
                    const isDeletingSeparator =
                      'inputType' in event.nativeEvent &&
                      event.nativeEvent.inputType === 'deleteContentBackward' &&
                      digits === localPhoneDigits(phone) &&
                      cursorDigits > 0;
                    if (isDeletingSeparator) {
                      digits =
                        digits.slice(0, cursorDigits - 1) +
                        digits.slice(cursorDigits);
                      cursorDigits -= 1;
                    }
                    const formatted = formatPhone(digits);
                    setPhone(formatted);
                    requestAnimationFrame(() => {
                      if (document.activeElement === input) {
                        const position = phoneCaretPosition(
                          formatted,
                          cursorDigits,
                        );
                        input.setSelectionRange(position, position);
                      }
                    });
                  }}
                  {...(profileTried && !isCompletePhone(phone)
                    ? { error: 'Введите номер в формате +996 (XXX) XX-XX-XX.' }
                    : {})}
                />
                <TextField
                  label="Номер школы"
                  value={school}
                  inputMode="numeric"
                  placeholder="Например, 12"
                  required
                  onChange={(event) => {
                    setSchool(
                      event.target.value.replace(/\D/g, '').slice(0, 5),
                    );
                  }}
                  {...(profileTried && !/^\d{1,5}$/.test(school.trim())
                    ? { error: 'Укажите номер школы.' }
                    : {})}
                />
                <Dropdown
                  label="Область или город"
                  value={region}
                  onValueChange={setRegion}
                  required
                  placeholder="Выберите регион"
                  {...(profileTried && !region
                    ? { error: 'Выберите область или Бишкек.' }
                    : {})}
                  options={[
                    { value: 'chuy', label: 'Чуйская область' },
                    { value: 'osh', label: 'Ошская область' },
                    { value: 'jalal-abad', label: 'Джалал-Абадская область' },
                    { value: 'naryn', label: 'Нарынская область' },
                    { value: 'talas', label: 'Таласская область' },
                    { value: 'issyk-kul', label: 'Иссык-Кульская область' },
                    { value: 'batken', label: 'Баткенская область' },
                    { value: 'bishkek', label: 'Бишкек' },
                  ]}
                />
              </div>
            )}
            {notices}
            {corrupt && (
              <Alert
                variant="error"
                title="Не удалось восстановить сохранённый тест"
              >
                Начните новый тест. Повреждённая запись будет сохранена отдельно
                на устройстве.
              </Alert>
            )}
            {language === 'ky' ? (
              <Alert
                title="Кыргызская версия пробника готовится"
                variant="info"
              >
                Выберите русский язык, чтобы пройти доступный вариант.
              </Alert>
            ) : attempt && !corrupt ? (
              <>
                <Button asChild>
                  <Link
                    to={
                      attempt.status === 'completed' || time?.finished
                        ? '/ort/result/$attemptId'
                        : '/ort/exam/$attemptId'
                    }
                    params={{ attemptId: attempt.id }}
                  >
                    {attempt.status === 'completed' || time?.finished
                      ? 'Посмотреть результат'
                      : `Продолжить: раздел ${String((time?.sectionIndex ?? 0) + 1)}`}
                  </Link>
                </Button>
              </>
            ) : corrupt ? (
              recoverCorrupt
            ) : (
              <Button disabled={!writable} onClick={start}>
                Начать пробный ОРТ <ArrowRight size={18} />
              </Button>
            )}
          </aside>
        </div>
      </div>
    );
  if (corrupt || !attempt || attempt.id !== attemptId)
    return (
      <div className="ort-intro">
        <h1>
          {corrupt
            ? 'Не удалось восстановить сохранённый тест'
            : 'Попытка не найдена на этом устройстве'}
        </h1>
        <Button asChild>
          <Link to="/probniki">Пробные экзамены</Link>
        </Button>
      </div>
    );
  if (mode === 'result') {
    if (attempt.status !== 'completed' && !time?.finished)
      return <LoadingState text="Возвращаемся к экзамену…" />;
    return <OrtReportPage exam={exam} attempt={attempt} notices={notices} />;
  }
  if (
    !section ||
    !question ||
    !time ||
    time.finished ||
    attempt.status === 'completed'
  )
    return <LoadingState text="Подводим итоги…" />;
  const disabled = !writable;
  const index = questions.indexOf(question);
  const answered = questions.filter((q) => attempt.answers[q.id]).length;
  const canCompleteSection = questions.length === 30 && answered === 30;
  const seconds = Math.ceil(time.remainingMs / 1000);
  const passage = exam.passages.find((p) => p.id === question.passageId);
  const go = (q: Question | undefined) => {
    if (q) {
      dispatch({ type: 'view', questionId: q.id });
      setMapOpen(false);
    }
  };
  const map = (
    <div className="ort-map">
      {questions.map((q) => (
        <button
          type="button"
          key={q.id}
          disabled={disabled}
          aria-current={q.id === question.id ? 'step' : undefined}
          data-answered={Boolean(attempt.answers[q.id])}
          data-flagged={attempt.flaggedQuestionIds.includes(q.id)}
          aria-label={`Вопрос ${String(q.sectionPosition)}${attempt.answers[q.id] ? ', отвечен' : ', без ответа'}${attempt.flaggedQuestionIds.includes(q.id) ? ', отмечен' : ''}`}
          onClick={() => {
            go(q);
          }}
        >
          <span className="ort-map-number">{q.sectionPosition}</span>
          <span className="ort-map-marker">
            {attempt.flaggedQuestionIds.includes(q.id) ? (
              <Flag size={14} />
            ) : attempt.answers[q.id] ? (
              <Check size={14} />
            ) : null}
          </span>
        </button>
      ))}
    </div>
  );
  const desktopMap = (
    <aside className="ort-desktop-map">
      <h2>Вопросы раздела</h2>
      {map}
      <div className="ort-map-legend">
        <span>
          <Check size={15} aria-hidden="true" /> Ответ выбран
        </span>
        <span>
          <Flag size={15} aria-hidden="true" /> Проверить позже
        </span>
      </div>
    </aside>
  );
  const completeSectionButton = canCompleteSection && (
    <Button
      className="ort-next-section"
      disabled={disabled}
      onClick={() => {
        dispatch({ type: 'complete-section' });
      }}
    >
      {time.sectionIndex === 4
        ? 'Завершить тест и показать результат'
        : 'Перейти к следующему разделу'}{' '}
      <ArrowRight size={17} aria-hidden="true" />
    </Button>
  );
  return (
    <div className="ort-exam" key={section.id}>
      <header className="ort-exam-header">
        <div className="ort-exam-brand">
          <img src={brandLogo} alt="mental" />
          <img className="ort-exam-mascot" src={brandMascot} alt="" />
        </div>
        <span>Раздел {time.sectionIndex + 1} / 5</span>
        <div className="timer" role="timer" aria-label="Осталось в разделе">
          <Clock3 size={18} />
          {Math.floor(seconds / 60)
            .toString()
            .padStart(2, '0')}
          :{(seconds % 60).toString().padStart(2, '0')}
        </div>
        <div className="ort-header-actions">
          <ConfirmDialog
            key={section.id}
            disabled={disabled}
            trigger="Завершить весь пробник"
            title="Завершить весь экзамен досрочно?"
            description="Все оставшиеся задания будут отмечены как пропущенные. Продолжить эту попытку будет нельзя."
            confirmLabel="Завершить экзамен"
            cancelLabel="Продолжить отвечать"
            onConfirm={() => {
              dispatch({ type: 'finish' });
            }}
          />
          <ConfirmDialog
            disabled={false}
            trigger="Выйти"
            title="Выйти и продолжить позже?"
            description="Ответы сохранены в текущем браузере, если хранилище доступно. Таймер не остановится; завершённые по времени разделы закроются."
            confirmLabel="Выйти"
            cancelLabel="Остаться"
            onConfirm={() => {
              void navigate({ to: '/ort' });
            }}
          />
        </div>
      </header>
      <div className="ort-exam-body">
        {notices}
        <h1>{section.title}</h1>
        <progress
          className="ort-progress"
          value={answered}
          max={30}
          aria-label="Ответов в разделе"
        />
        <div
          className={`ort-workspace ${passage ? 'ort-workspace-reading' : ''}`}
        >
          {passage && (
            <div className="ort-reading-pane" key={passage.id}>
              <ReadingText passage={passage} />
            </div>
          )}
          <div className="ort-question-layout">
            <section
              className="ort-paper"
              onKeyDown={(event) => {
                if (
                  disabled ||
                  !(event.target instanceof Element) ||
                  event.target.closest(
                    'input,button,select,textarea,a,[role="dialog"]',
                  )
                )
                  return;
                if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                  event.preventDefault();
                  go(questions[index + (event.key === 'ArrowLeft' ? -1 : 1)]);
                }
              }}
            >
              <div className="ort-question-heading">
                <h2 ref={heading} tabIndex={-1}>
                  Вопрос {index + 1} из 30
                </h2>
                <div className="ort-question-tools">
                  <Button
                    variant="ghost"
                    aria-pressed={attempt.flaggedQuestionIds.includes(
                      question.id,
                    )}
                    disabled={disabled}
                    onClick={() => {
                      dispatch({ type: 'flag', questionId: question.id });
                    }}
                  >
                    <Flag size={18} />
                    {attempt.flaggedQuestionIds.includes(question.id)
                      ? 'Отмечен'
                      : 'Отметить'}
                  </Button>
                </div>
              </div>
              {passage && (
                <div className="ort-mobile-text">
                  <Sheet
                    key={section.id}
                    open={textOpen}
                    onOpenChange={setTextOpen}
                    trigger={<Button variant="outline">Открыть текст</Button>}
                    title="Текст к заданию"
                    description="Закройте текст, чтобы выбрать ответ."
                  >
                    <ReadingText passage={passage} />
                  </Sheet>
                </div>
              )}
              <div className="ort-question-enter" key={question.id}>
                <QuestionContent question={question} />
                <fieldset className="ort-options" disabled={disabled}>
                  <legend>Выберите один ответ</legend>
                  {question.options.map((o) => (
                    <label
                      key={o.id}
                      className={
                        attempt.answers[question.id] === o.id
                          ? 'ort-option selected'
                          : 'ort-option'
                      }
                    >
                      <Radio
                        name={question.id}
                        value={o.id}
                        checked={attempt.answers[question.id] === o.id}
                        onChange={() => {
                          dispatch({
                            type: 'answer',
                            questionId: question.id,
                            optionId: o.id,
                          });
                        }}
                      />
                      <strong>{o.id}</strong>
                      <span>
                        <MathText value={o.text} />
                      </span>
                    </label>
                  ))}
                </fieldset>
              </div>
              {passage && completeSectionButton}
              {passage && desktopMap}
              <div className="ort-actions">
                <Button
                  variant="outline"
                  disabled={disabled || index === 0}
                  onClick={() => {
                    go(questions[index - 1]);
                  }}
                >
                  <ArrowLeft size={16} />
                  Назад
                </Button>
                {index < 29 || !canCompleteSection ? (
                  <Button
                    disabled={disabled || index === 29}
                    onClick={() => {
                      go(questions[index + 1]);
                    }}
                  >
                    Вперёд
                    <ArrowRight size={16} />
                  </Button>
                ) : null}
                {!passage && completeSectionButton}
              </div>
              <div className="ort-mobile-map">
                <Sheet
                  open={mapOpen}
                  onOpenChange={setMapOpen}
                  trigger={<Button variant="outline">Карта 30 вопросов</Button>}
                  title="Вопросы текущего раздела"
                  description="Галочка — ответ выбран, флаг — проверить позже."
                >
                  {map}
                </Sheet>
              </div>
            </section>
            {!passage && desktopMap}
          </div>
        </div>
      </div>
    </div>
  );
}
