import { useRef, useState, type SyntheticEvent } from 'react';
import { Alert, Avatar, Button, Input, Select } from '@/shared/ui';
import { SignOutButton } from '@/features/authentication';
import { z } from 'zod';
import {
  useLearning,
  useUpdateLearningProfile,
  type LearningOverview,
} from '@/entities/learning';
import { ErrorState, LoadingState } from '@/shared/ui';
import './platform-profile-page.css';

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Введите имя от 2 до 60 символов.')
    .max(60, 'Сократите имя до 60 символов.'),
  grade: z.enum(['9', '10', '11', 'graduate'], { error: 'Выберите класс.' }),
  targetScore: z
    .number()
    .int('Введите целое число.')
    .min(110, 'Укажите от 110 до 245 баллов.')
    .max(245, 'Укажите от 110 до 245 баллов.'),
  dailyMinutes: z
    .number()
    .int('Введите целое число.')
    .min(5, 'Укажите от 5 до 180 минут.')
    .max(180, 'Укажите от 5 до 180 минут.'),
});

const gradeOptions = [
  { value: '9', label: '9 класс' },
  { value: '10', label: '10 класс' },
  { value: '11', label: '11 класс' },
  { value: 'graduate', label: 'Выпускник' },
];

type ProfileField = 'name' | 'grade' | 'targetScore' | 'dailyMinutes';
type ProfileErrors = Partial<Record<ProfileField, string | undefined>>;

function ProfileForm({ profile }: { profile: LearningOverview['profile'] }) {
  const updateProfile = useUpdateLearningProfile();
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(profile.name);
  const [grade, setGrade] = useState<string>(profile.grade);
  const [targetScore, setTargetScore] = useState(String(profile.targetScore));
  const [dailyMinutes, setDailyMinutes] = useState(
    String(profile.dailyMinutes),
  );
  const [errors, setErrors] = useState<ProfileErrors>({});

  function clearFeedback(field: ProfileField) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    updateProfile.reset();
  }

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (updateProfile.isPending) return;
    updateProfile.reset();
    const result = profileSchema.safeParse({
      name,
      grade,
      targetScore: targetScore.trim() === '' ? 0 : Number(targetScore),
      dailyMinutes: dailyMinutes.trim() === '' ? 0 : Number(dailyMinutes),
    });
    if (!result.success) {
      const nextErrors: ProfileErrors = {};
      for (const field of [
        'name',
        'grade',
        'targetScore',
        'dailyMinutes',
      ] as const) {
        nextErrors[field] = result.error.issues.find(
          (issue) => issue.path[0] === field,
        )?.message;
      }
      setErrors(nextErrors);
      const invalidField = [
        'name',
        'grade',
        'targetScore',
        'dailyMinutes',
      ].find((field) =>
        result.error.issues.some((issue) => issue.path[0] === field),
      );
      if (invalidField) {
        formRef.current
          ?.querySelector<HTMLElement>(`[name="${invalidField}"]`)
          ?.focus();
      }
      return;
    }
    setErrors({});
    try {
      await updateProfile.mutateAsync(result.data);
      setName(result.data.name);
    } catch {
      // Mutation state keeps the form values available for another attempt.
    }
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
          <Avatar name={profile.name} size={64} />
          <h2>{profile.name}</h2>
          <p>
            {
              gradeOptions.find((option) => option.value === profile.grade)
                ?.label
            }
          </p>
          <div className="platform-profile__logout">
            <SignOutButton />
          </div>
        </aside>
        <form
          ref={formRef}
          className="platform-profile__form"
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
        >
          <fieldset disabled={updateProfile.isPending}>
            <legend>Личные данные</legend>
            <Input
              label="Имя"
              name="name"
              autoComplete="given-name"
              required
              maxLength={60}
              value={name}
              error={errors.name}
              onChange={(event) => {
                setName(event.target.value);
                clearFeedback('name');
              }}
            />
            <div className="platform-profile__row">
              <Select
                label="Класс"
                name="grade"
                value={grade}
                options={gradeOptions}
                error={errors.grade}
                onChange={(event) => {
                  setGrade(event.target.value);
                  clearFeedback('grade');
                }}
              />
              <Input
                label="Номер телефона"
                name="phone"
                type="tel"
                autoComplete="tel"
                value={profile.phone}
                readOnly
              />
            </div>
          </fieldset>
          <fieldset disabled={updateProfile.isPending}>
            <legend>Цель подготовки</legend>
            <div className="platform-profile__row">
              <Input
                label="Цель по баллам ОРТ"
                name="targetScore"
                type="number"
                inputMode="numeric"
                min={110}
                max={245}
                step={1}
                required
                value={targetScore}
                error={errors.targetScore}
                hint="От 110 до 245 баллов"
                onChange={(event) => {
                  setTargetScore(event.target.value);
                  clearFeedback('targetScore');
                }}
              />
              <Input
                label="Минут подготовки в день"
                name="dailyMinutes"
                type="number"
                inputMode="numeric"
                min={5}
                max={180}
                step={1}
                required
                value={dailyMinutes}
                error={errors.dailyMinutes}
                hint="От 5 до 180 минут"
                onChange={(event) => {
                  setDailyMinutes(event.target.value);
                  clearFeedback('dailyMinutes');
                }}
              />
            </div>
          </fieldset>
          {updateProfile.isError && (
            <Alert
              variant="error"
              title="Не удалось сохранить профиль"
              role="alert"
            >
              Попробуйте сохранить ещё раз. Введённые данные остались в форме.
            </Alert>
          )}
          {updateProfile.isSuccess && (
            <Alert variant="success" title="Профиль сохранён" role="status">
              Имя и цели обновлены.
            </Alert>
          )}
          <div className="platform-profile__actions">
            <Button
              type="submit"
              loading={updateProfile.isPending}
              loadingLabel="Сохраняем…"
            >
              Сохранить изменения
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function PlatformProfilePage() {
  const learning = useLearning();
  if (learning.isPending) return <LoadingState text="Загружаем профиль…" />;
  if (learning.isError)
    return (
      <ErrorState
        error={learning.error}
        onRetry={() => void learning.refetch()}
      />
    );
  return <ProfileForm profile={learning.data.profile} />;
}
