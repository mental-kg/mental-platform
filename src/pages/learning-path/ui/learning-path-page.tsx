import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { BookOpen, CalendarDays } from 'lucide-react';
import { CharacterSceneView } from '@/entities/character-scene';
import {
  currentLearnUnit,
  learnDiagnosticOptions,
  learnForecastOptions,
  learnLibraryOptions,
  learnMeOptions,
  learnMistakesOptions,
  learnPathOptions,
  learnSubjectFromSlug,
  learnSubjectsOptions,
  learnTodayOptions,
  learnUnitOptions,
  mistakeCount,
  selectLearnSubject,
  type LearnPath,
  type LearnSubject,
} from '@/entities/learning-path';
import { LearnStartButton } from '@/features/learn-activity';
import { ApiError } from '@/shared/api';
import { Button, ErrorState, Sheet, Skeleton } from '@/shared/ui';
import { unitColors } from '../model/path-layout';
import { EarlyTest, PathNode, SectionTest } from './path-node';
import { LearnStats, TodayPanel } from './today-panel';
import './learning-path.css';

const palette: Record<LearnSubject, string> = {
  math: '#C98F00',
  analogies: '#7F5AF0',
  grammar: '#C2401F',
  reading: '#4F5BD5',
};

function PathLoading() {
  return (
    <div
      className="learn-path-loading"
      role="status"
      aria-label="Загружаем путь"
    >
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="learn-node" />
      ))}
    </div>
  );
}

export function LearningPathPage({
  subject: requested,
  unit: selected,
}: {
  subject?: string;
  unit?: string;
}) {
  const [todayOpen, setTodayOpen] = useState(false);
  const [diagnosticSkipped, setDiagnosticSkipped] = useState(false);
  const navigate = useNavigate();
  const plan = useQuery(learnTodayOptions());
  const subject = selectLearnSubject(requested, plan.data);
  const waitingForSubject = requested === undefined && plan.isPending;
  const path = useQuery({
    ...learnPathOptions(subject),
    enabled: !waitingForSubject,
  });
  const subjects = useQuery(learnSubjectsOptions());
  const me = useQuery(learnMeOptions());
  const mistakes = useQuery(learnMistakesOptions());
  const forecast = useQuery(learnForecastOptions());
  const diagnostic = useQuery(learnDiagnosticOptions());
  const active = currentLearnUnit(path.data, plan.data);
  const activeDetail = useQuery({
    ...learnUnitOptions(active?.slug ?? ''),
    enabled: Boolean(active),
  });
  const theoryStep =
    activeDetail.data?.currentStep === 'theory' ||
    activeDetail.data?.currentStep === 'rework_theory';
  const library = useQuery({
    ...learnLibraryOptions(subject),
    enabled: Boolean(active),
  });
  const hasNotes = library.data?.units.some(
    (unit) => unit.slug === active?.slug && unit.theory.length > 0,
  );
  const offerDiagnostic =
    !diagnosticSkipped &&
    !selected &&
    diagnostic.error instanceof ApiError &&
    diagnostic.error.code === 'learn_diagnostic_not_found' &&
    path.data?.sections.every((section) =>
      section.units.every(
        (unit) => unit.state === 'available' || unit.state === 'locked',
      ),
    );
  const extra = new Set<LearnSubject>();
  for (const item of plan.data?.items ?? [])
    if (item.subjectSlug && item.subjectSlug !== subject)
      extra.add(item.subjectSlug);
  for (const slug of forecast.data?.focusUnits.slice(0, 3) ?? []) {
    const other = learnSubjectFromSlug(slug);
    if (other && other !== subject) extra.add(other);
  }
  const related = useQueries({ queries: Array.from(extra, learnPathOptions) });
  const paths = [path.data, ...related.map((query) => query.data)].filter(
    (data): data is LearnPath => !!data,
  );
  const activeSection = path.data?.sections.find((section) =>
    section.units.some((unit) => unit.slug === active?.slug),
  );
  const rail = {
    plan: plan.data,
    forecast: forecast.data,
    mistakes: mistakeCount(mistakes.data),
    paths,
  };
  const road = useRef<HTMLDivElement>(null);
  const lastScroll = useRef<{ subject: LearnSubject; target: string }>(null);
  const target = selected ?? active?.slug;

  useEffect(() => {
    if (
      !target ||
      offerDiagnostic ||
      (lastScroll.current?.subject === subject &&
        (!selected || lastScroll.current.target === target))
    )
      return;
    const row = Array.from(
      road.current?.querySelectorAll<HTMLElement>('[data-learn-node]') ?? [],
    ).find((element) => element.dataset.learnNode === target);
    if (!row) return;
    lastScroll.current = { subject, target };
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (!reduced || selected)
      row.scrollIntoView({
        block: 'center',
        behavior: reduced ? 'instant' : 'smooth',
      });
  }, [offerDiagnostic, selected, target, path.data, subject]);

  const selectUnit = useCallback(
    (unit: string | undefined) => {
      void navigate({
        to: '/path',
        search: unit ? { subject, unit } : { subject },
        replace: true,
        resetScroll: false,
      });
    },
    [navigate, subject],
  );

  if (path.isError) {
    return (
      <ErrorState
        title="Не удалось загрузить путь"
        error={path.error}
        onRetry={() => void path.refetch()}
      />
    );
  }
  return (
    <div className="learn-path-page">
      <div className="learn-path-main">
        <div className="learn-path-heading">
          <h1>Мой путь</h1>
          <nav className="learn-subject-tabs" aria-label="Предметы">
            {(
              subjects.data?.items ?? (path.data ? [path.data.subject] : [])
            ).map((item) => (
              <Link
                key={item.slug}
                to="/path"
                search={{ subject: item.slug }}
                aria-current={subject === item.slug ? 'page' : undefined}
              >
                <i
                  style={{ background: palette[item.slug] }}
                  aria-hidden="true"
                />
                {item.title}
              </Link>
            ))}
          </nav>
        </div>
        <div className="learn-mobile-today">
          {me.data && <LearnStats me={me.data} />}
          <Sheet
            open={todayOpen}
            onOpenChange={setTodayOpen}
            title="Сегодня"
            description="План и прогноз подготовки"
            closeLabel="Закрыть план"
            trigger={
              <Button className="learn-button" variant="outline">
                <CalendarDays size={16} aria-hidden="true" /> Сегодня
              </Button>
            }
          >
            <TodayPanel
              {...rail}
              onOpenUnit={() => {
                setTodayOpen(false);
              }}
            />
          </Sheet>
        </div>
        {path.isPending && <PathLoading />}
        {offerDiagnostic && path.data && (
          <section className="learn-diagnostic-offer">
            {path.data.subject.character.isActive && active && (
              <CharacterSceneView
                subject={subject}
                sceneKey={active.animationKey}
              />
            )}
            <h2>Начни с диагностики</h2>
            <p>
              За 15 минут мы узнаем, что ты уже знаешь, и подберём твой путь.
            </p>
            <div>
              <Button asChild className="learn-button">
                <Link to="/path/diagnostic">Начать диагностику</Link>
              </Button>
              {active && (
                <LearnStartButton
                  variant="outline"
                  action={{ kind: 'unit', slug: active.slug }}
                >
                  Начать с первого юнита
                </LearnStartButton>
              )}
              <button
                className="learn-text-button"
                type="button"
                onClick={() => {
                  setDiagnosticSkipped(true);
                }}
              >
                Посмотреть путь
              </button>
            </div>
          </section>
        )}
        {path.data && !offerDiagnostic && (
          <>
            {active && activeSection && (
              <div
                className="learn-unit-banner"
                style={unitColors(active.color)}
              >
                <div>
                  <p>
                    {activeSection.label} · Юнит {active.number}
                  </p>
                  <h2>{active.title}</h2>
                </div>
                <Button asChild variant="outline">
                  {hasNotes || theoryStep ? (
                    <Link
                      to="/path/units/$slug/theory"
                      params={{ slug: active.slug }}
                      search={theoryStep ? {} : { mode: 'read' }}
                    >
                      <BookOpen size={17} aria-hidden="true" /> Теория
                    </Link>
                  ) : (
                    <Link to="/library/$subject" params={{ subject }}>
                      <BookOpen size={17} aria-hidden="true" /> Библиотека
                    </Link>
                  )}
                </Button>
              </div>
            )}
            <div className="learn-road" ref={road}>
              {path.data.sections.map((section) => (
                <section key={section.slug}>
                  <h2 className="learn-section-title">
                    {section.label} · {section.title}
                  </h2>
                  <EarlyTest section={section} />
                  <ul className="learn-node-list">
                    {section.units.map((unit, index) => (
                      <PathNode
                        key={unit.slug}
                        unit={unit}
                        section={section}
                        index={index}
                        subject={subject}
                        current={unit.slug === active?.slug}
                        selected={unit.slug === selected}
                        onSelect={selectUnit}
                        character={path.data.subject.character.isActive}
                      />
                    ))}
                    <SectionTest
                      section={section}
                      subject={subject}
                      character={path.data.subject.character.isActive}
                    />
                  </ul>
                </section>
              ))}
              {path.data.sections.length === 0 && (
                <p>Для этого предмета пока нет опубликованных юнитов.</p>
              )}
            </div>
          </>
        )}
      </div>
      <aside className="learn-path-rail" aria-label="План и прогноз">
        {me.data && <LearnStats me={me.data} />}
        <TodayPanel {...rail} />
      </aside>
    </div>
  );
}
