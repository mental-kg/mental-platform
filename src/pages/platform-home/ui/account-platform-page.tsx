import { Link } from '@tanstack/react-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { sessionOptions, subjectLabels } from '@/entities/session';
import {
  accountHistoryOptions,
  type AccountAttempt,
  entitlementsOptions,
} from '@/entities/diagnostic';
import {
  bankSectionsOptions,
  bankTopicsOptions,
  sectionLabels,
} from '@/entities/learning';
import { Button, ErrorState, LoadingState } from '@/shared/ui';
import { AccountProfile } from './account-profile';
import type { PlatformView } from '../model/view';
import './account-platform.css';

const variantName = (variant: AccountAttempt['variant']) =>
  variant === 'short'
    ? 'Короткий пробник'
    : variant === 'full'
      ? 'Полный пробник'
      : 'Пробник ОРТ';
const dateFormat = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
function AttemptHistory({ compact = false }: { compact?: boolean }) {
  const history = useInfiniteQuery(accountHistoryOptions());
  if (history.isPending)
    return <LoadingState text="Загружаем ваши пробники…" />;
  if (!history.data)
    return (
      <ErrorState
        title="Не удалось загрузить пробники"
        error={history.error}
        onRetry={() => void history.refetch()}
      />
    );
  const items = history.data.pages.flatMap((page) => page.items);
  return (
    <section
      className="account-history"
      aria-labelledby="account-history-title"
    >
      <div className="account-section-heading">
        <h2 id="account-history-title">
          {compact ? 'Последние пробники' : 'История пробников'}
        </h2>
        {compact && <Link to="/progress">Вся история</Link>}
      </div>
      {items.length === 0 ? (
        <div className="account-empty">
          <h3>Первый пробник ещё впереди</h3>
          <p>Пройдите короткий или полный ОРТ. Ваш результат появится здесь.</p>
          <Link className="ui-button ui-button-primary" to="/probniki">
            Выбрать пробник
          </Link>
        </div>
      ) : (
        <ul className="account-attempts">
          {(compact ? items.slice(0, 3) : items).map((item) => (
            <li key={item.id}>
              <div>
                <h3>{variantName(item.variant)}</h3>
                <p>
                  <time dateTime={item.started_at}>
                    {dateFormat.format(new Date(item.started_at))}
                  </time>{' '}
                  · {item.status === 'completed' ? 'Завершён' : 'В процессе'}
                </p>
                {item.score && (
                  <p>{item.score.points} баллов · тренировочная оценка</p>
                )}
              </div>
              <Link
                className="ui-button ui-button-outline"
                to={
                  item.status === 'completed'
                    ? '/ort/result/$attemptId'
                    : '/ort/exam/$attemptId'
                }
                params={{ attemptId: item.id }}
              >
                {item.status === 'completed'
                  ? 'Посмотреть результат'
                  : 'Продолжить'}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!compact && history.hasNextPage && (
        <Button
          variant="outline"
          loading={history.isFetchingNextPage}
          onClick={() => void history.fetchNextPage()}
        >
          Показать ещё
        </Button>
      )}
      {history.isFetchNextPageError && (
        <p role="alert">
          Не удалось загрузить следующую страницу. Попробуйте ещё раз.
        </p>
      )}
    </section>
  );
}
function Topics({ section }: { section: string }) {
  const topics = useQuery(bankTopicsOptions(section));
  if (topics.isPending) return <LoadingState text="Загружаем темы…" />;
  if (topics.isError)
    return (
      <ErrorState error={topics.error} onRetry={() => void topics.refetch()} />
    );
  return (
    <div className="account-topics">
      <h3>{sectionLabels[section] ?? section}</h3>
      {topics.data.length ? (
        <ul>
          {topics.data.map((item) => (
            <li key={item.topic}>
              <span>{item.topic}</span>
              <span>{item.count} заданий</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>В этом разделе пока нет опубликованных тем.</p>
      )}
      <p>Задания доступны в пробниках ОРТ.</p>
      <Link to="/probniki">Перейти к пробникам</Link>
    </div>
  );
}
function Courses({ initialSection }: { initialSection?: string }) {
  const sections = useQuery(bankSectionsOptions());
  const [selected, setSelected] = useState(initialSection ?? '');
  if (sections.isPending) return <LoadingState text="Загружаем разделы…" />;
  if (sections.isError)
    return (
      <ErrorState
        error={sections.error}
        onRetry={() => void sections.refetch()}
      />
    );
  return (
    <>
      <header className="account-heading">
        <h1>Курсы и темы</h1>
        <p>Разделы банка заданий ОРТ</p>
      </header>
      {sections.data.length ? (
        <div className="account-catalog">
          <nav aria-label="Разделы банка">
            {sections.data.map((item) => (
              <button
                key={item.section}
                type="button"
                aria-pressed={selected === item.section}
                onClick={() => {
                  setSelected(item.section);
                }}
              >
                <BookOpen size={20} aria-hidden="true" />
                <span>
                  {sectionLabels[item.section] ?? item.section}
                  <small>{item.count} заданий</small>
                </span>
              </button>
            ))}
          </nav>
          {selected ? (
            <Topics key={selected} section={selected} />
          ) : (
            <p>Выберите раздел, чтобы посмотреть темы.</p>
          )}
        </div>
      ) : (
        <div className="account-empty">
          <h2>Темы пока не опубликованы</h2>
          <p>Пока можно пройти пробный ОРТ и оценить подготовку.</p>
          <Link className="ui-button ui-button-primary" to="/probniki">
            Выбрать пробник
          </Link>
        </div>
      )}
    </>
  );
}
export function AccountPlatformPage({
  view,
  section,
}: {
  view: PlatformView;
  section?: string;
}) {
  const session = useQuery(sessionOptions());
  const access = useQuery({
    ...entitlementsOptions(),
    enabled: view === 'dashboard',
  });
  if (session.isPending || !session.data)
    return <LoadingState text="Загружаем аккаунт…" />;
  const profile = session.data;
  if (view === 'settings') return <AccountProfile profile={profile} />;
  return (
    <div className="account-platform">
      {view === 'dashboard' && (
        <>
          <header className="account-heading">
            <h1>
              {profile.name
                ? `Продолжим учиться, ${profile.name.split(' ')[0] ?? profile.name}`
                : 'Продолжим подготовку'}
            </h1>
            <p>
              {profile.goal ??
                'Выберите пробник и узнайте, над чем поработать.'}
            </p>
          </header>
          <div className="account-dashboard">
            <div>
              <AttemptHistory compact />
            </div>
            <aside className="account-summary">
              <h2>Ваша подготовка</h2>
              <dl>
                <div>
                  <dt>Класс</dt>
                  <dd>{profile.grade ?? 'Не указан'}</dd>
                </div>
                <div>
                  <dt>Доступ</dt>
                  <dd>
                    {access.isError
                      ? 'Не удалось проверить'
                      : access.data
                        ? access.data.access_level === 'premium'
                          ? 'Premium'
                          : 'Бесплатный'
                        : 'Проверяем…'}
                  </dd>
                </div>
              </dl>
              <h3>Ваши предметы</h3>
              {profile.subjects.length ? (
                <ul>
                  {profile.subjects.map((subject) => (
                    <li key={subject}>{subjectLabels[subject]}</li>
                  ))}
                </ul>
              ) : (
                <p>Выберите предметы в профиле.</p>
              )}
              <Link to="/settings">Изменить профиль</Link>
            </aside>
          </div>
        </>
      )}
      {view === 'progress' && (
        <>
          <header className="account-heading">
            <h1>Мой прогресс</h1>
            <p>
              Результаты ваших пробников. Баллы являются тренировочной оценкой.
            </p>
          </header>
          <AttemptHistory />
        </>
      )}
      {view === 'assignments' && (
        <Courses
          key={section ?? 'catalog'}
          {...(section ? { initialSection: section } : {})}
        />
      )}
      {(view === 'homework' || view === 'practice') && (
        <>
          <header className="account-heading">
            <h1>{view === 'homework' ? 'Домашка' : 'Практика'}</h1>
          </header>
          <div className="account-empty">
            <h2>
              {view === 'homework'
                ? 'Домашние задания пока недоступны'
                : 'Практика по темам готовится'}
            </h2>
            <p>
              {view === 'homework'
                ? 'Здесь появятся задания для вашего аккаунта. Сейчас можно продолжить подготовку в пробниках.'
                : 'Пока можно потренироваться на коротком или полном пробнике ОРТ.'}
            </p>
            <Link className="ui-button ui-button-primary" to="/probniki">
              Выбрать пробник
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
