import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, ListChecks } from 'lucide-react';
import { bankSectionsOptions, sectionLabels } from '@/entities/learning';
import { emptyBookIllustration } from '@/shared/illustrations';
import { Button, Dropdown, Skeleton } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
import {
  courseCategories,
  courseDirections,
  publishedSubjectDirections,
  questionCountLabel,
  type CourseCategory,
  type CourseDirection,
} from '../model/course-catalog';
import { CourseDetail } from './course-detail';
import './account-courses.css';

function CourseCard({
  direction,
  count,
  failed,
}: {
  direction: CourseDirection;
  count: number | undefined;
  failed: boolean;
}) {
  const category = courseCategories.find(
    (item) => item.id === direction.category,
  )?.label;
  return (
    <article className="courses-card">
      <Link
        to="/assignments"
        search={{ section: direction.id }}
        className="courses-card__link"
        aria-label={`Открыть направление: ${direction.title}`}
      >
        <div className="courses-art">
          <img src={direction.image} width="240" height="180" alt="" />
        </div>
        <div className="courses-card__body">
          <span className="courses-card__kind">
            {direction.examKind === 'subject'
              ? 'Предметный раздел'
              : 'Раздел ОРТ'}
          </span>
          <h2>{direction.title}</h2>
          <span className="courses-card__category">{category}</span>
          <p>{direction.description}</p>
          <div className="courses-card__footer">
            <span>
              <ListChecks size={17} aria-hidden="true" />
              {count === undefined
                ? failed
                  ? 'Статус тем недоступен'
                  : 'Проверяем темы…'
                : count > 0
                  ? questionCountLabel(count)
                  : 'Темы готовятся'}
            </span>
            <ArrowRight size={18} aria-hidden="true" />
          </div>
        </div>
      </Link>
    </article>
  );
}

export function AccountCourses({ section }: { section?: string }) {
  const sections = useQuery(bankSectionsOptions());
  const [category, setCategory] = useState<CourseCategory>('all');
  const [sort, setSort] = useState('default');
  const extras: CourseDirection[] = (sections.data ?? [])
    .filter(
      (item) =>
        !courseDirections.some((direction) => direction.id === item.section),
    )
    .map(
      (item) =>
        publishedSubjectDirections[item.section] ?? {
          id: item.section,
          title: sectionLabels[item.section] ?? item.section,
          description:
            'Посмотрите опубликованные темы этого раздела банка заданий ОРТ.',
          category: 'other',
          image: emptyBookIllustration,
        },
    );
  const directions = [...courseDirections, ...extras];
  const getCount = (id: string) =>
    sections.isSuccess
      ? (sections.data.find((item) => item.section === id)?.count ?? 0)
      : undefined;
  const selected = directions.find((direction) => direction.id === section);
  if (section && selected)
    return (
      <div className="account-courses">
        <p className="courses-demo-note">
          Демо каталога: полные курсы пока не подключены. Темы и задания
          загружаются из банка ОРТ.
        </p>
        <CourseDetail key={selected.id} direction={selected} />
      </div>
    );
  if (section && sections.isSuccess && !selected)
    return (
      <div className="account-courses">
        <p className="courses-demo-note">
          Демо каталога: полные курсы пока не подключены. Темы и задания
          загружаются из банка ОРТ.
        </p>
        <Link className="courses-back" to="/assignments">
          <ArrowLeft size={18} aria-hidden="true" /> Все направления
        </Link>
        <div className="courses-empty">
          <h1>Раздел не найден</h1>
          <p>Вернитесь в каталог и выберите доступное направление.</p>
        </div>
      </div>
    );
  const visible = directions.filter(
    (direction) => category === 'all' || direction.category === category,
  );
  if (sort === 'title')
    visible.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  if (sort === 'questions')
    visible.sort((a, b) => (getCount(b.id) ?? 0) - (getCount(a.id) ?? 0));
  const reset = () => {
    setCategory('all');
  };
  return (
    <div className="account-courses">
      <p className="courses-demo-note">
        Демо каталога: полные курсы пока не подключены. Темы и задания
        загружаются из банка ОРТ.
      </p>
      <header className="courses-heading">
        <h1>Курсы</h1>
        <p>
          Выберите раздел основного ОРТ или предметного теста и посмотрите
          опубликованные темы.
        </p>
      </header>
      <div className="courses-toolbar">
        <div
          className="courses-categories"
          role="group"
          aria-label="Направления подготовки"
        >
          {courseCategories
            .filter(
              (item) =>
                item.id === 'all' ||
                directions.some((direction) => direction.category === item.id),
            )
            .map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={category === item.id}
                onClick={() => {
                  setCategory(item.id);
                }}
              >
                {item.label}
              </button>
            ))}
        </div>
        <div className="courses-controls">
          <Dropdown
            className="courses-sort"
            label="Сортировка направлений"
            value={sort}
            onValueChange={setSort}
            options={[
              { value: 'default', label: 'По порядку' },
              { value: 'title', label: 'По названию' },
              { value: 'questions', label: 'Больше заданий' },
            ]}
          />
        </div>
      </div>
      {sections.isError && (
        <div className="courses-notice" role="alert">
          <div>
            <h2>Не удалось проверить доступность тем</h2>
            <p>{errorMessage(sections.error)}</p>
          </div>
          <Button variant="outline" onClick={() => void sections.refetch()}>
            Повторить
          </Button>
        </div>
      )}
      <div className="courses-catalog" aria-busy={sections.isPending}>
        {sections.isPending ? (
          <div className="courses-grid" role="status">
            {courseDirections.map((direction) => (
              <div
                className="courses-card courses-card--loading"
                key={direction.id}
              >
                <Skeleton className="courses-skeleton-art" />
                <Skeleton
                  style={{ height: 24, margin: '20px 12px', width: '70%' }}
                />
                <Skeleton
                  style={{ height: 60, margin: '12px', width: '85%' }}
                />
              </div>
            ))}
            <span className="sr-only">Загружаем направления…</span>
          </div>
        ) : visible.length ? (
          <div className="courses-grid">
            {visible.map((direction) => (
              <CourseCard
                key={direction.id}
                direction={direction}
                count={getCount(direction.id)}
                failed={sections.isError}
              />
            ))}
          </div>
        ) : (
          <div className="courses-empty" role="status">
            <img src={emptyBookIllustration} width="120" height="90" alt="" />
            <h2>
              {sections.isError
                ? 'Доступность тем пока неизвестна'
                : 'В этой категории нет направлений'}
            </h2>
            <p>
              {sections.isError
                ? 'Повторите загрузку или посмотрите все направления.'
                : 'Выберите другой предмет или посмотрите все направления.'}
            </p>
            <Button variant="outline" onClick={reset}>
              Показать все направления
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
