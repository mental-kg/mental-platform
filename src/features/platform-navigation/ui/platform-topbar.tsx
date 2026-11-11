import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Search, ChevronRight, X } from 'lucide-react';
import type { LearningOverview } from '@/entities/learning';
import { useQuery } from '@tanstack/react-query';
import { bankSectionsOptions, sectionLabels } from '@/entities/learning';
import { env } from '@/shared/config';
import { AccountTopbarActions } from './account-topbar-actions';
import { HomeTopbarActions } from './home-topbar-actions';

export function PlatformTopbar({
  data,
  profileName,
}: {
  data: LearningOverview | undefined;
  profileName: string;
}) {
  const [query, setQuery] = useState('');
  const sections = useQuery({
    ...bankSectionsOptions(),
    enabled: !env.learningDemo,
  });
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
            kind: 'Мой план',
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
          placeholder="Поиск"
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
            {env.learningDemo ? (
              results.length ? (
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
              )
            ) : sections.isPending ? (
              <p role="status">Загружаем разделы…</p>
            ) : sections.isError ? (
              <p role="alert">Не удалось загрузить поиск. Обновите страницу.</p>
            ) : (
              <>
                {sections.data
                  .filter((item) =>
                    `${sectionLabels[item.section] ?? item.section} ${item.subject}`
                      .toLocaleLowerCase('ru')
                      .includes(search),
                  )
                  .map((item) => (
                    <Link
                      key={item.section}
                      to="/assignments"
                      search={{ section: item.section }}
                      onClick={() => {
                        setQuery('');
                      }}
                    >
                      <span>
                        <strong>
                          {sectionLabels[item.section] ?? item.section}
                        </strong>
                        <small>
                          Темы раздела · {item.count} заданий в банке
                        </small>
                      </span>
                    </Link>
                  ))}
                {!sections.data.some((item) =>
                  `${sectionLabels[item.section] ?? item.section} ${item.subject}`
                    .toLocaleLowerCase('ru')
                    .includes(search),
                ) && (
                  <p role="status">
                    Ничего не найдено. Попробуйте другое название.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {env.learningDemo && data ? (
        <HomeTopbarActions data={data} profileName={profileName} />
      ) : (
        <AccountTopbarActions profileName={profileName} />
      )}
    </header>
  );
}
