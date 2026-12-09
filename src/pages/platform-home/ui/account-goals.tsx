import { useState, type SyntheticEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError, errorMessage } from '@/shared/api';
import {
  learningGoalsOptions,
  useSaveLearningGoals,
  type Goals,
} from '@/entities/learning';
import { subjectLabels, type Session } from '@/entities/session';
import { Button, DateSelect, ErrorState, LoadingState } from '@/shared/ui';
import './account-goals.css';

const integerOrNull = (value: string) =>
  value.trim() === '' ? null : Number(value);

const rangeLabels = {
  '110': 'около 110',
  '130_150': '130–150',
  '150_180': '150–180',
  '180_plus': 'от 180',
} as const;

/** Подсказка из анкеты на сайте: ученик называл диапазон, а не точный балл. */
function rangePlaceholder(range: keyof typeof rangeLabels | null | undefined) {
  return range ? `Из анкеты: ${rangeLabels[range]}` : null;
}

function GoalsForm({
  goals,
  subjects,
  saved,
  conflict,
  onSaved,
  onSubmitStart,
  onConflict,
}: {
  goals: Goals;
  subjects: Session['subjects'];
  saved: boolean;
  conflict: boolean;
  onSaved: () => void;
  onSubmitStart: () => void;
  onConflict: () => void;
}) {
  const save = useSaveLearningGoals();
  const [main, setMain] = useState(goals.mainTargetScore?.toString() ?? '');
  const [date, setDate] = useState(goals.examDate ?? '');
  const [minutes, setMinutes] = useState(goals.dailyMinutes?.toString() ?? '');
  const [targets, setTargets] = useState<Record<string, string>>(
    Object.fromEntries(
      Object.entries(goals.subjectTargets).map(([id, score]) => [
        id,
        String(score),
      ]),
    ),
  );
  const [validation, setValidation] = useState('');

  function submit(event: SyntheticEvent<HTMLFormElement, SubmitEvent>) {
    event.preventDefault();
    onSubmitStart();
    setValidation('');
    const subjectTargets = { ...goals.subjectTargets };
    for (const subject of subjects) {
      const score = integerOrNull(targets[subject] ?? '');
      if (score === null) Reflect.deleteProperty(subjectTargets, subject);
      else subjectTargets[subject] = score;
    }
    const input = {
      revision: goals.revision,
      mainTargetScore: integerOrNull(main),
      subjectTargets,
      examDate: date || null,
      dailyMinutes: integerOrNull(minutes),
    };
    void save
      .mutateAsync(input)
      .then(onSaved)
      .catch((error: unknown) => {
        if (
          error instanceof ApiError &&
          error.code === 'goals_version_conflict'
        )
          onConflict();
        if (error instanceof ApiError && error.code === 'goals_invalid_date')
          setValidation('Укажите сегодняшнюю или будущую дату экзамена.');
      });
  }

  return (
    <section className="account-goals" aria-labelledby="account-goals-title">
      <div className="account-section-heading">
        <h2 id="account-goals-title">Мои цели</h2>
      </div>
      <form onSubmit={submit}>
        <div className="account-goals__fields">
          <label>
            Желаемый балл основного ОРТ
            <input
              type="number"
              min="110"
              max="245"
              step="1"
              value={main}
              onChange={(event) => {
                setMain(event.target.value);
              }}
              placeholder={
                rangePlaceholder(goals.mainTargetScoreRange) ?? 'Например, 200'
              }
            />
          </label>
          {subjects.map((subject) => (
            <label key={subject}>
              Цель: {subjectLabels[subject]}
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={targets[subject] ?? ''}
                onChange={(event) => {
                  setTargets((previous) => ({
                    ...previous,
                    [subject]: event.target.value,
                  }));
                }}
                placeholder="Баллы от 0 до 100"
              />
            </label>
          ))}
          <DateSelect
            label="Дата экзамена"
            fromYear={new Date().getFullYear()}
            toYear={new Date().getFullYear() + 2}
            value={date}
            onChange={setDate}
          />
          <label>
            Сколько минут в день готовы заниматься
            <input
              type="number"
              min="5"
              max="180"
              step="1"
              value={minutes}
              onChange={(event) => {
                setMinutes(event.target.value);
              }}
              placeholder="Например, 45"
            />
          </label>
        </div>
        {validation && (
          <p role="alert" className="account-goals__error">
            {validation}
          </p>
        )}
        {save.isError && !validation && !conflict && (
          <p role="alert" className="account-goals__error">
            {errorMessage(save.error)}
          </p>
        )}
        {conflict && (
          <p role="alert" className="account-goals__error">
            Цели изменились в другой вкладке. Проверьте новые значения и
            сохраните ещё раз.
          </p>
        )}
        {saved && (
          <p role="status" className="account-goals__success">
            Цели сохранены.
          </p>
        )}
        <Button type="submit" loading={save.isPending}>
          Сохранить цели
        </Button>
      </form>
    </section>
  );
}

export function AccountGoals({ subjects }: { subjects: Session['subjects'] }) {
  const [saved, setSaved] = useState(false);
  const [conflict, setConflict] = useState(false);
  const query = useQuery(learningGoalsOptions());
  if (query.isPending) return <LoadingState text="Загружаем цели…" />;
  if (!query.data)
    return (
      <ErrorState
        title="Не удалось загрузить цели"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  return (
    <GoalsForm
      key={query.data.revision}
      goals={query.data}
      subjects={subjects}
      saved={saved}
      conflict={conflict}
      onSaved={() => {
        setSaved(true);
      }}
      onSubmitStart={() => {
        setSaved(false);
        setConflict(false);
      }}
      onConflict={() => {
        setConflict(true);
      }}
    />
  );
}
