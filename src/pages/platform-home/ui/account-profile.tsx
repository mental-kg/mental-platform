import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  updateProfile,
  sessionKey,
  profilePatchSchema,
  subjectLabels,
  type Session,
  type ProfilePatch,
} from '@/entities/session';
import { SignOutButton } from '@/features/authentication';
import { Alert, Avatar, Button, Checkbox, Input, Select } from '@/shared/ui';
import { errorMessage } from '@/shared/api';
import './platform-profile-page.css';

export function AccountProfile({ profile }: { profile: Session }) {
  const client = useQueryClient();
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const [name, setName] = useState(profile.name ?? '');
  const [grade, setGrade] = useState(
    profile.grade === null ? '' : String(profile.grade),
  );
  const [goal, setGoal] = useState(profile.goal ?? '');
  const [subjects, setSubjects] = useState(profile.subjects);
  const [validation, setValidation] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: async (input: ProfilePatch) => {
      const controller = new AbortController();
      pending.current = controller;
      try {
        await client.cancelQueries({ queryKey: sessionKey });
        return await updateProfile(input, controller.signal);
      } finally {
        pending.current = null;
      }
    },
    onSuccess: (data) => {
      client.setQueryData(sessionKey, data);
      setName(data.name ?? '');
      setGrade(data.grade === null ? '' : String(data.grade));
      setGoal(data.goal ?? '');
      setSubjects(data.subjects);
    },
  });
  async function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || mutation.isPending) return;
    const input: ProfilePatch = {};
    if (name !== (profile.name ?? '')) input.name = name;
    if (grade !== (profile.grade === null ? '' : String(profile.grade)))
      input.grade = Number(grade);
    if (goal !== (profile.goal ?? '')) input.goal = goal;
    if (subjects.join(',') !== profile.subjects.join(','))
      input.subjects = subjects;
    const parsed = profilePatchSchema.safeParse(input);
    if (!parsed.success) {
      setValidation(
        'Проверьте данные: имя — до 100 букв, класс — от 1 до 11, цель — до 120 символов. Выберите хотя бы один предмет.',
      );
      return;
    }
    if (!Object.keys(input).length) {
      setValidation('Измените данные перед сохранением.');
      return;
    }
    setValidation(null);
    try {
      await mutation.mutateAsync(parsed.data);
    } catch {
      /* Keep edits for an explicit retry. */
    }
  }
  function edit() {
    setValidation(null);
    mutation.reset();
  }
  return (
    <div className="platform-profile">
      <header className="platform-profile__heading">
        <h1>Профиль</h1>
        <p>Ваши данные и цель подготовки</p>
      </header>
      <div className="platform-profile__layout">
        <aside
          className="platform-profile__identity"
          aria-label="Текущий профиль"
        >
          <Avatar name={profile.name ?? 'Мой аккаунт'} size={64} />
          <h2>{profile.name ?? 'Имя не указано'}</h2>
          <p>
            {profile.grade === null
              ? 'Класс не указан'
              : `${String(profile.grade)} класс`}
          </p>
          <SignOutButton />
        </aside>
        <form
          className="platform-profile__form"
          noValidate
          onSubmit={(event) => void save(event)}
        >
          <fieldset disabled={mutation.isPending}>
            <legend>Личные данные</legend>
            <Input
              label="Имя"
              name="name"
              autoComplete="given-name"
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                edit();
              }}
            />
            <Select
              label="Класс"
              name="grade"
              value={grade}
              options={[
                ...(grade === '' ? [{ value: '', label: 'Не указан' }] : []),
                ...Array.from({ length: 11 }, (_, i) => ({
                  value: String(i + 1),
                  label: `${String(i + 1)} класс`,
                })),
              ]}
              onChange={(e) => {
                setGrade(e.target.value);
                edit();
              }}
            />
            {profile.phone && (
              <Input label="Номер телефона" value={profile.phone} readOnly />
            )}
            {profile.email && (
              <Input label="Электронная почта" value={profile.email} readOnly />
            )}
            <Input
              label="Цель подготовки"
              name="goal"
              maxLength={120}
              value={goal}
              onChange={(e) => {
                setGoal(e.target.value);
                edit();
              }}
            />
          </fieldset>
          <fieldset disabled={mutation.isPending}>
            <legend>Предметы</legend>
            <div className="account-subjects">
              {Object.entries(subjectLabels).map(([value, label]) => {
                const subject = value as Session['subjects'][number];
                return (
                  <label key={value}>
                    <Checkbox
                      checked={subjects.includes(subject)}
                      onChange={(e) => {
                        setSubjects((current) =>
                          e.target.checked
                            ? [...current, subject]
                            : current.filter((item) => item !== subject),
                        );
                        edit();
                      }}
                    />
                    {label}
                  </label>
                );
              })}
            </div>
          </fieldset>
          {validation && (
            <Alert variant="error" title="Проверьте профиль" role="alert">
              {validation}
            </Alert>
          )}
          {mutation.isError && (
            <Alert
              variant="error"
              title="Не удалось сохранить профиль"
              role="alert"
            >
              {errorMessage(mutation.error)} Введённые данные остались в форме.
            </Alert>
          )}
          {mutation.isSuccess && (
            <Alert variant="success" title="Профиль сохранён" role="status">
              Данные аккаунта обновлены.
            </Alert>
          )}
          <Button
            type="submit"
            loading={mutation.isPending}
            loadingLabel="Сохраняем…"
          >
            Сохранить изменения
          </Button>
        </form>
      </div>
    </div>
  );
}
