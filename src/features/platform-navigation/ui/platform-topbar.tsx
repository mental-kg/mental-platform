import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Search, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { bankSectionsOptions, sectionLabels } from '@/entities/learning';
import { AccountTopbarActions } from './account-topbar-actions';

export function PlatformTopbar({ profileName }: { profileName: string }) {
  const [query, setQuery] = useState('');
  const sections = useQuery(bankSectionsOptions());
  const search = query.trim().toLocaleLowerCase('ru');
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
            {sections.isPending ? (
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
      <AccountTopbarActions profileName={profileName} />
    </header>
  );
}
