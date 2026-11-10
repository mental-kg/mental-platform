import { useRef, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, Clock3, LockKeyhole, Sparkles, X } from 'lucide-react';
import { Button } from '@/shared/ui';
import type { ExamDefinition } from '../model/exam';
import type { AccessLevel, OrtReport, SkillStats } from '../model/report';
import { MathText, QuestionContent, ReadingText } from './question-content';
import { TrendChart } from './ort-report-charts';
import { QuestionExplanation } from './question-explanation';

export type PremiumFeature = 'skills' | 'time' | 'plan' | 'review' | 'ai';
export const offerCopy = {
  ai: {
    title: 'ИИ-помощник доступен с подпиской',
    text: 'Оформи подписку, чтобы разбирать свои задания и задавать вопросы помощнику.',
    button: 'Оформить подписку',
  },
  review: {
    title: 'Открой разбор каждого задания',
    text: 'Все задания этой попытки, понятные объяснения и практика по темам — в одном месте.',
    button: 'Открыть все разборы',
  },
  skills: {
    title: 'Узнай, какие темы разобрать первыми',
    text: 'Полная карта результатов и рекомендации по каждой проверенной теме',
    button: 'Открыть с подпиской',
  },
  time: {
    title: 'Разбери свой темп выполнения',
    text: 'Время по заданиям доступно только для попыток, в которых оно записывалось.',
    button: 'Открыть с подпиской',
  },
  plan: {
    title: 'Начни с тем, которые стоит подтянуть',
    text: 'Последовательность занятий, практика и контрольные проверки',
    button: 'Открыть план с подпиской',
  },
};

type OfferAction = (
  feature: PremiumFeature,
  trigger: HTMLButtonElement,
) => void;

function LockedFeature({
  access,
  feature,
  open,
  children,
  onOffer,
}: {
  access: AccessLevel;
  feature: PremiumFeature;
  open: ReactNode;
  children: ReactNode;
  onOffer: OfferAction;
}) {
  const locked = access === 'free';
  return (
    <>
      <div className="report-preview-open">{open}</div>
      <div className="report-gate" data-locked={locked}>
        <div
          className="report-gate-content"
          inert={locked}
          aria-hidden={locked || undefined}
        >
          {children}
        </div>
        {locked && (
          <div className="report-gate-offer">
            <span>
              <LockKeyhole size={14} aria-hidden="true" /> В подписке
            </span>
            <h3>{offerCopy[feature].title}</h3>
            <p>{offerCopy[feature].text}</p>
            <Button
              onClick={(event) => {
                onOffer(feature, event.currentTarget);
              }}
            >
              {offerCopy[feature].button}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}

export function ReportPremium({
  exam,
  report,
  access,
  completedDays,
  onToggleDay,
  onOpenReview,
  onOffer,
}: {
  exam: ExamDefinition;
  report: OrtReport;
  access: AccessLevel;
  completedDays: number[];
  onToggleDay: (day: number) => void;
  onOpenReview: (topic: string) => void;
  onOffer: OfferAction;
}) {
  const practiceTrigger = useRef<HTMLButtonElement | null>(null);
  const [selected, setSelected] = useState<SkillStats | null>(null);
  const [practiceTopic, setPracticeTopic] = useState<string | null>(null);
  const skills = [...report.skills].sort(
    (a, b) => b.incorrect + b.skipped - a.incorrect - a.skipped,
  );
  const related = report.questions.filter(
    (item) => item.question.topic === practiceTopic,
  );
  const skillRows = (items: SkillStats[]) =>
    items.map((skill, index) => (
      <button
        key={skill.topic}
        className="report-skill-row"
        style={{ animationDelay: `${String(index * 70)}ms` }}
        type="button"
        disabled={access === 'free'}
        aria-pressed={selected?.topic === skill.topic}
        onClick={() => {
          setSelected(skill);
        }}
      >
        <span className="report-skill-topline">
          <strong>{skill.topic}</strong>
          <span>
            {skill.correct} из {skill.total}
          </span>
        </span>
        <span className="report-skill-meter" aria-hidden="true">
          <span style={{ width: `${String(skill.percent)}%` }} />
        </span>
        <small>
          {skill.total} заданий ·{' '}
          {skill.sampleSufficient
            ? `${String(skill.incorrect)} ошибок, ${String(skill.skipped)} пропущено`
            : 'Недостаточно данных для вывода по теме'}
        </small>
      </button>
    ));
  const planDays = (offset: number, end?: number) =>
    report.plan.slice(offset, end).map((day) => (
      <article key={day.day} className="report-plan-day">
        <span className="report-plan-index">{day.day}</span>
        <div>
          <span className="report-plan-label">
            День {day.day} · {day.durationMin} мин
          </span>
          <h3>{day.title}</h3>
          <strong>{day.topic}</strong>
          <p>{day.reason}</p>
          <p>Формат: {day.format}</p>
          <p>Проверка: {day.check}</p>
          {access === 'premium' && (
            <Button
              variant="outline"
              onClick={(event) => {
                practiceTrigger.current = event.currentTarget;
                setPracticeTopic(day.topic);
              }}
            >
              Начать демо занятия <ArrowRight size={16} />
            </Button>
          )}
        </div>
        {access === 'premium' && (
          <label>
            <input
              type="checkbox"
              checked={completedDays.includes(day.day)}
              onChange={() => {
                onToggleDay(day.day);
              }}
            />
            <span>Выполнено</span>
          </label>
        )}
      </article>
    ));

  return (
    <section
      className="report-premium-section"
      aria-label="Подготовка по результатам теста"
    >
      <div className="report-premium-grid">
        <section
          className="report-panel report-premium-card"
          id="report-premium-skills"
          tabIndex={-1}
        >
          <h2>Какие темы требуют внимания</h2>
          <LockedFeature
            access={access}
            feature="skills"
            onOffer={onOffer}
            open={
              <div className="report-skill-list">
                {skillRows(skills.slice(0, 2))}
              </div>
            }
          >
            <div className="report-skill-list">
              {skillRows(skills.slice(2))}
            </div>
          </LockedFeature>
          {access === 'premium' && (
            <div className="report-skill-selection">
              {selected ? (
                <>
                  <h3>{selected.topic}</h3>
                  <p>
                    {selected.correct} из {selected.total} заданий решено верно.{' '}
                    {selected.sampleSufficient
                      ? 'Сравни ответы и объяснения перед практикой.'
                      : 'Недостаточно данных для вывода по теме.'}
                  </p>
                  <Button
                    onClick={() => {
                      onOpenReview(selected.topic);
                    }}
                  >
                    Смотреть задания
                  </Button>
                </>
              ) : (
                <p>Выбери тему на диаграмме, чтобы перейти к её заданиям.</p>
              )}
            </div>
          )}
        </section>
        <section
          className="report-panel report-premium-card"
          id="report-premium-time"
          tabIndex={-1}
        >
          <h2>На что ушло время</h2>
          <div className="report-time-unavailable">
            <Clock3 size={32} aria-hidden="true" />
            <h3>В этой попытке время по заданиям не записано</h3>
            <p>
              Есть только общая длительность. Подписка не восстановит
              отсутствующие измерения.
            </p>
            <strong>
              {report.summary.durationSec === null
                ? 'Общая длительность недоступна'
                : `${String(Math.floor(report.summary.durationSec / 60))} мин — вся попытка`}
            </strong>
          </div>
          <h3>Динамика результатов</h3>
          <TrendChart points={report.history} />
        </section>
        <section
          className="report-panel report-premium-card"
          id="report-premium-plan"
          tabIndex={-1}
        >
          <h2>Твой план подготовки</h2>
          <p>Следующие шаги на основе результатов этой попытки</p>
          <LockedFeature
            access={access}
            feature="plan"
            onOffer={onOffer}
            open={<div className="report-plan-list">{planDays(0, 1)}</div>}
          >
            <div className="report-plan-list">{planDays(1)}</div>
          </LockedFeature>
        </section>
      </div>
      {access === 'free' && (
        <section
          className="report-subscription-close"
          aria-labelledby="report-subscription-title"
        >
          <div className="report-subscription-copy">
            <span className="report-subscription-label">
              <Sparkles size={16} aria-hidden="true" /> mental Premium
            </span>
            <h2 id="report-subscription-title">
              Преврати результат теста в план подготовки
            </h2>
            <p>
              Пойми, где ошибся. Разбери решение. Закрепи тему на практике — и
              двигайся дальше по своему плану.
            </p>
            <Button
              onClick={(event) => {
                onOffer('plan', event.currentTarget);
              }}
            >
              Подключить подписку <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </div>
        </section>
      )}
      <Dialog.Root
        open={practiceTopic !== null}
        onOpenChange={(open) => {
          if (!open) setPracticeTopic(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="report-dialog-overlay" />
          <Dialog.Content
            className="report-dialog report-practice-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              practiceTrigger.current?.focus();
            }}
          >
            <div className="report-dialog-topline">
              <Dialog.Title>Демо занятия · {practiceTopic}</Dialog.Title>
              <Dialog.Close
                className="report-dialog-close"
                aria-label="Закрыть"
              >
                <X size={20} />
              </Dialog.Close>
            </div>
            <Dialog.Description>
              Знакомые задания из этого варианта. Самостоятельно реши их и
              сравни ответ.
            </Dialog.Description>
            <ol className="report-practice-list">
              {related.slice(0, 3).map((item) => (
                <li key={item.question.id}>
                  <QuestionContent question={item.question} />
                  {exam.passages
                    .filter((passage) => passage.id === item.question.passageId)
                    .map((passage) => (
                      <ReadingText key={passage.id} passage={passage} />
                    ))}
                  <ul className="report-practice-options">
                    {item.question.options.map((option) => (
                      <li key={option.id}>
                        <strong>{option.id}</strong>{' '}
                        <MathText value={option.text} />
                      </li>
                    ))}
                  </ul>
                  <details>
                    <summary>Показать ответ</summary>
                    <p>
                      Верный вариант: {item.question.correctOptionId}.{' '}
                      <MathText
                        value={
                          item.question.options.find(
                            (option) =>
                              option.id === item.question.correctOptionId,
                          )?.text ?? ''
                        }
                      />
                    </p>
                    <QuestionExplanation question={item.question} />
                  </details>
                </li>
              ))}
            </ol>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
