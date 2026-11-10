import { useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, Check, LockKeyhole, Minus, X } from 'lucide-react';
import { Button, Dropdown } from '@/shared/ui';
import type { ExamDefinition } from '../model/exam';
import {
  reportConfig,
  freeReviewQuestionIds,
  type AccessLevel,
  type OrtReport,
  type QuestionOutcome,
  type QuestionResult,
} from '../model/report';
import { MathText, QuestionContent, ReadingText } from './question-content';
import { QuestionExplanation } from './question-explanation';

export type ReviewFilter = 'all' | QuestionOutcome;

const statusOptions = [
  { value: 'all', label: 'Все' },
  { value: 'incorrect', label: 'Ошибки' },
  { value: 'correct', label: 'Верно' },
  { value: 'skipped', label: 'Без ответа' },
];

const statusLabel: Record<QuestionOutcome, string> = {
  correct: 'Верно',
  incorrect: 'Ошибка',
  skipped: 'Без ответа',
};

export function ReportReview({
  exam,
  report,
  access,
  status,
  onStatusChange,
  section,
  onSectionChange,
  topic,
  onTopicChange,
  onOffer,
  onAiLaunch,
}: {
  onOffer: (trigger: HTMLButtonElement) => void;
  onAiLaunch: (
    question: ExamDefinition['questions'][number],
    trigger: HTMLButtonElement,
  ) => void;
  exam: ExamDefinition;
  report: OrtReport;
  access: AccessLevel;
  status: ReviewFilter;
  onStatusChange: (value: ReviewFilter) => void;
  section: string;
  onSectionChange: (value: string) => void;
  topic: string;
  onTopicChange: (value: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [practice, setPractice] = useState<QuestionResult | null>(null);
  const practiceTrigger = useRef<HTMLButtonElement | null>(null);
  const filtered = useMemo(
    () =>
      report.questions.filter(
        (item) =>
          (access === 'premium' ||
            freeReviewQuestionIds.has(item.question.id)) &&
          (status === 'all' || item.outcome === status) &&
          (section === 'all' || item.question.sectionId === section) &&
          (access === 'free' ||
            topic === 'all' ||
            item.question.topic === topic),
      ),
    [report.questions, status, access, section, topic],
  );
  const lockedPreview =
    access === 'free'
      ? report.questions
          .filter(
            (item) =>
              !freeReviewQuestionIds.has(item.question.id) &&
              (status === 'all' || item.outcome === status) &&
              (section === 'all' || item.question.sectionId === section),
          )
          .slice(0, 3)
      : [];
  const pageCount = Math.ceil(filtered.length / reportConfig.reviewPageSize);
  const currentPage = Math.min(page, Math.max(1, pageCount));
  const visible = filtered.slice(
    (currentPage - 1) * reportConfig.reviewPageSize,
    currentPage * reportConfig.reviewPageSize,
  );
  const practiceQuestions = practice
    ? report.questions
        .filter((item) => item.question.topic === practice.question.topic)
        .slice(0, 3)
    : [];
  return (
    <section
      className="report-panel"
      id="report-review"
      tabIndex={-1}
      aria-labelledby="report-review-title"
    >
      <div className="report-panel-heading">
        <div>
          <h2 id="report-review-title">Разбор заданий</h2>
        </div>
      </div>
      <div className="report-review-filters">
        <Dropdown
          label="Статус"
          value={status}
          onValueChange={(value) => {
            if (
              value === 'all' ||
              value === 'correct' ||
              value === 'incorrect' ||
              value === 'skipped'
            ) {
              onStatusChange(value);
              setPage(1);
            }
          }}
          options={statusOptions}
        />
        <Dropdown
          label="Раздел"
          value={section}
          onValueChange={(value) => {
            onSectionChange(value);
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'Все разделы' },
            ...exam.sections.map((item) => ({
              value: item.id,
              label: item.title,
            })),
          ]}
        />
        {access === 'premium' && (
          <>
            <Dropdown
              label="Тема"
              value={topic}
              onValueChange={(value) => {
                onTopicChange(value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'Все темы' },
                ...report.skills.map((item) => ({
                  value: item.topic,
                  label: item.topic,
                })),
              ]}
            />
          </>
        )}
      </div>
      {visible.length === 0 ? (
        <div className="report-empty-state">
          По выбранным фильтрам заданий нет.
        </div>
      ) : (
        <div className="report-review-list">
          {visible.map((item) => {
            const question = item.question;
            const chosen = question.options.find(
              (option) => option.id === item.selectedOption,
            );
            const answer = question.options.find(
              (option) => option.id === question.correctOptionId,
            );
            return (
              <details className="report-question" key={question.id}>
                <summary>
                  <span className="report-question-number">
                    {question.sectionPosition}
                  </span>
                  <span className="report-question-heading">
                    <strong>{question.topic}</strong>
                    <small>
                      {
                        exam.sections.find(
                          (part) => part.id === question.sectionId,
                        )?.title
                      }
                    </small>
                  </span>
                  <span className="report-status" data-outcome={item.outcome}>
                    {statusLabel[item.outcome]}
                  </span>
                </summary>
                <div className="report-question-body">
                  {question.passageId &&
                    exam.passages
                      .filter((passage) => passage.id === question.passageId)
                      .map((passage) => (
                        <ReadingText key={passage.id} passage={passage} />
                      ))}
                  <QuestionContent question={question} />
                  <div className="report-answer-grid">
                    <p
                      className="report-answer-card"
                      data-outcome={item.outcome}
                    >
                      <span className="report-answer-label">
                        {item.outcome === 'correct' ? (
                          <Check size={16} aria-hidden="true" />
                        ) : item.outcome === 'incorrect' ? (
                          <X size={16} aria-hidden="true" />
                        ) : (
                          <Minus size={16} aria-hidden="true" />
                        )}
                        Твой ответ
                      </span>
                      <strong>
                        {chosen ? (
                          <>
                            <b>{chosen.id}</b> <MathText value={chosen.text} />
                          </>
                        ) : (
                          'Не выбран'
                        )}
                      </strong>
                    </p>
                    <p
                      className="report-answer-card"
                      data-outcome="correct-answer"
                    >
                      <span className="report-answer-label">
                        <Check size={16} aria-hidden="true" /> Верный ответ
                      </span>
                      <strong>
                        <b>{answer?.id}</b>{' '}
                        <MathText value={answer?.text ?? ''} />
                      </strong>
                    </p>
                  </div>
                  <QuestionExplanation question={question} />
                  <Button
                    variant="outline"
                    onClick={(event) => {
                      onAiLaunch(question, event.currentTarget);
                    }}
                  >
                    Разобрать с ИИ
                  </Button>
                  {access === 'premium' && (
                    <>
                      <div className="report-next-step">
                        <div>
                          <strong>Следующий шаг</strong>
                          <p>
                            Сначала реши похожее задание без подсказки, затем
                            сравни ход решения.
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          onClick={(event) => {
                            practiceTrigger.current = event.currentTarget;
                            setPractice(item);
                          }}
                        >
                          Потренировать тему{' '}
                          <ArrowRight size={16} aria-hidden="true" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}
      {pageCount > 1 && (
        <nav className="report-pagination" aria-label="Страницы заданий">
          <Button
            variant="outline"
            disabled={currentPage <= 1}
            onClick={() => {
              setPage((current) => current - 1);
            }}
          >
            Назад
          </Button>
          <span>
            Страница {currentPage} из {pageCount}
          </span>
          <Button
            variant="outline"
            disabled={currentPage >= pageCount}
            onClick={() => {
              setPage((current) => current + 1);
            }}
          >
            Далее
          </Button>
        </nav>
      )}
      {access === 'free' && (
        <div className="report-review-gate">
          <div className="report-review-gate-preview" inert aria-hidden="true">
            {(lockedPreview.length
              ? lockedPreview
              : report.questions
                  .filter(
                    (item) => !freeReviewQuestionIds.has(item.question.id),
                  )
                  .slice(0, 3)
            ).map((item) => (
              <div className="report-review-gate-row" key={item.question.id}>
                <span className="report-question-number">
                  {item.question.sectionPosition}
                </span>
                <span>
                  <strong>{item.question.topic}</strong>
                  <small>
                    {
                      exam.sections.find(
                        (part) => part.id === item.question.sectionId,
                      )?.title
                    }
                  </small>
                </span>
                <span className="report-status" data-outcome={item.outcome}>
                  {statusLabel[item.outcome]}
                </span>
              </div>
            ))}
          </div>
          <div className="report-review-gate-offer">
            <span className="report-review-gate-badge">
              <LockKeyhole size={15} aria-hidden="true" /> В подписке
            </span>
            <h3>Разбери каждое задание</h3>
            <p>Открой остальные решения, объяснения и практику по темам.</p>
            <Button
              onClick={(event) => {
                onOffer(event.currentTarget);
              }}
            >
              Открыть все разборы <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
      <Dialog.Root
        open={practice !== null}
        onOpenChange={(open) => {
          if (!open) setPractice(null);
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
              <div>
                <p className="report-eyebrow">Демо занятия</p>
                <Dialog.Title>
                  Практика: {practice?.question.topic}
                </Dialog.Title>
              </div>
              <Dialog.Close
                className="report-dialog-close"
                aria-label="Закрыть"
              >
                <X size={20} />
              </Dialog.Close>
            </div>
            <Dialog.Description>
              Знакомые задания из этого варианта. Практика не меняет результат
              попытки.
            </Dialog.Description>
            <ol className="report-practice-list">
              {practiceQuestions.map((item) => (
                <li key={item.question.id}>
                  <strong>Задание {item.question.sectionPosition}</strong>
                  <QuestionContent question={item.question} />
                  <details>
                    <summary>Показать ответ</summary>
                    <p>Верный вариант: {item.question.correctOptionId}</p>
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
