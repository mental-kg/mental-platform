import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { sessionOptions } from '@/entities/session';
import { LoadingState } from '@/shared/ui';
import { AccountHome } from './account-home';
import { AccountCourses } from './account-courses';
import { AttemptHistory } from './attempt-history';
import { AccountProfile } from './account-profile';
import type { PlatformView } from '../model/view';
import './account-platform.css';

export function AccountPlatformPage({
  view,
  section,
}: {
  view: PlatformView;
  section?: string;
}) {
  const session = useQuery(sessionOptions());
  if (session.isPending || !session.data)
    return <LoadingState text="Загружаем аккаунт…" />;
  const profile = session.data;
  if (view === 'dashboard') return <AccountHome profile={profile} />;
  if (view === 'settings') return <AccountProfile profile={profile} />;
  return (
    <div className="account-platform">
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
        <AccountCourses {...(section ? { section } : {})} />
      )}
      {(view === 'homework' || view === 'practice') && (
        <>
          <header className="account-heading">
            <h1>{view === 'homework' ? 'Мой план' : 'Практика'}</h1>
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
