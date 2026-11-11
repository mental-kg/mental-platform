import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, ChevronDown, Search } from 'lucide-react';
import type { AccountPreview } from '@/entities/account-preview';
import './preview-ranking.css';

type RankingEntry = AccountPreview['ranking'][number];
type Period = 'weekly' | 'monthly' | 'all';
const periods: { id: Period; label: string }[] = [
  { id: 'weekly', label: 'Неделя' },
  { id: 'monthly', label: 'Месяц' },
  { id: 'all', label: 'Всё время' },
];

function pointsFor(entry: RankingEntry, period: Period) {
  return period === 'weekly'
    ? entry.points
    : period === 'monthly'
      ? entry.monthlyPoints
      : entry.totalPoints;
}

function Change({ value }: { value: number }) {
  if (value === 0) return <span className="ap-ranking__steady">—</span>;
  return (
    <span className={value > 0 ? 'ap-ranking__rise' : 'ap-ranking__fall'}>
      {value > 0 ? (
        <ArrowUp size={14} aria-hidden="true" />
      ) : (
        <ArrowDown size={14} aria-hidden="true" />
      )}
      <span className="sr-only">{value > 0 ? 'Выше на' : 'Ниже на'}</span>
      {Math.abs(value)}
    </span>
  );
}

export function PreviewRankingPage({ data }: { data: AccountPreview }) {
  const [period, setPeriod] = useState<Period>('weekly');
  const [search, setSearch] = useState('');
  const [grade, setGrade] = useState('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const ranking = [...data.ranking].sort(
    (a, b) => pointsFor(b, period) - pointsFor(a, period),
  );
  const query = search.trim().toLocaleLowerCase('ru');
  const visible = ranking
    .map((entry, index) => ({ entry, rank: index + 1 }))
    .filter(({ entry }) => grade === 'all' || String(entry.grade) === grade)
    .filter(({ entry }) =>
      [entry.name, entry.city].some((value) =>
        value.toLocaleLowerCase('ru').includes(query),
      ),
    );
  const grades = [...new Set(data.ranking.map((entry) => entry.grade))].sort(
    (a, b) => a - b,
  );
  const myRank = ranking.findIndex((entry) => entry.current) + 1;

  return (
    <section className="ap-ranking">
      <header className="ap-ranking__heading">
        <div>
          <h1>Рейтинг</h1>
          <p>Сравнивайте тренировочный прогресс с другими учениками.</p>
        </div>
        {myRank > 0 && (
          <div className="ap-ranking__my-rank">
            Ваше место <strong>#{myRank}</strong>
          </div>
        )}
      </header>
      <div className="ap-ranking__toolbar">
        <div className="ap-ranking__periods" aria-label="Период рейтинга">
          {periods.map((item) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={period === item.id}
              onClick={() => {
                setPeriod(item.id);
                setExpanded(null);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="ap-ranking__filters">
          <label className="ap-ranking__grade">
            <span className="sr-only">Класс</span>
            <select
              value={grade}
              onChange={(event) => {
                setGrade(event.target.value);
              }}
            >
              <option value="all">Все классы</option>
              {grades.map((value) => (
                <option key={value} value={value}>
                  {value} класс
                </option>
              ))}
            </select>
          </label>
          <label className="ap-ranking__search">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Поиск ученика</span>
            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
              placeholder="Найти ученика"
            />
          </label>
        </div>
      </div>
      <div
        className="ap-ranking__list"
        role="table"
        aria-label={`Рейтинг за ${(periods.find((item) => item.id === period)?.label ?? 'неделю').toLowerCase()}`}
      >
        <div className="ap-ranking__columns" role="row">
          <span role="columnheader">Место</span>
          <span role="columnheader">Ученик</span>
          <span role="columnheader" aria-label="Очки рейтинга">
            Очки
          </span>
          <span role="columnheader">{data.skills[0]?.name ?? 'Навык 1'}</span>
          <span role="columnheader">{data.skills[1]?.name ?? 'Навык 2'}</span>
          <span role="columnheader" className="sr-only">
            Подробности
          </span>
        </div>
        {visible.map(({ entry, rank }) => {
          const open = expanded === entry.id;
          return (
            <div
              role="rowgroup"
              className={`ap-ranking__entry${entry.current ? ' ap-ranking__entry--current' : ''}`}
              key={entry.id}
            >
              <div className="ap-ranking__row" role="row">
                <span role="cell" className="ap-ranking__position">
                  {rank}
                </span>
                <span role="cell" className="ap-ranking__person">
                  <span className="ap-ranking__avatar" aria-hidden="true">
                    {entry.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="ap-ranking__person-text">
                    <strong>{entry.name}</strong>
                    {entry.current && <small>Вы</small>}
                  </span>
                </span>
                <strong role="cell" className="ap-ranking__points">
                  {pointsFor(entry, period).toLocaleString('ru-RU')}
                </strong>
                <span role="cell" className="ap-ranking__skill-score">
                  {entry.skills[0] ?? '—'}
                </span>
                <span role="cell" className="ap-ranking__skill-score">
                  {entry.skills[1] ?? '—'}
                </span>
                <span role="cell">
                  <button
                    type="button"
                    className="ap-ranking__expand"
                    aria-label={`${open ? 'Скрыть' : 'Показать'} подробности: ${entry.name}`}
                    aria-expanded={open}
                    onClick={() => {
                      setExpanded(open ? null : entry.id);
                    }}
                  >
                    <ChevronDown size={20} aria-hidden="true" />
                  </button>
                </span>
              </div>
              {open && (
                <div className="ap-ranking__detail-row" role="row">
                  <div
                    className="ap-ranking__detail-cell"
                    role="cell"
                    aria-colspan={6}
                  >
                    <div className="ap-ranking__detail">
                      <div className="ap-ranking__detail-intro">
                        <strong>{entry.name}</strong>
                        <span>
                          {entry.grade} класс · {entry.city}
                        </span>
                        <span className="ap-ranking__detail-change">
                          Изменение позиции: <Change value={entry.change} />
                        </span>
                        {entry.current && (
                          <Link to="/profile">Открыть профиль</Link>
                        )}
                      </div>
                      <div className="ap-ranking__skills">
                        <h2>Навыки</h2>
                        <div className="ap-ranking__skill-grid">
                          {entry.skills.map((value, index) => (
                            <div className="ap-ranking__skill" key={index}>
                              <div>
                                <span>
                                  {data.skills[index]?.name ??
                                    `Навык ${String(index + 1)}`}
                                </span>
                                <strong>{value}</strong>
                              </div>
                              <div className="ap-ranking__track">
                                <span style={{ width: `${String(value)}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!visible.length && (
        <div className="ap-ranking__empty">
          <h2>Никого не нашли</h2>
          <p>Попробуйте другое имя или выберите все классы.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setGrade('all');
            }}
          >
            Сбросить фильтры
          </button>
        </div>
      )}
      <p className="ap-ranking__note">
        Рейтинг основан на демонстрационных данных и не является официальным
        результатом ОРТ.
      </p>
    </section>
  );
}
