import type { CSSProperties, RefObject } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, BookOpen, ChevronRight } from 'lucide-react';
import {
  unitClosed,
  unitLocked,
  type LearnPath,
  type LearnSection,
  type LearnUnit,
} from '@/entities/learning-path';
import { LearnStartButton } from '@/features/learn-activity';
import { Button } from '@/shared/ui';
import { unitColors } from '../model/path-layout';
import { pathInk } from '../model/path-ink';

type BannerProps = {
  path: LearnPath;
  section: LearnSection | undefined;
  unit: LearnUnit | undefined;
  isCurrent: boolean;
  checkpoint: boolean;
  theoryStep: boolean;
  hasNotes: boolean;
  onSelect: (slug: string) => void;
  bannerRef: RefObject<HTMLElement | null>;
};

export function PathBanner({
  path,
  section,
  unit,
  isCurrent,
  checkpoint,
  theoryStep,
  hasNotes,
  onSelect,
  bannerRef,
}: BannerProps) {
  const { subject } = path;
  const color = checkpoint
    ? section?.sectionTest.color
    : (unit?.color ?? section?.sectionTest.color);
  const ink = color ? pathInk(color) : undefined;
  const style =
    color && ink
      ? ({
          ...unitColors(color),
          '--banner-surface': ink.background,
          '--banner-action-ink': ink.onWhite,
        } as CSSProperties)
      : undefined;
  const launchLabel =
    unit?.state === 'available' ? 'Начать занятие' : 'Продолжить занятие';
  const title =
    checkpoint && section
      ? section.sectionTest.title
      : (unit?.title ??
        (subject.unitsTotal > 0 && subject.unitsClosed === subject.unitsTotal
          ? 'Все темы пройдены'
          : (section?.title ?? subject.title)));
  const readUnit =
    !checkpoint &&
    unit &&
    (unitClosed(unit.state) || (isCurrent && (hasNotes || theoryStep)))
      ? unit
      : undefined;
  return (
    <section
      ref={bannerRef}
      className="learn-unit-banner"
      aria-label="Прогресс по предмету"
      style={style}
    >
      <div className="learn-unit-banner__heading">
        <p>
          {section
            ? title === section.title
              ? section.label
              : `${section.label} · ${section.title}`
            : subject.title}
        </p>
        <h1>{title}</h1>
        <div className="learn-path-count">
          <strong>
            {subject.unitsClosed} / {subject.unitsTotal}
          </strong>
          <span>тем пройдено</span>
        </div>
      </div>
      <div className="learn-unit-banner__actions">
        {checkpoint && section && (
          <LearnStartButton
            action={{ kind: 'section', slug: section.slug }}
            title="Начать тест"
          >
            <span>Начать тест</span>
            <ArrowRight size={17} aria-hidden="true" />
          </LearnStartButton>
        )}
        {!checkpoint &&
          unit &&
          (isCurrent && !unitLocked(unit.state) && !unitClosed(unit.state) ? (
            <LearnStartButton
              action={{ kind: 'unit', slug: unit.slug }}
              title={launchLabel}
            >
              <span>{launchLabel}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </LearnStartButton>
          ) : (
            <Button
              title="Открыть тему"
              onClick={() => {
                onSelect(unit.slug);
              }}
            >
              <span>Открыть тему</span>
              <ChevronRight size={17} aria-hidden="true" />
            </Button>
          ))}
        <Button asChild variant="outline">
          {readUnit ? (
            <Link
              to="/path/units/$slug/theory"
              params={{ slug: readUnit.slug }}
              search={isCurrent && theoryStep ? {} : { mode: 'read' }}
              title="Теория"
            >
              <BookOpen size={19} aria-hidden="true" />
              <span>Теория</span>
            </Link>
          ) : (
            <Link
              to="/library/$subject"
              params={{ subject: subject.slug }}
              title="Библиотека"
            >
              <BookOpen size={19} aria-hidden="true" />
              <span>Библиотека</span>
            </Link>
          )}
        </Button>
      </div>
      {subject.unitsTotal > 0 && (
        <progress
          className="learn-path-progress"
          aria-label="Пройденные темы"
          value={subject.unitsClosed}
          max={subject.unitsTotal}
        />
      )}
    </section>
  );
}
