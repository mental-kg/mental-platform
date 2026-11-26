import { useState, type SubmitEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  profilePatchSchema,
  sessionKey,
  subjectLabels,
  updateProfile,
  type ProfilePatch,
  type Session,
} from '@/entities/session';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, Checkbox, Select, TextField, useToast } from '@/shared/ui';

type Subject = Session['subjects'][number];
type Fields = Record<string, string>;

export function ProfileSection({ profile }: { profile: Session }) {
  const [name, setName] = useState(profile.name ?? '');
  const [grade, setGrade] = useState(
    profile.grade === null ? '' : String(profile.grade),
  );
  const [goal, setGoal] = useState(profile.goal ?? '');
  const [subjects, setSubjects] = useState(profile.subjects);
  const [errors, setErrors] = useState<Fields>({});
  const client = useQueryClient();
  const toast = useToast();
  const save = useMutation({
    mutationFn: (draft: ProfilePatch) =>
      updateProfile(draft, new AbortController().signal),
    onSuccess: (result) => {
      client.setQueryData(sessionKey, result);
      void client.invalidateQueries({ queryKey: sessionKey });
      toast({ text: 'Профиль сохранён' });
    },
  });
  const patch = {
    ...(name.trim() !== (profile.name ?? '') ? { name } : {}),
    ...(grade !== (profile.grade === null ? '' : String(profile.grade))
      ? { grade: Number(grade) }
      : {}),
    ...(goal.trim() !== (profile.goal ?? '') ? { goal } : {}),
    ...(JSON.stringify(subjects) !== JSON.stringify(profile.subjects)
      ? { subjects }
      : {}),
  };
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    const parsed = profilePatchSchema.safeParse(patch);
    if (!parsed.success) {
      const labels: Fields = {
        name: 'Введите имя буквами, до 100 символов.',
        grade: 'Выберите класс с 1 по 11.',
        goal: 'Укажите цель до 120 символов.',
        subjects: 'Выберите хотя бы один предмет.',
      };
      setErrors(
        Object.fromEntries(
          parsed.error.issues.map((issue) => {
            const field = String(issue.path[0]);
            return [field, labels[field] ?? 'Проверьте значение.'];
          }),
        ),
      );
      return;
    }
    if (Object.keys(parsed.data).length) save.mutate(parsed.data);
  }
  return (
    <section id="profile" className="settings-section">
      <h2>Профиль</h2>
      <p>Имя, класс и предметы вашей подготовки.</p>
      <form className="settings-form" onSubmit={submit} noValidate>
        <div className="settings-profile-fields">
          <TextField
            label="Имя"
            maxLength={100}
            value={name}
            error={errors.name}
            disabled={save.isPending}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <Select
            label="Класс"
            value={grade}
            disabled={save.isPending}
            onChange={(event) => {
              setGrade(event.target.value);
            }}
            options={[
              { value: '', label: 'Выберите класс' },
              ...Array.from({ length: 11 }, (_, index) => ({
                value: String(index + 1),
                label: String(index + 1),
              })),
            ]}
          />
        </div>
        {errors.grade && (
          <p className="field-error" role="alert">
            {errors.grade}
          </p>
        )}
        <TextField
          label="Цель подготовки"
          maxLength={120}
          value={goal}
          error={errors.goal}
          disabled={save.isPending}
          onChange={(event) => {
            setGoal(event.target.value);
          }}
        />
        <fieldset className="settings-subjects" disabled={save.isPending}>
          <legend>Предметы</legend>
          {(Object.keys(subjectLabels) as Subject[]).map((subject) => (
            <label key={subject}>
              <Checkbox
                checked={subjects.includes(subject)}
                onChange={(event) => {
                  setSubjects(
                    event.target.checked
                      ? [...subjects, subject]
                      : subjects.filter((value) => value !== subject),
                  );
                }}
              />
              {subjectLabels[subject]}
            </label>
          ))}
        </fieldset>
        {errors.subjects && (
          <p className="field-error" role="alert">
            {errors.subjects}
          </p>
        )}
        {save.isError && (
          <p className="field-error" role="alert">
            {save.error instanceof ApiError && save.error.status === 422
              ? 'Проверьте имя, класс, цель и выбранные предметы.'
              : errorMessage(save.error)}
          </p>
        )}
        <Button
          type="submit"
          loading={save.isPending}
          disabled={!Object.keys(patch).length}
        >
          Сохранить профиль
        </Button>
      </form>
    </section>
  );
}
