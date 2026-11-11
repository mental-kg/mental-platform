import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Bell, BookOpen, CircleUserRound, Info } from 'lucide-react';
import {
  previewProfileSchema,
  useUpdateAccountPreview,
  type AccountPreview,
  type PreviewProfile,
  type PreviewSettings,
} from '@/entities/account-preview';
import { Alert, Button, Input, Select } from '@/shared/ui';
import './preview-settings.css';

type Tab = 'profile' | 'notifications' | 'learning';
type ProfileErrors = Partial<Record<keyof PreviewProfile, string>>;

const tabs = [
  { id: 'profile', label: 'Профиль', Icon: CircleUserRound },
  { id: 'notifications', label: 'Уведомления', Icon: Bell },
  { id: 'learning', label: 'Обучение', Icon: BookOpen },
] as const;

const gradeOptions = Array.from({ length: 11 }, (_, index) => ({
  value: String(index + 1),
  label: `${String(index + 1)} класс`,
}));

function SettingSwitch({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled: boolean;
}) {
  return (
    <label className="ap-settings__switch-row">
      <span>
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <span className="ap-settings__switch">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => {
            onChange(event.target.checked);
          }}
          disabled={disabled}
        />
        <span aria-hidden="true" />
      </span>
    </label>
  );
}

export function PreviewSettingsPage({ data }: { data: AccountPreview }) {
  const [tab, setTab] = useState<Tab>('profile');
  const [profile, setProfile] = useState<PreviewProfile>(data.profile);
  const [settings, setSettings] = useState<PreviewSettings>(data.settings);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [savedTab, setSavedTab] = useState<Tab | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const revisionRef = useRef(data.revision);
  const update = useUpdateAccountPreview();
  useEffect(() => {
    if (data.revision > revisionRef.current)
      revisionRef.current = data.revision;
  }, [data.revision]);

  const profileDirty = JSON.stringify(profile) !== JSON.stringify(data.profile);
  const settingsDirty =
    JSON.stringify(settings) !== JSON.stringify(data.settings);
  const dirty = tab === 'profile' ? profileDirty : settingsDirty;

  function editProfile<K extends keyof PreviewProfile>(
    key: K,
    value: PreviewProfile[K],
  ) {
    setProfile((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setSavedTab(null);
    update.reset();
  }

  function editSettings<K extends keyof PreviewSettings>(
    key: K,
    value: PreviewSettings[K],
  ) {
    setSettings((current) => ({ ...current, [key]: value }));
    setSavedTab(null);
    update.reset();
  }

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (update.isPending || !dirty) return;
    setSavedTab(null);
    update.reset();
    if (tab === 'profile') {
      const parsed = previewProfileSchema.safeParse(profile);
      if (!parsed.success) {
        const nextErrors: ProfileErrors = {};
        for (const issue of parsed.error.issues) {
          const field = issue.path[0] as keyof PreviewProfile;
          if (!nextErrors[field]) nextErrors[field] = issue.message;
        }
        setErrors(nextErrors);
        const first = parsed.error.issues[0]?.path[0];
        if (first)
          formRef.current
            ?.querySelector<HTMLElement>(`[name="${String(first)}"]`)
            ?.focus();
        return;
      }
      setErrors({});
      try {
        const result = await update.mutateAsync({
          kind: 'profile',
          revision: revisionRef.current,
          profile: parsed.data,
        });
        revisionRef.current = result.revision;
        setProfile(result.profile);
        setSavedTab('profile');
      } catch {
        /* Keep unsaved values available for retry. */
      }
      return;
    }
    try {
      const result = await update.mutateAsync({
        kind: 'settings',
        revision: revisionRef.current,
        settings,
      });
      revisionRef.current = result.revision;
      setSettings(result.settings);
      setSavedTab(tab);
    } catch {
      /* Keep unsaved values available for retry. */
    }
  }

  return (
    <section className="ap-settings">
      <header className="ap-settings__heading">
        <span className="ap-settings__eyebrow">Личный кабинет</span>
        <h1>Настройки</h1>
        <p>Настройте профиль и удобный ритм занятий</p>
      </header>
      <div className="ap-settings__layout">
        <nav className="ap-settings__nav" aria-label="Разделы настроек">
          {tabs.map(({ id, label, Icon }) => (
            <button
              type="button"
              key={id}
              className={
                tab === id
                  ? 'ap-settings__nav-item ap-settings__nav-item--active'
                  : 'ap-settings__nav-item'
              }
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => {
                setTab(id);
                setSavedTab(null);
                update.reset();
              }}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <form
          ref={formRef}
          className="ap-settings__content"
          noValidate
          onSubmit={(event) => void submit(event)}
        >
          {tab === 'profile' && (
            <section
              className="ap-settings__card"
              aria-labelledby="ap-settings-profile-title"
            >
              <div className="ap-settings__card-head">
                <h2 id="ap-settings-profile-title">Данные профиля</h2>
                <p>Расскажите о себе и цели обучения.</p>
              </div>
              <fieldset disabled={update.isPending}>
                <div className="ap-settings__field-grid">
                  <Input
                    label="Имя"
                    name="name"
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={profile.name}
                    error={errors.name}
                    onChange={(event) => {
                      editProfile('name', event.target.value);
                    }}
                  />
                  <Input
                    label="Имя пользователя"
                    name="username"
                    required
                    maxLength={40}
                    value={profile.username}
                    error={errors.username}
                    hint="Латиница, цифры, точка, дефис или _"
                    onChange={(event) => {
                      editProfile('username', event.target.value);
                    }}
                  />
                  <Select
                    label="Класс"
                    name="grade"
                    value={String(profile.grade)}
                    options={gradeOptions}
                    error={errors.grade}
                    onChange={(event) => {
                      editProfile('grade', Number(event.target.value));
                    }}
                  />
                  <Input
                    label="Город"
                    name="city"
                    maxLength={100}
                    autoComplete="address-level2"
                    value={profile.city}
                    error={errors.city}
                    onChange={(event) => {
                      editProfile('city', event.target.value);
                    }}
                  />
                  <Input
                    label="Цель обучения"
                    name="goal"
                    className="ap-settings__wide"
                    maxLength={120}
                    value={profile.goal}
                    error={errors.goal}
                    onChange={(event) => {
                      editProfile('goal', event.target.value);
                    }}
                  />
                  <div className="ap-settings__textarea-field ap-settings__wide">
                    <label htmlFor="ap-settings-bio">О себе</label>
                    <textarea
                      id="ap-settings-bio"
                      name="bio"
                      maxLength={240}
                      rows={4}
                      value={profile.bio}
                      aria-invalid={Boolean(errors.bio)}
                      aria-describedby={
                        errors.bio ? 'ap-settings-bio-error' : undefined
                      }
                      onChange={(event) => {
                        editProfile('bio', event.target.value);
                      }}
                    />
                    {errors.bio && (
                      <p id="ap-settings-bio-error" role="alert">
                        {errors.bio}
                      </p>
                    )}
                    <small>{profile.bio.length}/240</small>
                  </div>
                </div>
              </fieldset>
            </section>
          )}

          {tab === 'notifications' && (
            <section
              className="ap-settings__card"
              aria-labelledby="ap-settings-notifications-title"
            >
              <div className="ap-settings__card-head">
                <h2 id="ap-settings-notifications-title">Напоминания</h2>
                <p>
                  Пока сохраняются только предпочтения. Письма и уведомления не
                  отправляются.
                </p>
              </div>
              <fieldset disabled={update.isPending}>
                <SettingSwitch
                  label="Напоминания о занятиях"
                  description="Сохранить предпочтение для учебного расписания"
                  checked={settings.reminders}
                  onChange={(value) => {
                    editSettings('reminders', value);
                  }}
                  disabled={update.isPending}
                />
                <SettingSwitch
                  label="Недельный отчёт"
                  description="Сохранить предпочтение для сводки прогресса"
                  checked={settings.weeklyReport}
                  onChange={(value) => {
                    editSettings('weeklyReport', value);
                  }}
                  disabled={update.isPending}
                />
                <SettingSwitch
                  label="Новые курсы"
                  description="Сохранить интерес к новым материалам"
                  checked={settings.newCourses}
                  onChange={(value) => {
                    editSettings('newCourses', value);
                  }}
                  disabled={update.isPending}
                />
                <div className="ap-settings__time">
                  <Input
                    label="Удобное время"
                    name="reminderTime"
                    type="time"
                    value={settings.reminderTime}
                    disabled={!settings.reminders}
                    onChange={(event) => {
                      editSettings('reminderTime', event.target.value);
                    }}
                  />
                </div>
              </fieldset>
            </section>
          )}

          {tab === 'learning' && (
            <section
              className="ap-settings__card"
              aria-labelledby="ap-settings-learning-title"
            >
              <div className="ap-settings__card-head">
                <h2 id="ap-settings-learning-title">Параметры обучения</h2>
                <p>Выберите удобные настройки для занятий.</p>
              </div>
              <fieldset disabled={update.isPending}>
                <div className="ap-settings__field-grid ap-settings__learning-fields">
                  <Select
                    label="Предпочитаемый язык"
                    name="language"
                    hint="Сохраняется как предпочтение; язык интерфейса пока не меняется"
                    options={[
                      { value: 'ru', label: 'Русский' },
                      { value: 'ky', label: 'Кыргызча' },
                    ]}
                    value={settings.language}
                    onChange={(event) => {
                      editSettings(
                        'language',
                        event.target.value as PreviewSettings['language'],
                      );
                    }}
                  />
                  <Select
                    label="Цель на день"
                    name="dailyGoal"
                    options={[
                      { value: '10', label: '10 минут' },
                      { value: '15', label: '15 минут' },
                      { value: '20', label: '20 минут' },
                    ]}
                    value={settings.dailyGoal}
                    onChange={(event) => {
                      editSettings(
                        'dailyGoal',
                        event.target.value as PreviewSettings['dailyGoal'],
                      );
                    }}
                  />
                </div>
                <SettingSwitch
                  label="Звук в упражнениях"
                  description="Пока сохраняется только предпочтение; звук уроков не меняется"
                  checked={settings.sound}
                  onChange={(value) => {
                    editSettings('sound', value);
                  }}
                  disabled={update.isPending}
                />
                <SettingSwitch
                  label="Скрыть профиль из рейтинга"
                  description="Ваше имя не будет показано в списке участников"
                  checked={settings.privateProfile}
                  onChange={(value) => {
                    editSettings('privateProfile', value);
                  }}
                  disabled={update.isPending}
                />
              </fieldset>
            </section>
          )}

          {update.isError && (
            <Alert
              variant="error"
              title="Не удалось сохранить настройки"
              role="alert"
            >
              Изменения остались на экране. Попробуйте ещё раз.
            </Alert>
          )}
          {savedTab === tab && !dirty && (
            <Alert variant="success" title="Изменения сохранены" role="status">
              Настройки обновлены.
            </Alert>
          )}
          <div className="ap-settings__footer">
            <span>
              <Info size={16} aria-hidden="true" /> Изменения сохраняются после
              нажатия кнопки.
            </span>
            <Button
              type="submit"
              disabled={!dirty}
              loading={update.isPending}
              loadingLabel="Сохраняем…"
            >
              Сохранить изменения
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
