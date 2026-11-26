import { useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Search, X } from 'lucide-react';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  learnPathOptions,
  learnSubjectsOptions,
} from '@/entities/learning-path';
import { AccountTopbarActions } from './account-topbar-actions';

export function PlatformTopbar({
  profileName,
  streak,
}: {
  profileName: string;
  streak?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLocaleLowerCase('ru');
  const subjects = useQuery({
    ...learnSubjectsOptions(),
    enabled: Boolean(search),
  });
  const paths = useQueries({
    queries: search
      ? (subjects.data?.items ?? []).map(({ slug }) => learnPathOptions(slug))
      : [],
  });
  const items = paths
    .flatMap(
      ({ data }) =>
        data?.sections.flatMap(({ title, units }) =>
          units
            .filter((unit) =>
              `${unit.title} ${title} ${data.subject.title}`
                .toLocaleLowerCase('ru')
                .includes(search),
            )
            .map((unit) => ({ unit, section: title })),
        ) ?? [],
    )
    .slice(0, 8);
  const pending = subjects.isPending || paths.some((path) => path.isPending);
  const failed = subjects.isError || paths.every((path) => path.isError);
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
            {pending ? (
              <p role="status">Загружаем разделы…</p>
            ) : failed ? (
              <p role="alert">Не удалось загрузить поиск. Обновите страницу.</p>
            ) : (
              <>
                {items.map(({ unit, section }) => (
                  <Link
                    key={unit.slug}
                    to="/path/units/$slug/theory"
                    params={{ slug: unit.slug }}
                    search={{ mode: 'read' }}
                    onClick={() => {
                      setQuery('');
                    }}
                  >
                    <span>
                      <strong>{unit.title}</strong>
                      <small>{section}</small>
                    </span>
                  </Link>
                ))}
                {items.length === 0 && (
                  <p role="status">
                    Ничего не найдено. Попробуйте другое название.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
      <AccountTopbarActions profileName={profileName} streak={streak} />
    </header>
  );
}
