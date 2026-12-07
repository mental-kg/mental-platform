import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import {
  preferencesOptions,
  useUpdatePreferences,
} from '@/entities/preference';
import { learningGoalsOptions } from '@/entities/learning';
import { formatEndsOn, subscriptionOptions } from '@/entities/subscription';
import { errorMessage } from '@/shared/api';
import { setFeedbackSoundPreference } from '@/shared/lib/audio';
import { Button, Checkbox, LoadingState, useToast } from '@/shared/ui';

export function StudySettings() {
  const query = useQuery(preferencesOptions());
  const goals = useQuery(learningGoalsOptions());
  const update = useUpdatePreferences();
  const toast = useToast();
  const data = query.data;
  const dailyGoal = goals.data?.dailyMinutes ?? 30;
  return (
    <>
      <section id="study" className="settings-section">
        <h2>Занятия</h2>
        <div className="settings-daily-goal">
          <div>
            <h3>Цель на день</h3>
            {goals.isPending ? (
              <LoadingState text="Загружаем цель…" />
            ) : goals.data ? (
              <>
                <p>
                  {String(dailyGoal)} минут за занятиями
                </p>
                {goals.data.dailyMinutes === null && (
                  <p>Стандартная цель — 30 минут в день.</p>
                )}
              </>
            ) : (
              <>
                <p role="alert">Не удалось загрузить дневную цель.</p>
                <Button
                  variant="outline"
                  onClick={() => void goals.refetch()}
                >
                  Повторить
                </Button>
              </>
            )}
          </div>
          {goals.data && (
            <Button variant="outline" asChild>
              <Link to="/progress" hash="learning-goals">
                {goals.data.dailyMinutes === null
                  ? 'Задать цель'
                  : 'Изменить цель'}
              </Link>
            </Button>
          )}
        </div>
        {query.isPending ? (
          <LoadingState text="Загружаем настройки звука…" />
        ) : !data ? (
          <>
            <p role="alert">Не удалось загрузить настройки звука.</p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              Повторить
            </Button>
          </>
        ) : (
          <>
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
        <p>Скоро: напоминания в Telegram.</p>
        <label className="settings-toggle">
          Напоминание о занятии{' '}
          <Checkbox checked={data?.reminders ?? false} disabled readOnly />
        </label>
        <label className="settings-toggle">
          Время напоминания{' '}
          <input
            type="time"
            value={data?.reminder_time ?? '18:00'}
            disabled
            readOnly
          />
        </label>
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
    ? (data.isTrial ? 'Пробный период ' : 'Pro ') +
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
