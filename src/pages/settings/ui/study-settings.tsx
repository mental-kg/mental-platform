import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  preferencesOptions,
  useUpdatePreferences,
} from '@/entities/preference';
import {
  learningGoalsOptions,
  useSaveLearningGoals,
} from '@/entities/learning';
import {
  formatEndsOn,
  subscriptionOptions,
  planTitle,
} from '@/entities/subscription';
import { ReminderChannels } from '@/features/reminder-channels';
import { errorMessage } from '@/shared/api';
import { setFeedbackSoundPreference } from '@/shared/lib/audio';
import {
  Button,
  Checkbox,
  Dropdown,
  LoadingState,
  useToast,
} from '@/shared/ui';

/** Every half hour, plus the saved time if it is off that grid. */
function reminderTimes(current: string) {
  const times = Array.from({ length: 48 }, (_, index) => {
    const hours = String(Math.floor(index / 2)).padStart(2, '0');
    return `${hours}:${index % 2 ? '30' : '00'}`;
  });
  if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(current) && !times.includes(current))
    times.push(current);
  return times.sort().map((time) => ({ value: time, label: time }));
}

export function StudySettings() {
  const query = useQuery(preferencesOptions());
  const update = useUpdatePreferences();
  const goalsQuery = useQuery(learningGoalsOptions());
  const saveGoals = useSaveLearningGoals();
  const toast = useToast();
  const data = query.data;
  const goals = goalsQuery.data;
  return (
    <>
      <section id="study" className="settings-section">
        <h2>Занятия</h2>
        {query.isPending ? (
          <LoadingState text="Загружаем настройки…" />
        ) : !data ? (
          <>
            <p role="alert">Не удалось загрузить настройки занятий.</p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              Повторить
            </Button>
          </>
        ) : (
          <>
            <p>Цель на день</p>
            <div
              className="settings-segments"
              role="group"
              aria-label="Цель на день"
            >
              {([15, 30, 45, 60] as const).map((minutes) => (
                <Button
                  key={minutes}
                  variant={
                    (goals?.dailyMinutes ?? 30) === minutes
                      ? 'default'
                      : 'outline'
                  }
                  aria-pressed={(goals?.dailyMinutes ?? 30) === minutes}
                  disabled={!goals || saveGoals.isPending}
                  onClick={() => {
                    if (!goals) return;
                    saveGoals.mutate(
                      {
                        revision: goals.revision,
                        mainTargetScore: goals.mainTargetScore,
                        subjectTargets: goals.subjectTargets,
                        examDate: goals.examDate,
                        dailyMinutes: minutes,
                      },
                      {
                        onSuccess: () => {
                          toast({ text: 'Дневная цель сохранена' });
                        },
                      },
                    );
                  }}
                >
                  {minutes} мин
                </Button>
              ))}
            </div>
            <label className="settings-toggle">
              <span>Звуки в заданиях</span>
              <Checkbox
                checked={data.sound}
                disabled={update.isPending}
                onChange={(event) => {
                  update.mutate(
                    { sound: event.target.checked },
                    {
                      onSuccess: (settings) => {
                        setFeedbackSoundPreference(settings.sound);
                        toast({ text: 'Настройки звука сохранены' });
                      },
                    },
                  );
                }}
              />
            </label>
            <label className="settings-toggle">
              <span>Напоминание о занятии</span>
              <Checkbox
                checked={data.reminders}
                disabled={update.isPending}
                onChange={(event) => {
                  update.mutate(
                    { reminders: event.target.checked },
                    {
                      onSuccess: (settings) => {
                        toast({
                          text: settings.reminders
                            ? 'Напоминания включены'
                            : 'Напоминания выключены',
                        });
                      },
                    },
                  );
                }}
              />
            </label>
            <Dropdown
              label="Время напоминания"
              className="settings-reminder-time"
              value={data.reminder_time}
              disabled={!data.reminders}
              options={reminderTimes(data.reminder_time)}
              onValueChange={(time) => {
                if (time !== data.reminder_time)
                  update.mutate({ reminder_time: time });
              }}
            />
            <p>Время указано по Бишкеку.</p>
            <h3 className="settings-subheading">Куда напоминать</h3>
            <ReminderChannels />
            {update.isError && (
              <p role="alert" className="field-error">
                {errorMessage(update.error)}
              </p>
            )}
          </>
        )}
      </section>
      <section id="notifications" className="settings-section">
        <h2>Уведомления</h2>
        <p>Скоро: отчёты и новости курсов.</p>
        <label className="settings-toggle">
          Еженедельный отчёт{' '}
          <Checkbox checked={data?.weekly_report ?? false} disabled readOnly />
        </label>
        <label className="settings-toggle">
          Новые курсы{' '}
          <Checkbox checked={data?.new_courses ?? false} disabled readOnly />
        </label>
      </section>
    </>
  );
}

export function SubscriptionSettings() {
  const query = useQuery(subscriptionOptions());
  const data = query.data;
  const status = data?.isActive
    ? (data.isTrial ? 'Пробный период ' : planTitle(data.plan) + ' ') +
      formatEndsOn(data.periodEndsOn)
    : 'Подписка не активна';
  return (
    <section id="subscription" className="settings-section">
      <h2>Подписка</h2>
      {data ? (
        <p>{status}</p>
      ) : query.isPending ? (
        <p role="status">Проверяем подписку…</p>
      ) : (
        <p role="alert">Не удалось загрузить статус подписки.</p>
      )}
      <Button asChild variant="outline">
        <Link to="/premium">Управлять подпиской</Link>
      </Button>
    </section>
  );
}
