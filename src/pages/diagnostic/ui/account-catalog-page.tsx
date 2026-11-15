import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Clock3, History, ListChecks } from 'lucide-react';
import {
  examPaperIllustration,
  stopwatchIllustration,
} from '@/shared/illustrations';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import {
  activeOptions,
  getVariantName,
  metadataOptions,
  variantName,
} from '../model/queries';
import './account-catalog.css';

const formats = {
  short: {
    artwork: stopwatchIllustration,
    description: 'Быстрая проверка знаний.',
  },
  full: {
    artwork: examPaperIllustration,
    description: 'Все разделы на время.',
  },
} as const;

const plural = new Intl.PluralRules('ru');
const minuteLabels = { one: 'минута', few: 'минуты', many: 'минут' };
const questionLabels = { one: 'вопрос', few: 'вопроса', many: 'вопросов' };

function formatCount(count: number, labels: typeof minuteLabels) {
  const category = plural.select(count);
  const label = category === 'one' || category === 'few' ? category : 'many';
  return `${String(count)} ${labels[label]}`;
}

export function DiagnosticAccountPage() {
  const metadata = useQuery(metadataOptions());
  const active = useQuery(activeOptions(true));
  const attempt = active.data?.status === 'in_progress' ? active.data : null;
  const items = metadata.data?.items;
  const activeExam = items?.find((item) =>
    attempt?.variant
      ? item.variant === attempt.variant
      : item.exam_id === attempt?.exam_id,
  );

  return (
    <div className="trial-catalog">
      <header className="trial-catalog__heading">
        <div>
          <h1>Пробные тесты</h1>
          <p>Выберите пробник по основному ОРТ.</p>
        </div>
        <Button asChild variant="outline">
          <Link to="/progress" hash="attempt-history">
            <History size={18} aria-hidden="true" />
            История пробников
          </Link>
        </Button>
      </header>

      {attempt && (!activeExam || metadata.isError) && (
        <aside className="trial-catalog__resume">
          <div>
            <h2>{getVariantName(attempt.variant)}</h2>
            <p>Попытка в процессе</p>
          </div>
          <Button asChild className="trial-row__action">
            <Link to="/ort/exam/$attemptId" params={{ attemptId: attempt.id }}>
              Продолжить пробник <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </Button>
        </aside>
      )}
      {active.isError && (
        <ErrorState
          error="Не удалось проверить текущую попытку."
          onRetry={() => void active.refetch()}
        />
      )}
      {metadata.isPending ? (
        <LoadingState text="Загружаем пробники…" />
      ) : metadata.isError ? (
        <ErrorState
          title="Не удалось загрузить пробники"
          error={metadata.error}
          onRetry={() => void metadata.refetch()}
        />
      ) : !items?.length ? (
        <p className="trial-catalog__empty">Пока нет доступных пробников.</p>
      ) : (
        <ul className="trial-catalog__list" aria-label="Варианты пробника ОРТ">
          {(['short', 'full'] as const).map((variant) => {
            const exam = items.find((item) => item.variant === variant);
            if (!exam) return null;
            const format = formats[variant];
            const title = variantName[variant];
            const current = attempt && activeExam === exam;
            const minutes = Math.round(exam.maximum_duration_sec / 60);
            return (
              <li
                key={variant}
                className={`trial-row trial-row--${variant}`}
                data-current={Boolean(current)}
              >
                <div className="trial-row__art" aria-hidden="true">
                  <img src={format.artwork} width={240} height={180} alt="" />
                </div>
                <div className="trial-row__body">
                  <h2>{title}</h2>
                  <p>{current ? 'Попытка в процессе' : format.description}</p>
                  <div className="trial-row__facts">
                    <span>
                      <Clock3 size={16} aria-hidden="true" />
                      {formatCount(minutes, minuteLabels)}
                    </span>
                    <span>
                      <ListChecks size={16} aria-hidden="true" />
                      {formatCount(exam.question_count, questionLabels)}
                    </span>
                  </div>
                </div>
                {current ? (
                  <Button asChild className="trial-row__action">
                    <Link
                      to="/ort/exam/$attemptId"
                      params={{ attemptId: attempt.id }}
                      aria-label={`Продолжить пробник — ${title}`}
                    >
                      Продолжить <ArrowRight size={18} aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    asChild
                    variant="outline"
                    className="trial-row__action"
                  >
                    <Link
                      to="/ort"
                      search={{ variant }}
                      aria-label={`Выбрать пробник — ${title}`}
                    >
                      Выбрать <ArrowRight size={18} aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {Boolean(items?.length) && !metadata.isError && (
        <p className="trial-catalog__note">
          После пробника вы получите тренировочный балл и результат по разделам.
        </p>
      )}
    </div>
  );
}
