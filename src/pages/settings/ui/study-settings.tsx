import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  preferencesOptions,
  useUpdatePreferences,
} from '@/entities/preference';
import {
  formatEndsOn,
  subscriptionOptions,
  planTitle,
} from '@/entities/subscription';
import { ReminderChannels } from '@/features/reminder-channels';
import { errorMessage } from '@/shared/api';
import { setFeedbackSoundPreference } from '@/shared/lib/audio';
import { Button, Checkbox, LoadingState, useToast } from '@/shared/ui';

export function StudySettings() {
  const query = useQuery(preferencesOptions());
  const update = useUpdatePreferences();
  const toast = useToast();
  const data = query.data;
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
              {([10, 15, 20] as const).map((minutes) => (
                <Button
                  key={minutes}
                  variant={
                    data.daily_goal_minutes === minutes ? 'default' : 'outline'
                  }
                  aria-pressed={data.daily_goal_minutes === minutes}
                  disabled={update.isPending}
                  onClick={() => {
                    update.mutate(
                      { daily_goal_minutes: minutes },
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
            <label className="settings-toggle">
              <span>Время напоминания</span>
              <input
                type="time"
                defaultValue={data.reminder_time}
                disabled={!data.reminders}
                aria-label="Время напоминания"
                onBlur={(event) => {
                  const time = event.target.value;
                  if (
                    time !== data.reminder_time &&
                    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)
                  )
                    update.mutate({ reminder_time: time });
                }}
              />
            </label>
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
