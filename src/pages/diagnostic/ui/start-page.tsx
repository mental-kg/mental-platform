import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Clock3 } from 'lucide-react';
import {
  diagnosticApi,
  diagnosticError,
  profileSchema,
  type DiagnosticProfile,
  type DiagnosticVariant,
} from '@/entities/diagnostic';
import { accessMessage, canStudy, sessionOptions } from '@/entities/session';
import { ApiError } from '@/shared/api';
import {
  Button,
  Checkbox,
  Input,
  Dropdown,
  LoadingState,
  ErrorState,
  Alert,
} from '@/shared/ui';
import { normalizeKyrgyzPhone, usePhoneInput } from '@/shared/lib/phone';
import {
  activeOptions,
  metadataOptions,
  regionNames,
  variantName,
  getVariantName,
} from '../model/queries';
import './diagnostic.css';

export function DiagnosticStartPage({
  variant,
}: {
  variant: DiagnosticVariant;
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const session = useQuery(sessionOptions());
  const account = session.data ?? null;
  const metadata = useQuery(metadataOptions());
  const activeAttempt = activeOptions(Boolean(account));
  const active = useQuery({
    ...activeAttempt,
    enabled: session.isSuccess && !session.isFetching,
  });
  const consent = useQuery({
    queryKey: ['diagnostic', 'consent'],
    queryFn: ({ signal }) => diagnosticApi.consent(signal),
    retry: false,
    enabled: session.isSuccess && !account,
  });
  const [phone, setPhone] = useState('');
  const phoneInput = usePhoneInput(phone, setPhone);
  const [region, setRegion] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const startOperation = useRef<{ body: string; key: string } | null>(null);
  const identified = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  const exam = metadata.data?.items.find((item) => item.variant === variant);
  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current || !exam || !session.isSuccess || session.isFetching)
      return;
    if (account && !canStudy(account)) return;
    let profile: DiagnosticProfile | undefined;
    if (!account) {
      if (!consent.data) return;
      const form = new FormData(event.currentTarget);
      const parsed = profileSchema.safeParse({
        full_name: form.get('full_name'),
        phone: normalizeKyrgyzPhone(phone) ?? '',
        school_number: form.get('school_number'),
        region,
      });
      if (!parsed.success || !accepted) {
        const issues = !parsed.success
          ? Object.fromEntries(
              parsed.error.issues.map((issue) => [
                String(issue.path[0]),
                issue.message,
              ]),
            )
          : {};
        if (!accepted)
          issues.consent = 'Подтвердите согласие, чтобы начать пробник.';
        setErrors(issues);
        formRef.current
          ?.querySelector<HTMLElement>(
            Object.keys(issues)[0] === 'region'
              ? '#diagnostic-region'
              : `[name="${Object.keys(issues)[0] ?? 'consent'}"]`,
          )
          ?.focus();
        return;
      }
      profile = parsed.data;
    }
    setErrors({});
    setError(null);
    setBusy(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      // Restore a known guest/account first; never create a second active attempt.
      const existing = await diagnosticApi.active(
        controller.signal,
        Boolean(account),
      );
      if (existing) {
        await navigate({
          to: '/ort/exam/$attemptId',
          params: { attemptId: existing.id },
        });
        return;
      }
      if (!account && profile && consent.data && !identified.current) {
        await diagnosticApi.identify(
          profile,
          consent.data.version,
          controller.signal,
        );
        identified.current = true;
      }
      const body = JSON.stringify({ variant, profile });
      if (startOperation.current?.body !== body)
        startOperation.current = { body, key: crypto.randomUUID() };
      const attempt = await diagnosticApi.start(
        variant,
        profile,
        startOperation.current.key,
        controller.signal,
      );
      client.setQueryData(activeAttempt.queryKey, attempt);
      await navigate({
        to: '/ort/exam/$attemptId',
        params: { attemptId: attempt.id },
      });
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(
          account && cause instanceof ApiError
            ? cause.status === 422
              ? 'Запуск пробника из аккаунта пока недоступен. Попробуйте позже.'
              : cause.status === 401
                ? 'Сессия завершилась. Войдите снова, чтобы начать пробник.'
                : diagnosticError(cause)
            : diagnosticError(cause),
        );
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  if (metadata.isPending || session.isPending)
    return <LoadingState text="Загружаем условия пробника…" />;
  if (session.isError)
    return (
      <ErrorState
        error="Не удалось проверить вход. Повторите попытку."
        onRetry={() => void session.refetch()}
      />
    );
  if (account && !canStudy(account))
    return <ErrorState error={accessMessage(account)} />;
  if (metadata.isError || !exam)
    return (
      <ErrorState
        error="Не удалось загрузить этот вариант."
        onRetry={() => void metadata.refetch()}
      />
    );
  return (
    <div className="diagnostic diagnostic-start">
      <Link to={account ? '/probniki' : '/ort'} className="diagnostic-back">
        <ArrowLeft size={18} />
        Выбрать другой пробник
      </Link>
      <div className="diagnostic-start__layout">
        <section className="diagnostic-instructions">
          <h1>{variantName[variant]}</h1>
          <p className="diagnostic-lead">
            {exam.question_count} вопросов, чтобы лучше понять свою подготовку.
          </p>
          <p className="diagnostic-duration">
            <Clock3 size={20} />
            {Math.round(exam.maximum_duration_sec / 60)} минут · на русском
            языке
          </p>
          <h2>Как проходит тест</h2>
          <ol className="diagnostic-rules">
            <li>
              У каждого раздела свой таймер. Когда время закончится, откроется
              следующий.
            </li>
            <li>
              Ответы сохраняются во время прохождения. После перезагрузки можно
              продолжить.
            </li>
            <li>
              Возвращаться можно к вопросам текущего раздела. Закрытые разделы
              недоступны.
            </li>
          </ol>
          <ul className="diagnostic-section-list">
            {exam.sections.map((section) => (
              <li key={section.id}>
                <span>{section.title}</span>
                <span>
                  {section.count} вопросов ·{' '}
                  {Math.round(section.duration_sec / 60)} мин
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section
          className="diagnostic-form-panel"
          aria-labelledby="diagnostic-profile-title"
        >
          <h2 id="diagnostic-profile-title">Перед началом</h2>
          <p>
            {account
              ? 'Используем данные вашего аккаунта.'
              : 'Укажите данные ученика. Аккаунт создавать не нужно.'}
          </p>
          {active.data ? (
            <div className="diagnostic-resume">
              <p>
                У вас уже идёт{' '}
                {getVariantName(active.data.variant).toLocaleLowerCase('ru')}.
              </p>
              <Link
                to="/ort/exam/$attemptId"
                params={{ attemptId: active.data.id }}
                className="ui-button ui-button-primary"
              >
                Продолжить пробник
              </Link>
            </div>
          ) : (
            <form
              ref={formRef}
              onSubmit={(event) => void submit(event)}
              noValidate
            >
              {account ? (
                <div>
                  <p>
                    <strong>{account.name ?? 'Ваш аккаунт'}</strong>
                  </p>
                  {account.phone && <p>{account.phone}</p>}
                </div>
              ) : (
                <fieldset disabled={busy}>
                  <legend className="sr-only">Данные ученика</legend>
                  <Input
                    name="full_name"
                    label="Имя и фамилия"
                    autoComplete="name"
                    required
                    maxLength={100}
                    error={errors.full_name}
                  />
                  <Input
                    name="phone"
                    label="Номер телефона"
                    autoComplete="tel"
                    type="tel"
                    inputMode="tel"
                    placeholder="+996 (XXX) XX-XX-XX"
                    required
                    {...phoneInput}
                    error={errors.phone}
                  />
                  <div className="diagnostic-form-row">
                    <Input
                      name="school_number"
                      label="Школа"
                      placeholder="Например, №57 или лицей «Билим»"
                      autoComplete="organization"
                      hint="Номер или название школы"
                      required
                      maxLength={120}
                      error={errors.school_number}
                    />
                    <Dropdown
                      id="diagnostic-region"
                      name="region"
                      label="Регион"
                      required
                      placeholder="Выберите регион"
                      value={region}
                      onValueChange={setRegion}
                      disabled={busy}
                      options={exam.regions.map((value) => ({
                        value,
                        label: regionNames[value] ?? value,
                      }))}
                      {...(errors.region ? { error: errors.region } : {})}
                    />
                  </div>
                  {consent.isPending && (
                    <p role="status">Загружаем согласие…</p>
                  )}
                  {consent.isError && (
                    <ErrorState
                      error="Не удалось загрузить согласие."
                      onRetry={() => void consent.refetch()}
                    />
                  )}
                  {consent.data && (
                    <>
                      <details className="diagnostic-consent">
                        <summary>
                          Согласие на обработку персональных данных
                        </summary>
                        <div>{consent.data.text}</div>
                      </details>
                      <label className="diagnostic-check">
                        <Checkbox
                          name="consent"
                          checked={accepted}
                          onChange={(event) => {
                            setAccepted(event.target.checked);
                          }}
                          aria-invalid={Boolean(errors.consent)}
                          aria-describedby={
                            errors.consent ? 'consent-error' : undefined
                          }
                        />
                        <span>
                          Я прочитал(а) согласие и согласен(на) на обработку
                          данных.
                        </span>
                      </label>
                      {errors.consent && (
                        <p
                          id="consent-error"
                          className="field-error"
                          role="alert"
                        >
                          {errors.consent}
                        </p>
                      )}
                    </>
                  )}
                </fieldset>
              )}
              {error && (
                <Alert variant="error" title="Не удалось начать" role="alert">
                  {error}
                </Alert>
              )}
              <Button
                type="submit"
                fullWidth
                loading={busy}
                loadingLabel="Открываем пробник…"
                disabled={
                  (!account && !consent.data) ||
                  active.isPending ||
                  session.isFetching
                }
              >
                Начать пробник
              </Button>
              <p className="diagnostic-note">
                Таймер запустится после начала попытки.
              </p>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
