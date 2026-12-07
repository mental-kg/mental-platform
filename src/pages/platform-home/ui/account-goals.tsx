import { useState, type SyntheticEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useQuery } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { Goal, X } from 'lucide-react';
import {
  mainTargetScoreRangeLabels,
  learningGoalsOptions,
  useSaveLearningGoals,
  type MainTargetScoreRange,
  type Goals,
} from '@/entities/learning';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, ErrorState, Skeleton } from '@/shared/ui';

function numberOrNull(input: string) {
  return input.trim() === '' ? null : Number(input);
}

const scoreForRange: Record<MainTargetScoreRange, number> = {
  '110': 110,
  '130_150': 150,
  '150_180': 180,
  '180_plus': 180,
};

type TargetSelection = 'unset' | 'custom' | MainTargetScoreRange;

function GoalForm({
  goals,
  legacy,
  onSaved,
  onCancel,
}: {
  goals: Goals;
  legacy: boolean;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [score, setScore] = useState(goals.mainTargetScore?.toString() ?? '');
  const [targetSelection, setTargetSelection] = useState<TargetSelection>(
    goals.mainTargetScoreRange ??
      (goals.mainTargetScore === null ? 'unset' : 'custom'),
  );
  const [date, setDate] = useState(goals.examDate ?? '');
  const [minutes, setMinutes] = useState(goals.dailyMinutes?.toString() ?? '');
  const save = useSaveLearningGoals(!legacy);
  const conflict =
    save.error instanceof ApiError &&
    save.error.code === 'goals_version_conflict';
  const pastDate =
    save.error instanceof ApiError && save.error.code === 'goals_invalid_date';
  const error = conflict
    ? 'Цель изменилась в другой вкладке. Закрой окно и открой его снова, чтобы увидеть актуальные значения.'
    : pastDate
      ? 'Укажи сегодняшнюю или будущую дату экзамена.'
      : save.error
        ? errorMessage(save.error)
        : null;
  const scoreRange =
    targetSelection === 'unset' || targetSelection === 'custom'
      ? null
      : targetSelection;
  const targetScore =
    targetSelection === 'unset'
      ? null
      : scoreRange
        ? scoreForRange[scoreRange]
        : numberOrNull(score);

  function submit(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    if (save.isPending || conflict) return;
    save.mutate(
      {
        revision: goals.revision,
        mainTargetScore: targetScore,
        mainTargetScoreRange: scoreRange,
        examDate: date || null,
        dailyMinutes: numberOrNull(minutes),
        subjectTargets: goals.subjectTargets,
      },
      { onSuccess: onSaved },
    );
  }

  return (
    <form className="progress-goal-form" onSubmit={submit}>
      <label>
        Цель по основному ОРТ
        <select
          value={targetSelection}
          onChange={(event) => {
            setTargetSelection(event.target.value as TargetSelection);
          }}
        >
          <option value="unset">Не задана</option>
          <option value="custom">Точный балл</option>
          {Object.entries(mainTargetScoreRangeLabels).map(([range, label]) => (
            <option key={range} value={range}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {targetSelection === 'custom' && (
        <label>
          Точный балл
          <input
            type="number"
            min="110"
            max="245"
            step="1"
            value={score}
            onChange={(event) => {
              setScore(event.target.value);
            }}
            placeholder="Например, 180"
          />
        </label>
      )}
      {scoreRange && (
        <p className="progress-goal-form__hint">
          Для расчёта прогноза используется верхняя граница: {scoreForRange[scoreRange]} баллов.
        </p>
      )}
      <label>
        Дата экзамена
        <input
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
          }}
        />
      </label>
      <label>
        Минуты занятий в день
        <input
          type="number"
          min="5"
          max="180"
          step="1"
          value={minutes}
          onChange={(event) => {
            setMinutes(event.target.value);
          }}
          placeholder="Например, 30"
        />
      </label>
      {error && (
        <p className="progress-goal-form__error" role="alert">
          {error}
        </p>
      )}
      <div className="progress-dialog__actions">
        <Button
          variant="outline"
          type="button"
          disabled={save.isPending}
          onClick={onCancel}
        >
          Отмена
        </Button>
        <Button type="submit" loading={save.isPending} disabled={conflict}>
          Сохранить цель
        </Button>
      </div>
    </form>
  );
}

function GoalDialogBody({
  legacy,
  close,
  saved,
}: {
  legacy: boolean;
  close: () => void;
  saved: () => void;
}) {
  const result = useQuery(learningGoalsOptions());
  const [original, setOriginal] = useState<Goals>();
  if (result.data && !original) setOriginal(result.data);
  if (original)
    return (
      <GoalForm
        goals={original}
        legacy={legacy}
        onCancel={close}
        onSaved={saved}
      />
    );
  if (result.isPending)
    return (
      <Skeleton
        className="progress-goal-placeholder"
        role="status"
        aria-label="Загружаем цель"
      />
    );
  return (
    <ErrorState
      title="Не удалось загрузить цель"
      error={result.error}
      onRetry={() => void result.refetch()}
    />
  );
}

export function ProgressGoalDialog({ legacy }: { legacy: boolean }) {
  const hash = useRouterState({ select: (state) => state.location.hash });
  const [open, setOpen] = useState(hash === 'learning-goals');
  const [saved, setSaved] = useState(false);
  function show(value: boolean) {
    if (value) setSaved(false);
    setOpen(value);
  }
  return (
    <Dialog.Root open={open} onOpenChange={show}>
      <Dialog.Trigger asChild>
        <Button variant="outline" id="learning-goals">
          <Goal size={18} aria-hidden="true" /> Изменить цель
        </Button>
      </Dialog.Trigger>
      {saved && (
        <span className="progress-goal-saved" role="status">
          Цель сохранена.
        </span>
      )}
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay progress-dialog-overlay" />
        <Dialog.Content className="dialog-content progress-dialog">
          <div className="progress-dialog__heading">
            <Dialog.Title>Изменить цель</Dialog.Title>
            <Dialog.Close className="material-action" aria-label="Закрыть">
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            Выбери балл и запланируй время на подготовку.
          </Dialog.Description>
          <GoalDialogBody
            legacy={legacy}
            close={() => {
              setOpen(false);
            }}
            saved={() => {
              setSaved(true);
              setOpen(false);
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
