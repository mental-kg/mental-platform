import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react';
import {
  currentLearnUnit,
  learnDiagnosticOptions,
  learnForecastOptions,
  learnLibraryOptions,
  learnMeOptions,
  learnPathOptions,
  learnSubjectFromSlug,
  learnSubjectsOptions,
  learnTodayOptions,
  learnUnitOptions,
  selectLearnSubject,
  type LearnPath,
  type LearnSubject,
  subjectSchema,
} from '@/entities/learning-path';
import { ReminderPrompt } from '@/features/reminder-channels';
import { ApiError } from '@/shared/api';
import { Dropdown, ErrorState, Skeleton } from '@/shared/ui';
import { pathOffset, sectionSceneIndices } from '../model/path-layout';
import { EarlyTest, PathNode, SectionTest } from './path-node';
import { ExamCountdown, TodayPanel } from './today-panel';
import { usePathUnlock } from '../model/use-path-unlock';
import { useBannerSection } from '../model/use-banner-section';
import { PathBanner } from './path-banner';
import './learning-path.css';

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
  const navigate = useNavigate();
  const plan = useQuery(learnTodayOptions());
  const requestedSubject = requested ?? learnSubjectFromSlug(selected);
  const subject = selectLearnSubject(requestedSubject, plan.data);
  const waitingForSubject = requestedSubject === undefined && plan.isPending;
  const path = useQuery({
    ...learnPathOptions(subject),
    enabled: !waitingForSubject,
  });
  const subjects = useQuery(learnSubjectsOptions());
  const me = useQuery(learnMeOptions());
  const forecast = useQuery(learnForecastOptions());
  const diagnostic = useQuery(learnDiagnosticOptions());
  const active = currentLearnUnit(path.data, undefined);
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
    Boolean(active) &&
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
  const checkpoint = !active
    ? path.data?.sections.find(
        (section) => section.sectionTest.status === 'test_available',
      )
    : undefined;
  const currentSlug =
    active?.slug ?? (checkpoint && 'section:' + checkpoint.slug);
  const road = useRef<HTMLDivElement>(null);
  const banner = useRef<HTMLElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLElement>(null);
  const sectionSlug = useBannerSection(path.data, banner, road);
  const unlock = usePathUnlock(subject, path.data);
  const waitingToReveal = unlock && unlock.phase !== 'reveal';
  const sceneUnit = waitingToReveal ? unlock.closed : active?.slug;
  const previousSection = waitingToReveal
    ? path.data?.sections.find((s) =>
        s.units.some((u) => u.slug === unlock.closed),
      )
    : undefined;
  const visibleSection =
    previousSection ??
    path.data?.sections.find((s) => s.slug === sectionSlug) ??
    activeSection ??
    checkpoint ??
    path.data?.sections[0];
  const bannerUnit =
    previousSection?.units.find((u) => u.slug === unlock?.closed) ??
    (visibleSection === activeSection
      ? active
      : sectionSlug
        ? visibleSection?.units[0]
        : undefined);
  const subjectOptions = (
    subjects.data?.items ?? (path.data ? [path.data.subject] : [])
  )
    .filter((item) => item.published)
    .map(({ slug, title }) => ({ value: slug, label: title }));
  useEffect(() => {
    const panel = rail.current;
    const toolbar = tools.current;
    const layout = panel?.parentElement;
    if (!layout || !toolbar) return;
    const measure = () => {
      const toolsHeight = toolbar.offsetHeight;
      layout.style.setProperty(
        '--subject-tools-height',
        `${String(toolsHeight)}px`,
      );
      layout.dataset.sticky = String(
        panel.offsetHeight + toolsHeight + 60 <= window.innerHeight,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(toolbar);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  const [returnDirection, setReturnDirection] = useState<'up' | 'down' | null>(
    null,
  );
  useEffect(() => {
    const current = road.current?.querySelector<HTMLElement>(
      '[aria-current="step"].learn-map-step',
    );
    if (!current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry)
        setReturnDirection(
          entry.isIntersecting
            ? null
            : entry.boundingClientRect.top < 0
              ? 'up'
              : 'down',
        );
    });
    observer.observe(current);
    return () => {
      observer.disconnect();
    };
  }, [currentSlug]);

  function returnToCurrent() {
    const current = road.current?.querySelector<HTMLElement>(
      '[aria-current="step"].learn-map-step',
    );
    current?.focus({ preventScroll: true });
    current?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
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

  return (
    <div className="learn-path-page" data-subject={subject}>
      <div className="learn-path-tools" ref={tools}>
        {subjectOptions.length ? (
          <Dropdown
            label="Предмет"
            className="learn-subject-switch"
            value={subject}
            options={subjectOptions}
            onValueChange={(value) => {
              const parsed = subjectSchema.safeParse(value);
              if (parsed.success)
                void navigate({
                  to: '/path',
                  search: { subject: parsed.data },
                });
            }}
          />
        ) : subjects.isPending ? (
          <Skeleton className="learn-subject-placeholder" />
        ) : null}
        {me.data && <ExamCountdown me={me.data} />}
        {subjects.isError && (
          <button
            type="button"
            className="learn-text-button"
            onClick={() => void subjects.refetch()}
          >
            Загрузить предметы ещё раз
          </button>
        )}
      </div>
      <div className="learn-path-main">
        <ReminderPrompt />
        {path.isError && (
          <ErrorState
            title="Не удалось загрузить путь"
            error={path.error}
            onRetry={() => void path.refetch()}
          />
        )}
        {path.isPending && <PathLoading />}
        {path.data && (
          <>
            <PathBanner
              path={path.data}
              section={visibleSection}
              unit={bannerUnit}
              isCurrent={Boolean(
                bannerUnit && bannerUnit.slug === active?.slug,
              )}
              checkpoint={Boolean(
                checkpoint && visibleSection === checkpoint && !waitingToReveal,
              )}
              theoryStep={theoryStep}
              hasNotes={Boolean(hasNotes)}
              onSelect={selectUnit}
              bannerRef={banner}
            />
            {offerDiagnostic && (
              <details className="learn-diagnostic-offer">
                <summary>
                  Диагностика · 15 минут{' '}
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <p>Ответь на вопросы, чтобы подобрать темы для занятий.</p>
                <Link to="/path/diagnostic">Начать диагностику</Link>
              </details>
            )}
            <div className="learn-road" ref={road}>
              {path.data.sections.map((section, sectionIndex, sections) => {
                const firstIndex = sections
                  .slice(0, sectionIndex)
                  .reduce(
                    (total, previous) => total + previous.units.length + 1,
                    0,
                  );
                const scenes = sectionSceneIndices(
                  section.units,
                  firstIndex,
                  sceneUnit,
                );
                const headingId = `path-heading-${section.slug}`;
                const showCharacters = path.data.subject.character.isActive;
                return (
                  <section
                    key={section.slug}
                    data-path-section={section.slug}
                    aria-labelledby={headingId}
                  >
                    <h2 id={headingId} className="learn-section-title">
                      {section.label} · {section.title}
                    </h2>
                    <ul className="learn-node-list">
                      {section.units.map((unit, index) => {
                        const offset = pathOffset(firstIndex + index);
                        return (
                          <PathNode
                            key={unit.slug}
                            unit={unit}
                            section={section}
                            offset={offset}
                            subject={subject}
                            current={unit.slug === active?.slug}
                            selected={unit.slug === selected}
                            onSelect={selectUnit}
                            showScene={
                              showCharacters &&
                              scenes.has(index) &&
                              !(waitingToReveal && unlock.next === unit.slug)
                            }
                            unlock={unlock}
                          />
                        );
                      })}
                      <SectionTest
                        section={section}
                        current={section === checkpoint}
                        subject={subject}
                        showScene={
                          showCharacters &&
                          !(
                            waitingToReveal &&
                            unlock.next === `section:${section.slug}`
                          )
                        }
                        offset={pathOffset(firstIndex + section.units.length)}
                        selected={selected === `section:${section.slug}`}
                        onSelect={selectUnit}
                        unlock={unlock}
                      />
                    </ul>
                    <EarlyTest section={section} />
                  </section>
                );
              })}
              {path.data.sections.length === 0 && (
                <p>Для этого предмета пока нет опубликованных юнитов.</p>
              )}
              {currentSlug && returnDirection && !selected && (
                <button
                  type="button"
                  className="learn-return-current"
                  onClick={returnToCurrent}
                  aria-label="К текущей теме"
                  title="К текущей теме"
                >
                  {returnDirection === 'up' ? (
                    <ArrowUp aria-hidden="true" />
                  ) : (
                    <ArrowDown aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </>
        )}
      </div>
      <aside ref={rail} className="learn-path-rail" aria-label="План и прогноз">
        <TodayPanel paths={paths} />
      </aside>
    </div>
  );
}
