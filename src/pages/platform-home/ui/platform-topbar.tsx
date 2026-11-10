import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Search, ChevronRight, Target, X } from 'lucide-react';
import type { LearningOverview } from '@/entities/learning';
import { Avatar } from '@/shared/ui';
import { HomeTopbarActions } from './home-topbar-actions';

export function PlatformTopbar({
  data,
  title,
  home = false,
}: {
  data: LearningOverview | undefined;
  title: string;
  home?: boolean;
}) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLocaleLowerCase('ru');
  const results =
    data && search
      ? [
          ...data.lessons.map((item) => ({
            ...item,
            to: '/assignments' as const,
            kind: 'Тема',
          })),
          ...data.homework.map((item) => ({
            ...item,
            to: '/homework' as const,
            kind: 'Домашка',
          })),
          ...data.practice.map((item) => ({
            ...item,
            to: '/practice' as const,
            kind: 'Практика',
          })),
        ]
          .filter((item) => item.title.toLocaleLowerCase('ru').includes(search))
          .slice(0, 6)
      : [];
  return (
    <header className="platform-topbar">
      <div
        className="platform-search"
        role="search"
        onKeyDown={(event) => {
          if (event.key === 'Escape') setQuery('');
        }}
      >
        <Search size={17} aria-hidden="true" />
        <input
          aria-label="Поиск по темам и заданиям"
          placeholder={home ? 'Поиск' : 'Найти тему или задание'}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
        />
        {query && (
          <button
            type="button"
            aria-label="Очистить поиск"
            onClick={() => {
              setQuery('');
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
        {search && (
          <div
            className="platform-search__results"
            aria-label="Результаты поиска"
          >
            {results.length ? (
              results.map((item) => (
                <Link
                  key={`${item.kind}:${item.id}`}
                  to={item.to}
                  search={{ item: item.id }}
                  onClick={() => {
                    setQuery('');
                  }}
                >
                  <span>
                    <strong>{item.title}</strong>
                    <small>
                      {item.kind} · {item.minutes} мин
                    </small>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              ))
            ) : (
              <p role="status">
                Ничего не найдено. Попробуйте другое название.
              </p>
            )}
          </div>
        )}
      </div>
      {!home && <span className="platform-topbar__section">{title}</span>}
      {data &&
        (home ? (
          <HomeTopbarActions data={data} />
        ) : (
          <div className="platform-topbar__actions">
            <Link to="/settings" className="platform-topbar__goal">
              <Target size={17} aria-hidden="true" />
              Цель: {data.profile.targetScore}
            </Link>
            <Link
              to="/settings"
              className="platform-topbar__profile"
              aria-label={`Профиль: ${data.profile.name}`}
            >
              <Avatar name={data.profile.name} size={32} />
            </Link>
          </div>
        ))}
    </header>
  );
}
