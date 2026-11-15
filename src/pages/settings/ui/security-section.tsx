import { useState, type SubmitEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  accountSessionsOptions,
  changePassword,
  newPasswordIssue,
  requestAccountDeletion,
  signOutEverywhere,
} from '@/entities/session';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, ConfirmDialog, TextField, useToast } from '@/shared/ui';

const dateTime = new Intl.DateTimeFormat('ru-KG', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Bishkek',
});

function PasswordForm() {
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [validation, setValidation] = useState<string>();
  const client = useQueryClient();
  const toast = useToast();
  const change = useMutation({
    mutationFn: () =>
      changePassword(current, password, new AbortController().signal),
    onSuccess: () => {
      setCurrent('');
      setPassword('');
      setRepeat('');
      void client.invalidateQueries({
        queryKey: accountSessionsOptions().queryKey,
      });
      toast({ text: 'Пароль изменён' });
    },
  });
  const mismatch =
    change.error instanceof ApiError &&
    change.error.code === 'current_password_invalid';
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue = newPasswordIssue(password, repeat);
    setValidation(issue);
    if (current && !issue && !change.isPending) change.mutate();
  }
  return (
    <form className="settings-form" onSubmit={submit}>
      <TextField
        type="password"
        label="Текущий пароль"
        autoComplete="current-password"
        required
        maxLength={1024}
        value={current}
        disabled={change.isPending}
        error={mismatch ? 'Проверьте текущий пароль.' : undefined}
        onChange={(event) => {
          setCurrent(event.target.value);
        }}
      />
      <TextField
        type="password"
        label="Новый пароль"
        autoComplete="new-password"
        required
        maxLength={128}
        value={password}
        disabled={change.isPending}
        error={validation}
        onChange={(event) => {
          setPassword(event.target.value);
        }}
      />
      <TextField
        type="password"
        label="Повторите пароль"
        autoComplete="new-password"
        required
        maxLength={128}
        value={repeat}
        disabled={change.isPending}
        onChange={(event) => {
          setRepeat(event.target.value);
        }}
      />
      {change.isError && !mismatch && (
        <p role="alert" className="field-error">
          {change.error instanceof ApiError && change.error.status === 422
            ? 'Укажите другой, более надёжный пароль.'
            : errorMessage(change.error)}
        </p>
      )}
      <Button type="submit" loading={change.isPending}>
        Сохранить пароль
      </Button>
    </form>
  );
}

export function SecuritySection() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [showSessions, setShowSessions] = useState(false);
  const sessions = useQuery({
    ...accountSessionsOptions(),
    enabled: showSessions,
  });
  const logout = useMutation({
    mutationFn: () => signOutEverywhere(new AbortController().signal),
    onSuccess: async () => {
      await client.cancelQueries();
      client.clear();
      await navigate({ to: '/login', replace: true });
    },
  });
  return (
    <section id="security" className="settings-section">
      <h2>Безопасность</h2>
      <details>
        <summary>Сменить пароль</summary>
        <PasswordForm />
      </details>
      <details
        onToggle={(event) => {
          setShowSessions(event.currentTarget.open);
        }}
      >
        <summary>Активные сессии</summary>
        {sessions.isPending ? (
          <p role="status">Загружаем список…</p>
        ) : sessions.isError ? (
          <p role="alert">Не удалось загрузить сессии.</p>
        ) : (
          <ul className="settings-sessions">
            {sessions.data.sessions.map((session) => (
              <li key={session.id}>
                <strong>
                  {session.current
                    ? 'Текущий вход'
                    : (session.device ?? 'Другой вход')}
                </strong>
                <span>
                  Вход {dateTime.format(new Date(session.created_at))}
                </span>
                <span>
                  Последняя активность{' '}
                  {dateTime.format(new Date(session.last_seen_at))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </details>
      <ConfirmDialog
        disabled={logout.isPending}
        trigger="Выйти со всех устройств"
        title="Завершить все сеансы?"
        description="Для продолжения потребуется снова войти в аккаунт."
        confirmLabel="Выйти со всех устройств"
        cancelLabel="Отмена"
        safeCancel
        onConfirm={() => {
          logout.mutate();
        }}
      />
      {logout.isError && (
        <p role="alert" className="field-error">
          {errorMessage(logout.error)}
        </p>
      )}
    </section>
  );
}

export function AccountDataSection() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const deletion = useMutation({
    mutationFn: () => requestAccountDeletion(new AbortController().signal),
    onSuccess: async () => {
      await client.cancelQueries();
      client.clear();
      await navigate({
        to: '/login',
        state: { accountNotice: 'deletion-requested' },
        replace: true,
      });
    },
  });
  return (
    <section id="data" className="settings-section">
      <h2>Данные</h2>
      <p>Вы можете отправить запрос на удаление аккаунта.</p>
      <ConfirmDialog
        disabled={deletion.isPending}
        trigger="Удалить аккаунт и данные"
        title="Запросить удаление аккаунта?"
        description="Аккаунт будет закрыт и все сеансы завершатся."
        confirmLabel="Отправить запрос на удаление"
        cancelLabel="Отмена"
        confirmationText="удалить"
        safeCancel
        destructive
        onConfirm={() => {
          deletion.mutate();
        }}
      />
      {deletion.isError && (
        <p role="alert" className="field-error">
          {errorMessage(deletion.error)}
        </p>
      )}
    </section>
  );
}
