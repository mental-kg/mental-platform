import { useEffect, useId, useRef, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Check, Trophy } from 'lucide-react';
import { CharacterSceneView } from '@/entities/character-scene';
import {
  learnUnitOptions,
  unitClosed,
  unitLocked,
  type LearnSection,
  type LearnSubject,
  type LearnUnit,
} from '@/entities/learning-path';
import {
  LearnActionError,
  LearnStartButton,
  useLearnStart,
} from '@/features/learn-activity';
import { Button, ConfirmDialog, Sheet } from '@/shared/ui';
import {
  nodeState,
  pathOffset,
  stepLabels,
  stepPosition,
  unitColors,
} from '../model/path-layout';
import { useCompactPath } from '../model/use-compact-path';

function UnitDetails({
  unit,
  subject,
}: {
  unit: LearnUnit;
  subject: LearnSubject;
}) {
  const detail = useQuery(learnUnitOptions(unit.slug));
  const actual = detail.data ?? unit;
  const closed = unitClosed(actual.state);
  const locked = unitLocked(actual.state);
  const base = detail.data?.prerequisites.find(
    (item) => !unitClosed(item.state),
  );
  const step = detail.data?.currentStep;
  const progress = stepPosition(step);
  return (
    <>
      {actual.closedByTest && (
        <p className="learn-node-card__note">Закрыт по тесту секции</p>
      )}
      {!closed && actual.reason && (
        <p className="learn-node-card__note">{actual.reason}</p>
      )}
      {locked && base && (
        <p className="learn-node-card__note">
          Сначала пройди{' '}
          <Link to="/path" search={{ subject, unit: base.slug }}>
            «{base.title}»
          </Link>
          .
        </p>
      )}
      {progress >= 0 && !locked && (
        <ol className="learn-steps" aria-label="Шаги юнита">
          {['entry', 'theory', 'practice', 'mini_test'].map((key, index) => (
            <li
              key={key}
              aria-current={index === progress ? 'step' : undefined}
            >
              {index < progress && <Check size={14} aria-label="Готово" />}
              {stepLabels[key]}
            </li>
          ))}
        </ol>
      )}
      {step && progress < 0 && !locked && (
        <p>{stepLabels[step] ?? 'Текущий шаг'}</p>
      )}
      <div className="learn-node-card__actions">
        {closed && (
          <LearnStartButton
            className="learn-node-card__action"
            action={{ kind: 'practice', slug: unit.slug }}
          >
            Тренировка
          </LearnStartButton>
        )}
        {closed && (
          <Button asChild className="learn-node-card__action" variant="outline">
            <Link
              to="/path/units/$slug/theory"
              params={{ slug: unit.slug }}
              search={{ mode: 'read' }}
            >
              Теория
            </Link>
          </Button>
        )}
        {!locked && !closed && detail.data?.currentStep && (
          <LearnStartButton
            className="learn-node-card__action"
            action={{ kind: 'unit', slug: unit.slug }}
          >
            {actual.state === 'available'
              ? 'Начать'
              : actual.state === 'needs_help'
                ? 'Попробовать снова'
                : actual.state === 'reopened'
                  ? 'Доработать'
                  : 'Продолжить'}
          </LearnStartButton>
        )}
        {detail.isPending && <p role="status">Загружаем шаг…</p>}
        {detail.isError && (
          <button
            type="button"
            className="learn-text-button"
            onClick={() => void detail.refetch()}
          >
            Повторить загрузку
          </button>
        )}
      </div>
    </>
  );
}

export function PathNode({
  unit,
  section,
  index,
  subject,
  current,
  selected,
  onSelect,
  character,
}: {
  unit: LearnUnit;
  section: LearnSection;
  index: number;
  subject: LearnSubject;
  current: boolean;
  selected: boolean;
  onSelect: (slug: string | undefined) => void;
  character: boolean;
}) {
  const compact = useCompactPath();
  const node = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const panelId = useId();
  const { Icon, label } = nodeState[unit.state];
  const locked = unitLocked(unit.state);
  const offset = pathOffset(index);
  const detail = useQuery({ ...learnUnitOptions(unit.slug), enabled: current });
  const progress = stepPosition(detail.data?.currentStep);
  const prompt = unit.state === 'available' ? 'Начать' : 'Продолжить';

  useEffect(() => {
    if (!selected || compact) return;
    panel.current?.focus({ preventScroll: true });
    function dismiss(event: PointerEvent) {
      if (
        event.target instanceof Element &&
        !event.target.closest('[data-learn-node]')
      ) {
        onSelect(undefined);
        if (
          !event.target.closest(
            'button, a, input, select, textarea, [tabindex]',
          )
        )
          node.current?.focus({ preventScroll: true });
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onSelect(undefined);
      node.current?.focus({ preventScroll: true });
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [compact, onSelect, selected]);

  const trigger = (
    <button
      ref={node}
      type="button"
      className="learn-node"
      data-locked={locked}
      aria-label={`Юнит ${String(unit.number)}. ${unit.title}. ${label}${current ? `. ${prompt}` : ''}`}
      aria-expanded={selected}
      aria-controls={selected && !compact ? panelId : undefined}
      aria-haspopup="dialog"
      onClick={
        compact
          ? undefined
          : () => {
              onSelect(selected ? undefined : unit.slug);
            }
      }
    >
      {current && (
        <span className="learn-node__tip" aria-hidden="true">
          {prompt}
        </span>
      )}
      {current && progress > 0 && (
        <span
          aria-hidden="true"
          className="learn-node__progress"
          style={
            {
              '--progress': `${String((progress / 4) * 100)}%`,
            } as CSSProperties
          }
        />
      )}
      <Icon aria-hidden="true" size={28} strokeWidth={2.5} />
    </button>
  );
  const caption = `${section.label} · Юнит ${String(unit.number)}`;
  return (
    <li
      data-learn-node={unit.slug}
      data-current={current}
      data-selected={selected && !compact}
      data-side={offset.wide > 0 ? 'left' : 'right'}
      className="learn-node-row"
      style={
        {
          ...unitColors(unit.color),
          '--node-offset': `${String(offset.wide)}px`,
          '--node-narrow-offset': `${String(offset.narrow)}px`,
        } as CSSProperties
      }
    >
      {current && character && (
        <CharacterSceneView
          className="learn-node-scene"
          subject={subject}
          sceneKey={unit.animationKey}
        />
      )}
      <div className="learn-node-position">
        {compact ? (
          <Sheet
            open={selected}
            onOpenChange={(open) => {
              onSelect(open ? unit.slug : undefined);
            }}
            trigger={trigger}
            description={caption}
            title={unit.title}
            closeLabel="Закрыть карточку юнита"
          >
            <div className="learn-sheet-details">
              <UnitDetails unit={unit} subject={subject} />
            </div>
          </Sheet>
        ) : (
          trigger
        )}
        {selected && !compact && (
          <div
            className="learn-node-card"
            role="dialog"
            tabIndex={-1}
            id={panelId}
            aria-labelledby={titleId}
            ref={panel}
          >
            <p className="learn-node-card__caption">{caption}</p>
            <h3 id={titleId}>{unit.title}</h3>
            <UnitDetails unit={unit} subject={subject} />
          </div>
        )}
      </div>
    </li>
  );
}

export function SectionTest({
  section,
  subject,
  character,
}: {
  section: LearnSection;
  subject: LearnSubject;
  character: boolean;
}) {
  const { sectionTest: test } = section;
  const ready = test.status === 'test_available';
  const passed = test.status === 'passed';
  return (
    <li className="learn-section-test" style={unitColors(test.color)}>
      <span
        className="learn-node learn-node--test"
        data-locked={!ready && !passed}
      >
        {passed ? <Check aria-hidden="true" /> : <Trophy aria-hidden="true" />}
      </span>
      <p>{passed ? 'Тест секции сдан' : test.title}</p>
      {ready && (
        <LearnStartButton
          className="learn-button"
          action={{ kind: 'section', slug: section.slug }}
        >
          Начать тест
        </LearnStartButton>
      )}
      {test.status === 'open' && <small>Откроется после юнитов секции</small>}
      {test.status === 'rework' && (
        <>
          <small>При необходимости доработай юниты секции.</small>
          <LearnStartButton
            variant="outline"
            action={{ kind: 'section', slug: section.slug }}
          >
            Повторить тест
          </LearnStartButton>
        </>
      )}
      {ready && character && (
        <CharacterSceneView
          className="learn-test-scene"
          subject={subject}
          sceneKey={test.animationKey}
        />
      )}
    </li>
  );
}

export function EarlyTest({ section }: { section: LearnSection }) {
  const start = useLearnStart();
  if (section.sectionTest.status !== 'open') return null;
  return (
    <div className="learn-early-test">
      <ConfirmDialog
        disabled={start.isPending}
        trigger="Сдать досрочно?"
        title="Начать тест секции?"
        description="Если сдашь тест, юниты секции с хорошим результатом будут засчитаны. Время и количество вопросов появятся после начала."
        confirmLabel="Начать тест"
        cancelLabel="Не сейчас"
        onConfirm={() => {
          start.mutate({ kind: 'section', slug: section.slug });
        }}
      />
      {start.isPending && <span role="status">Открываем тест…</span>}
      <LearnActionError error={start.error} />
    </div>
  );
}
