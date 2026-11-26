import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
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
import { ConfirmDialog } from '@/shared/ui';
import { stepLabels, stepPosition } from '../model/path-layout';
import { pathInk } from '../model/path-ink';
import { nodeVisual, type PathIcon } from '../model/path-node-visual';
import type { PathUnlock } from '../model/use-path-unlock';
import { NodePopover } from './node-popover';
import { NodeGlyph, NodeRing } from './path-node-glyph';
import './path-node.css';

function UnitDetails({
  unit,
  subject,
}: {
  unit: LearnUnit;
  subject: LearnSubject;
}) {
  const detail = useQuery(learnUnitOptions(unit.slug));
  const actual = detail.data ?? unit;
  const state = actual.state;
  const closed = unitClosed(state),
    locked = unitLocked(state);
  const base = detail.data?.prerequisites.find(
    (item) => !unitClosed(item.state),
  );
  const step = detail.data?.currentStep;
  const progress = stepPosition(step);
  const stages = ['Вход', 'Теория', 'Практика', 'Мини-тест'];
  const note = closed
    ? actual.closedByTest
      ? 'Юнит закрыт по тесту секции'
      : 'Юнит закрыт'
    : (actual.reason ??
      (locked
        ? 'Пройди юниты выше, чтобы открыть этот.'
        : progress >= 0
          ? `Шаг ${String(progress + 1)} из 4 · ${stages[progress] ?? ''}`
          : step
            ? stepLabels[step]
            : null));
  return (
    <>
      {note && <p className="pn-pop__sub">{note}</p>}
      {locked && base && (
        <p className="pn-pop__sub">
          Сначала пройди{' '}
          <Link to="/path" search={{ subject, unit: base.slug }}>
            «{base.title}»
          </Link>
          .
        </p>
      )}
      {!locked && !closed && progress >= 0 && (
        <ol className="pn-pop__steps" aria-label="Шаги юнита">
          {stages.map((stage, i) => (
            <li
              key={stage}
              className={i < progress ? 'is-done' : undefined}
              aria-current={i === progress ? 'step' : undefined}
            >
              <span className="sr-only">
                {stage}
                {i < progress ? ', готово' : ''}
              </span>
            </li>
          ))}
        </ol>
      )}
      {locked ? (
        <button className="pn-pop__btn" type="button" disabled>
          Закрыто
        </button>
      ) : closed ? (
        <>
          <LearnStartButton
            className="pn-pop__btn"
            action={{ kind: 'practice', slug: unit.slug }}
          >
            Повторить
          </LearnStartButton>
          <Link
            className="pn-pop__link"
            to="/path/units/$slug/theory"
            params={{ slug: unit.slug }}
            search={{ mode: 'read' }}
          >
            Теория
          </Link>
        </>
      ) : (
        step && (
          <LearnStartButton
            className="pn-pop__btn"
            action={{ kind: 'unit', slug: unit.slug }}
          >
            {nodeVisual[state].action}
          </LearnStartButton>
        )
      )}
      {detail.isPending && <p role="status">Загружаем шаг…</p>}
      {detail.isError && (
        <button
          className="pn-pop__btn"
          type="button"
          onClick={() => void detail.refetch()}
        >
          Повторить загрузку
        </button>
      )}
    </>
  );
}

type Selection = {
  subject: LearnSubject;
  showScene: boolean;
  offset: number;
  selected: boolean;
  onSelect: (slug: string | undefined) => void;
  unlock: PathUnlock | null;
};
type NodeProps = Selection & {
  slug: string;
  state: string;
  title: string;
  caption: string;
  label: string;
  icon: PathIcon;
  color: LearnUnit['color'];
  locked: boolean;
  current?: boolean;
  tip: string | undefined;
  badge?: string | null;
  done?: number | undefined;
  test?: boolean;
  animationKey: string;
  children: ReactNode;
};

function MapNode({
  slug,
  state,
  title,
  caption,
  label,
  icon,
  color,
  locked,
  current = false,
  tip,
  badge,
  done,
  test = false,
  offset,
  selected,
  onSelect,
  unlock,
  subject,
  showScene,
  animationKey,
  children,
}: NodeProps) {
  const anchor = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const [closing, setClosing] = useState(false);
  const [pressed, setPressed] = useState(false);
  const panelId = useId();
  const closedPhase = unlock?.closed === slug ? unlock.phase : null;
  const nextPhase = unlock?.next === slug ? unlock.phase : null;
  const waiting = nextPhase === 'fill' || nextPhase === 'check';
  const filling = closedPhase === 'fill';
  const reveal = nextPhase === 'reveal';
  const tipVisible = !!tip && !closedPhase && (!nextPhase || reveal);
  const ring =
    filling || (done !== undefined && !closedPhase && (!nextPhase || reveal));
  const ink = pathInk(color);
  const previousDone = useRef(done);
  const [fillStep, setFillStep] = useState<number>();
  useEffect(() => {
    const before = previousDone.current;
    previousDone.current = done;
    if (before === undefined || done === undefined || done <= before) return;
    const show = window.requestAnimationFrame(() => {
      setFillStep(before);
    });
    const clear = window.setTimeout(() => {
      setFillStep(undefined);
    }, 500);
    return () => {
      window.cancelAnimationFrame(show);
      window.clearTimeout(clear);
    };
  }, [done]);
  useEffect(() => {
    if (reveal)
      anchor.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [reveal]);
  useEffect(() => {
    if (selected) return;
    window.clearTimeout(closeTimer.current);
  }, [selected]);
  useEffect(
    () => () => {
      window.clearTimeout(closeTimer.current);
    },
    [],
  );
  const close = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    const finish = () => {
      onSelect(undefined);
      setClosing(false);
      anchor.current?.focus({ preventScroll: true });
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }
    setClosing(true);
    closeTimer.current = window.setTimeout(finish, 130);
  }, [onSelect]);
  return (
    <li
      className={
        'learn-node-row pn-row' +
        (test ? ' learn-section-test' : '') +
        (tipVisible || filling ? ' has-tip' : '')
      }
      data-learn-node={slug}
      data-state={state}
      data-current={current}
      data-selected={selected}
      data-side={offset > 0 ? 'left' : 'right'}
      data-has-scene={showScene || undefined}
      data-phase={closedPhase ?? nextPhase ?? undefined}
      style={
        {
          '--node-offset': String(offset) + 'px',
          '--c': color.main,
          '--d': color.shadow,
          '--pn-panel': ink.background,
          '--pn-ink-white': ink.onWhite,
        } as CSSProperties
      }
    >
      {showScene && (
        <CharacterSceneView
          className="learn-bend-scene learn-node-scene"
          subject={subject}
          sceneKey={animationKey}
          onPath
        />
      )}
      <div
        className={'learn-node-position pn-slot' + (selected ? ' is-open' : '')}
      >
        {ring && (
          <NodeRing
            done={filling ? 4 : (done ?? 0)}
            filling={filling ? unlock?.previousSteps : fillStep}
            appearing={reveal}
          />
        )}
        {tipVisible && (
          <span
            className={'pn-tip' + (reveal ? ' is-popping' : '')}
            aria-hidden="true"
          >
            {tip}
          </span>
        )}
        <button
          ref={anchor}
          className={[
            'learn-map-step pn-node',
            (locked || waiting) && 'is-locked',
            test && 'is-test',
            pressed && 'is-pressed',
            (nextPhase === 'unlock' || reveal) && 'is-unlocking',
            closedPhase === 'check' && 'is-completing',
          ]
            .filter(Boolean)
            .join(' ')}
          type="button"
          aria-label={label}
          aria-current={current ? 'step' : undefined}
          aria-expanded={selected}
          aria-haspopup="dialog"
          aria-controls={selected ? panelId : undefined}
          title={title}
          onPointerDown={() => {
            setPressed(true);
          }}
          onPointerUp={() => {
            setPressed(false);
          }}
          onPointerLeave={() => {
            setPressed(false);
          }}
          onPointerCancel={() => {
            setPressed(false);
          }}
          onClick={() => {
            if (selected) close();
            else {
              setClosing(false);
              onSelect(slug);
            }
          }}
        >
          <NodeGlyph
            icon={filling ? 'star' : waiting && !test ? 'lock' : icon}
          />
          {badge && (
            <span className="pn-badge" aria-hidden="true">
              {badge}
            </span>
          )}
        </button>
      </div>
      {selected && (
        <NodePopover
          anchor={anchor}
          id={panelId}
          locked={locked}
          closing={closing}
          caption={caption}
          title={title}
          onDismiss={close}
        >
          {children}
        </NodePopover>
      )}
    </li>
  );
}

export function PathNode({
  unit,
  section,
  subject,
  current,
  ...selection
}: Selection & {
  unit: LearnUnit;
  section: LearnSection;
  current: boolean;
}) {
  const detail = useQuery({ ...learnUnitOptions(unit.slug), enabled: current });
  const visual = nodeVisual[unit.state];
  const active = current && visual.icon === 'star' && !visual.badge;
  const tip = active ? visual.action : undefined;
  const caption = `${section.label} · Юнит ${String(unit.number)}`;
  return (
    <MapNode
      {...selection}
      slug={unit.slug}
      state={unit.state}
      current={current}
      subject={subject}
      animationKey={unit.animationKey}
      title={unit.title}
      caption={caption}
      label={`Юнит ${String(unit.number)}. ${unit.title}. ${visual.label}${tip ? '. ' + tip : ''}`}
      icon={visual.icon}
      badge={visual.badge}
      color={unit.color}
      locked={unitLocked(unit.state)}
      tip={tip}
      done={
        active ? Math.max(0, stepPosition(detail.data?.currentStep)) : undefined
      }
    >
      <UnitDetails unit={unit} subject={subject} />
    </MapNode>
  );
}

export function SectionTest({
  section,
  current = false,
  ...selection
}: Selection & { section: LearnSection; current?: boolean }) {
  const { sectionTest: test } = section;
  const ready = test.status === 'test_available',
    passed = test.status === 'passed',
    rework = test.status === 'rework';
  return (
    <MapNode
      {...selection}
      slug={'section:' + section.slug}
      state={test.status}
      animationKey={test.animationKey}
      title={section.title}
      caption={section.label + ' · ' + test.title}
      label={`${test.title}. ${section.label}. ${passed ? 'Сдан' : ready ? 'Можно начать' : rework ? 'Можно повторить' : 'Пока закрыт'}`}
      icon="cup"
      color={test.color}
      locked={!ready && !passed && !rework}
      current={
        current ||
        (!!selection.unlock &&
          selection.unlock.next === 'section:' + section.slug &&
          selection.unlock.phase === 'reveal')
      }
      tip={ready ? 'Начать' : undefined}
      test
    >
      {passed ? (
        <p className="pn-pop__sub">Тест секции сдан</p>
      ) : ready || rework ? (
        <>
          <p className="pn-pop__sub">
            {rework
              ? 'При необходимости доработай юниты секции.'
              : 'Можно начинать тест секции.'}
          </p>
          <LearnStartButton
            className="pn-pop__btn"
            action={{ kind: 'section', slug: section.slug }}
          >
            {rework ? 'Повторить тест' : 'Начать тест'}
          </LearnStartButton>
        </>
      ) : (
        <>
          <p className="pn-pop__sub">
            Можно пройти после тем секции или досрочно.
          </p>
          <button className="pn-pop__btn" type="button" disabled>
            Закрыто
          </button>
        </>
      )}
    </MapNode>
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
