import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Clock3, ListChecks, Check } from 'lucide-react';
import { sessionOptions } from '@/entities/session';
import { ErrorState, LoadingState } from '@/shared/ui';
import {
  activeOptions,
  metadataOptions,
  variantName,
  getVariantName,
} from '../model/queries';
import './diagnostic.css';

export function DiagnosticSelectionPage() {
  const metadata = useQuery(metadataOptions());
  const session = useQuery(sessionOptions());
  const active = useQuery({
    ...activeOptions(Boolean(session.data)),
    enabled: session.isSuccess,
  });
  if (metadata.isPending) return <LoadingState text="Загружаем пробники…" />;
  if (metadata.isError)
    return (
      <ErrorState
        error={metadata.error}
        onRetry={() => void metadata.refetch()}
      />
    );
  return (
    <div className="diagnostic diagnostic-selection">
      <header className="diagnostic-heading">
        <h1>С чего начать подготовку к ОРТ?</h1>
        <p>
          Проверьте свой уровень и найдите темы, которым стоит уделить внимание.
          Выберите пробник под своё время.
        </p>
      </header>
      {active.data && (
        <aside className="diagnostic-resume">
          <div>
            <strong>У вас есть незавершённый пробник</strong>
            <p>
              {getVariantName(active.data.variant)}. Таймер продолжает идти.
            </p>
          </div>
          <Link
            to="/ort/exam/$attemptId"
            params={{ attemptId: active.data.id }}
            className="diagnostic-link"
          >
            Продолжить пробник <ArrowRight size={18} />
          </Link>
        </aside>
      )}
      {active.isError && (
        <ErrorState
          error="Не удалось проверить незавершённую попытку."
          onRetry={() => void active.refetch()}
        />
      )}
      <div className="diagnostic-choices">
        {(['short', 'full'] as const).map((variant) => {
          const item = metadata.data.items.find(
            (exam) => exam.variant === variant,
          );
          if (!item) return null;
          return (
            <article
              key={variant}
              className={`diagnostic-choice diagnostic-choice--${variant}`}
            >
              <div className="diagnostic-choice__visual" aria-hidden="true">
                {variant === 'short' ? (
                  <Clock3 size={60} strokeWidth={1.3} />
                ) : (
                  <ListChecks size={60} strokeWidth={1.3} />
                )}
              </div>
              <div className="diagnostic-choice__body">
                <h2>{variantName[variant]}</h2>
                <p>
                  {variant === 'short'
                    ? 'Быстрая проверка знаний по всем пяти разделам. Удобно, если проходите пробник впервые.'
                    : 'Больше заданий по каждому разделу. Чтобы внимательнее оценить знания и потренироваться на время.'}
                </p>
                <dl className="diagnostic-facts">
                  <div>
                    <dt>Время</dt>
                    <dd>{Math.round(item.maximum_duration_sec / 60)} минут</dd>
                  </div>
                  <div>
                    <dt>Объём</dt>
                    <dd>{item.question_count} вопросов</dd>
                  </div>
                </dl>
                <Link
                  to="/ort"
                  search={{ variant }}
                  className={`diagnostic-link ${variant === 'short' ? 'diagnostic-link--primary' : 'diagnostic-link--outline'}`}
                >
                  Выбрать {variant === 'short' ? 'короткий' : 'полный'}{' '}
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
      <ul className="diagnostic-benefits">
        <li>
          <Check size={18} />
          Без регистрации
        </li>
        <li>
          <Check size={18} />
          Результат по разделам
        </li>
        <li>
          <Check size={18} />
          Можно продолжить после перезагрузки
        </li>
      </ul>
      <p className="diagnostic-note">
        Результат — ориентир для подготовки, не официальный балл ОРТ.
      </p>
    </div>
  );
}
