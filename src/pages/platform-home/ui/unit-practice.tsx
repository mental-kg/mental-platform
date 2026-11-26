import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Clock3 } from 'lucide-react';
import {
  learnPathOptions,
  learnSubjectsOptions,
  subjectSchema,
  unitLocked,
  type LearnSubject,
} from '@/entities/learning-path';
import { LearnStartButton } from '@/features/learn-activity';
import { Button, LoadingState } from '@/shared/ui';
import './unit-practice.css';

export function UnitPractice() {
  const [subject, setSubject] = useState<LearnSubject>('math');
  const subjects = useQuery(learnSubjectsOptions());
  const path = useQuery(learnPathOptions(subject));
  const units =
    path.data?.sections
      .flatMap((section) => section.units)
      .filter((unit) => !unitLocked(unit.state)) ?? [];
  return (
    <section
      className="learn-content-card unit-practice"
      aria-labelledby="unit-practice-heading"
    >
      <header>
        <h2 id="unit-practice-heading">Тренировка по юниту</h2>
        <LearnStartButton
          className="learn-button"
          variant="outline"
          action={{ kind: 'warmup' }}
        >
          <Clock3 size={18} aria-hidden="true" /> Разминка 5 минут
        </LearnStartButton>
      </header>
      <label className="learn-section-select">
        Предмет
        <select
          value={subject}
          disabled={!subjects.data}
          onChange={(event) => {
            const parsed = subjectSchema.safeParse(event.target.value);
            if (parsed.success) setSubject(parsed.data);
          }}
        >
          {(subjects.data?.items ?? (path.data ? [path.data.subject] : [])).map(
            (item) => (
              <option key={item.slug} value={item.slug}>
                {item.title}
              </option>
            ),
          )}
        </select>
      </label>
      {path.isPending && <LoadingState text="Загружаем юниты…" />}
      {path.isError && (
        <p role="status">
          Не удалось загрузить юниты.{' '}
          <Button variant="ghost" onClick={() => void path.refetch()}>
            Повторить
          </Button>
        </p>
      )}
      {path.isSuccess && units.length === 0 && (
        <p>
          Доступные юниты появятся по мере обучения.{' '}
          <Link className="text-link" to="/path" search={{ subject }}>
            К пути
          </Link>
        </p>
      )}
      <ul>
        {units.map((unit) => (
          <li key={unit.slug}>
            <span>{unit.title}</span>
            <LearnStartButton
              className="learn-button"
              variant="outline"
              action={{ kind: 'practice', slug: unit.slug }}
              aria-label={`Тренироваться · ${unit.title}`}
            >
              Тренироваться
            </LearnStartButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
