import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import { Alert, Button } from '@/shared/ui';
import type { Attempt, ExamDefinition } from '../model/exam';
import {
  buildOrtReport,
  estimateOrtPoints,
  type AccessLevel,
  type DataSource,
  type HistoryCandidate,
  type QuestionOutcome,
} from '../model/report';
import {
  readPlanDays,
  readPreview,
  savePlanDays,
  savePreview,
} from '../model/report-storage';
import { AnswerDistribution, SectionResults } from './ort-report-charts';
import { ReportReview, type ReviewFilter } from './ort-report-review';
import { AiTutor } from './ai-tutor';
import type { Question } from '../model/exam';
import {
  ReportPremium,
  offerCopy,
  type PremiumFeature,
} from './ort-report-premium';

function formatDuration(seconds: number | null) {
  if (seconds === null) return 'Нет данных';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours
    ? `${String(hours)} ч ${String(minutes)} мин`
    : `${String(minutes)} мин`;
}

function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(() =>
    typeof window !== 'undefined' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : value,
  );
  useEffect(() => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      value === 0
    )
      return;
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - started) / 650, 1);
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [value]);
  return <span aria-label={String(value)}>{shown}</span>;
}

function scoreWord(value: number) {
  const lastTwo = value % 100;
  if (lastTwo >= 11 && lastTwo <= 14) return 'баллов';
  if (value % 10 === 1) return 'балл';
  if (value % 10 >= 2 && value % 10 <= 4) return 'балла';
  return 'баллов';
}

const confettiColors = [
  'var(--brand-primary)',
  'var(--progress)',
  'var(--accent)',
  'var(--platform-ink)',
];

function ScoreConfetti() {
  return (
    <div className="report-confetti" aria-hidden="true">
      {Array.from({ length: 28 }, (_, index) => {
        const angle = (index / 28) * Math.PI * 2;
        const radius = 42 + (index % 3) * 3;
        const style: CSSProperties = {
          left: `${String(50 + Math.cos(angle) * radius)}%`,
          top: `${String(50 + Math.sin(angle) * radius)}%`,
          backgroundColor: confettiColors[index % confettiColors.length],
          animationDelay: `${String(index * 13)}ms, ${String(1000 + index * 170)}ms`,
          animationDuration: `800ms, ${String(6500 + (index % 5) * 800)}ms`,
        };
        return (
          <span className="report-confetti-piece" key={index} style={style} />
        );
      })}
    </div>
  );
}

export function OrtReportPage({
  exam,
  attempt,
  source = 'real',
  history = [],
  initialAccess,
  notices,
}: {
  exam: ExamDefinition;
  attempt: Attempt;
  source?: DataSource;
  history?: HistoryCandidate[];
  initialAccess?: AccessLevel;
  notices?: ReactNode;
}) {
  const report = useMemo(
    () => buildOrtReport(exam, attempt, source, history),
    [exam, attempt, source, history],
  );
  const [access, setAccess] = useState<AccessLevel>(
    () =>
      initialAccess ??
      (source === 'real' && readPreview(attempt.id) ? 'premium' : 'free'),
  );
  const aiAccess: AccessLevel =
    import.meta.env.DEV && source === 'demo' ? access : 'free';
  const [aiLaunch, setAiLaunch] = useState<{
    id: number;
    question: Question;
    trigger: HTMLButtonElement;
  } | null>(null);
  const [offerFeature, setOfferFeature] = useState<PremiumFeature>('skills');
  const featureRef = useRef<PremiumFeature | null>(null);
  const scrollAnchor = useRef<{ element: HTMLElement; top: number } | null>(
    null,
  );
  useLayoutEffect(() => {
    const anchor = scrollAnchor.current;
    if (access === 'premium' && anchor) {
      window.scrollBy({
        top: anchor.element.getBoundingClientRect().top - anchor.top,
        behavior: 'instant',
      });
      scrollAnchor.current = null;
    }
  }, [access]);
  const [offerOpen, setOfferOpen] = useState(false);
  const offerTrigger = useRef<HTMLButtonElement>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  const [status, setStatus] = useState<ReviewFilter>('all');
  const [section, setSection] = useState('all');
  const [topic, setTopic] = useState('all');
  const [completedDays, setCompletedDays] = useState<number[]>(() =>
    source === 'real' ? readPlanDays(attempt.id) : [],
  );

  const openReview = (nextStatus: ReviewFilter = 'all', nextTopic = 'all') => {
    setStatus(nextStatus);
    setTopic(nextTopic);
    setSection('all');
    document
      .getElementById('report-review')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const activatePreview = () => {
    const element = document.getElementById(
      featureRef.current === 'review'
        ? 'report-review'
        : `report-premium-${featureRef.current ?? 'skills'}`,
    );
    if (element)
      scrollAnchor.current = {
        element,
        top: element.getBoundingClientRect().top,
      };
    if (source === 'real' && !savePreview(attempt.id)) setStorageFailed(true);
    setAccess('premium');
    setOfferOpen(false);
  };
  const toggleDay = (day: number) => {
    const next = completedDays.includes(day)
      ? completedDays.filter((item) => item !== day)
      : [...completedDays, day];
    if (source === 'real' && !savePlanDays(attempt.id, next)) {
      setStorageFailed(true);
      return;
    }
    setCompletedDays(next);
  };
  const ortPoints = estimateOrtPoints(
    report.summary.correct,
    report.summary.total,
  );

  return (
    <main className="report-page">
      <header className="report-hero">
        <div className="report-hero-copy">
          <h1>Твой результат готов</h1>
          <p className="report-subtitle">
            Посмотри, что уже получается и какие темы стоит подтянуть
          </p>
          {access === 'premium' && (
            <div className="report-meta">
              <span className="report-premium-badge">
                <Sparkles size={15} aria-hidden="true" /> Демо Premium
              </span>
            </div>
          )}
        </div>
        <div
          className="report-score-card"
          aria-label={`${String(ortPoints)} ${scoreWord(ortPoints)} за пробный тест ОРТ. ${String(report.summary.correct)} из ${String(report.summary.total)} заданий решены верно`}
        >
          {ortPoints > 0 && <ScoreConfetti />}
          <strong>
            <CountUp value={ortPoints} />
            <span> {scoreWord(ortPoints)}</span>
          </strong>
          <p>
            {report.summary.correct} из {report.summary.total} заданий решены
            верно
          </p>
        </div>
      </header>
      {source === 'demo' && (
        <Alert variant="warning" title="Демонстрационные данные">
          Это отдельный пример отчёта для проверки интерфейса.
        </Alert>
      )}
      {storageFailed && (
        <Alert variant="warning" title="Не удалось сохранить изменения">
          Premium-предпросмотр и отметки плана доступны в этой вкладке, но могут
          исчезнуть после обновления.
        </Alert>
      )}

      <div className="report-metric-grid" aria-label="Краткие показатели">
        <div>
          <span>Верно</span>
          <strong>{report.summary.correct}</strong>
          <small>из {report.summary.total}</small>
        </div>
        <div>
          <span>Ошибки</span>
          <strong>{report.summary.incorrect}</strong>
          <small>ответ выбран неверно</small>
        </div>
        <div>
          <span>Без ответа</span>
          <strong>{report.summary.skipped}</strong>
          <small>пропущенные задания</small>
        </div>
        <div>
          <span>Время прохождения</span>
          <strong className="report-metric-time">
            {formatDuration(report.summary.durationSec)}
          </strong>
          <small>
            {report.summary.durationSec === null
              ? 'Индивидуальные тайминги не собирались'
              : 'от начала до завершения'}
          </small>
        </div>
      </div>

      <div className="report-overview report-enter">
        <div className="report-overview-grid">
          <section className="report-panel">
            <div className="report-panel-heading">
              <div>
                <h2>Распределение ответов</h2>
              </div>
            </div>
            <AnswerDistribution
              summary={report.summary}
              onSelect={(value: QuestionOutcome) => {
                openReview(value);
              }}
            />
          </section>
          <section className="report-panel">
            <div className="report-panel-heading">
              <div>
                <h2>Где получилось лучше</h2>
              </div>
            </div>
            <SectionResults sections={report.sections} />
          </section>
        </div>
        <section className="report-panel">
          <div className="report-panel-heading">
            <div>
              <h2>Темы для внимания</h2>
            </div>
          </div>
          {report.priorities.length ? (
            <div className="report-priorities">
              {report.priorities.map((skill, index) => (
                <div key={skill.topic}>
                  <span className="report-priority-number">0{index + 1}</span>
                  <strong>{skill.topic}</strong>
                  <p>
                    {skill.correct} из {skill.total} верно.{' '}
                    {skill.sampleSufficient
                      ? 'Эту тему стоит проверить подробнее.'
                      : 'Недостаточно данных для вывода по теме.'}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p>Ошибок и пропусков нет. Проверь результат на другом варианте.</p>
          )}
        </section>
      </div>
      <AiTutor
        key={aiLaunch?.id ?? 0}
        access={aiAccess}
        attemptId={attempt.id}
        launch={aiLaunch}
        onOffer={(trigger) => {
          offerTrigger.current = trigger;
          featureRef.current = 'ai';
          setOfferFeature('ai');
          setOfferOpen(true);
        }}
      />
      <ReportReview
        exam={exam}
        report={report}
        access={access}
        status={status}
        onStatusChange={setStatus}
        section={section}
        onSectionChange={setSection}
        topic={topic}
        onTopicChange={setTopic}
        onAiLaunch={(question, trigger) => {
          if (aiAccess === 'free') {
            offerTrigger.current = trigger;
            featureRef.current = 'ai';
            setOfferFeature('ai');
            setOfferOpen(true);
          } else {
            setAiLaunch({ id: (aiLaunch?.id ?? 0) + 1, question, trigger });
          }
        }}
        onOffer={(trigger) => {
          offerTrigger.current = trigger;
          featureRef.current = 'review';
          setOfferFeature('review');
          setOfferOpen(true);
        }}
      />

      <ReportPremium
        exam={exam}
        report={report}
        access={access}
        completedDays={completedDays}
        onToggleDay={toggleDay}
        onOpenReview={(value) => {
          openReview('all', value);
        }}
        onOffer={(feature, trigger) => {
          offerTrigger.current = trigger;
          featureRef.current = feature;
          setOfferFeature(feature);
          setOfferOpen(true);
        }}
      />
      {notices}
      <Dialog.Root open={offerOpen} onOpenChange={setOfferOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="report-dialog-overlay" />
          <Dialog.Content
            className="report-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const target =
                access === 'premium' &&
                featureRef.current &&
                featureRef.current !== 'ai'
                  ? document.getElementById(
                      featureRef.current === 'review'
                        ? 'report-review'
                        : `report-premium-${featureRef.current}`,
                    )
                  : offerTrigger.current;
              target?.focus({ preventScroll: true });
            }}
          >
            <div className="report-dialog-topline">
              <div>
                <p className="report-eyebrow">Полный разбор</p>
                <Dialog.Title>{offerCopy[offerFeature].title}</Dialog.Title>
              </div>
              <Dialog.Close
                className="report-dialog-close"
                aria-label="Закрыть"
              >
                <X size={20} />
              </Dialog.Close>
            </div>
            <Dialog.Description>
              {offerCopy[offerFeature].text}
            </Dialog.Description>
            {offerFeature === 'ai' ? (
              <>
                <Button asChild className="report-dialog-action">
                  <a
                    href="https://www.mental.kg/ru#pricing"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Оформить подписку <ArrowRight size={17} />
                  </a>
                </Button>
              </>
            ) : (
              <>
                <ul>
                  <li>Карта навыков и фильтры по темам</li>
                  <li>Объяснения заданий и демо практики</li>
                  <li>Динамика при наличии сопоставимых попыток</li>
                  <li>План на семь дней по результатам теста</li>
                </ul>
                <p className="report-payment-note">Оплата пока не подключена</p>
                <Button
                  className="report-dialog-action"
                  onClick={activatePreview}
                >
                  Посмотреть демо Premium <ArrowRight size={17} />
                </Button>
                <small>
                  Это локальный предпросмотр Premium, а не покупка подписки.
                </small>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}
