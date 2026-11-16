import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  completePasswordReset,
  emailSchema,
  newPasswordIssue,
  resendPasswordReset,
  startPasswordReset,
  verifyPasswordReset,
} from '@/entities/session';
import { ApiError, errorMessage } from '@/shared/api';
import { brandLogo } from '@/shared/branding';
import { track } from '@/shared/lib/analytics';
import { normalizeKyrgyzPhone, usePhoneInput } from '@/shared/lib/phone';
import { Button, OneTimeCodeInput, TextField } from '@/shared/ui';
import './login-page.css';

function resetError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 429)
      return 'Слишком много запросов. Дождитесь окончания паузы.';
    if (error.status === 503)
      return 'Сейчас не удаётся отправить код. Попробуйте позже.';
    if (error.code === 'code_invalid' || error.status === 401)
      return 'Код не подошёл. Проверьте его или запросите новый.';
    if (error.status === 422)
      return 'Проверьте введённые данные и повторите попытку.';
  }
  return errorMessage(error);
}

function clockLabel(seconds: number) {
  return (
    String(Math.floor(seconds / 60)) +
    ':' +
    String(seconds % 60).padStart(2, '0')
  );
}

function maskedContact(method: 'phone' | 'email', contact: string) {
  if (method === 'phone')
    return '+996 *** ** ' + contact.slice(-4, -2) + ' ' + contact.slice(-2);
  return contact.slice(0, 1) + '***' + contact.slice(contact.lastIndexOf('@'));
}

const titles = {
  contact: 'Восстановление пароля',
  code: 'Введите код',
  password: 'Новый пароль',
};

export function ResetPasswordPage({
  initialMethod = 'phone',
  initialContact = '',
  returnTo,
}: {
  initialMethod?: 'phone' | 'email' | undefined;
  initialContact?: string | undefined;
  returnTo?: string | undefined;
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [method, setMethod] = useState(initialMethod);
  const [phone, setPhone] = useState(
    initialMethod === 'phone' ? initialContact : '',
  );
  const [email, setEmail] = useState(
    initialMethod === 'email' ? initialContact : '',
  );
  const [step, setStep] = useState<keyof typeof titles>('contact');
  const [code, setCode] = useState('');
  const [secret, setSecret] = useState('');
  const [repeated, setRepeated] = useState('');
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [timers, setTimers] = useState({ retry: 0, resend: 0 });
  const token = useRef('');
  const pending = useRef<AbortController | null>(null);
  const deadlines = useRef({ retry: 0, resend: 0 });
  const firstInput = useRef<HTMLInputElement>(null);
  const phoneInput = usePhoneInput(phone, setPhone);

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => firstInput.current?.focus(), [step, method]);
  const counting = timers.retry > 0 || timers.resend > 0;
  useEffect(() => {
    if (!counting) return;
    const tick = window.setInterval(() => {
      const time = performance.now();
      setTimers({
        retry: Math.max(0, Math.ceil((deadlines.current.retry - time) / 1000)),
        resend: Math.max(
          0,
          Math.ceil((deadlines.current.resend - time) / 1000),
        ),
      });
    }, 250);
    return () => {
      window.clearInterval(tick);
    };
  }, [counting]);

  function startTimer(kind: 'retry' | 'resend', seconds: number) {
    deadlines.current[kind] = performance.now() + seconds * 1000;
    setTimers((current) => ({ ...current, [kind]: Math.ceil(seconds) }));
  }

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (pending.current || performance.now() < deadlines.current.retry) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage('');
    setNotice('');
    try {
      await action(controller.signal);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (
        error instanceof ApiError &&
        (error.status === 429 || error.retryAfter)
      )
        startTimer('retry', error.retryAfter ?? 60);
      setMessage(resetError(error));
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 'contact') {
      const parsedEmail = emailSchema.safeParse(email);
      const parsedPhone = normalizeKyrgyzPhone(phone);
      const contact =
        method === 'phone'
          ? parsedPhone && { phone: parsedPhone }
          : parsedEmail.success
            ? { email: parsedEmail.data }
            : null;
      if (!contact) {
        setMessage(
          method === 'phone'
            ? 'Проверьте номер телефона.'
            : 'Проверьте адрес почты.',
        );
        return;
      }
      void run(async (signal) => {
        const response = await startPasswordReset(contact, signal);
        token.current = response.reset_token;
        setStep('code');
        startTimer('resend', 60);
        track('password_reset_start');
      });
    } else if (step === 'code') {
      if (!/^\d{6}$/.test(code)) {
        setMessage('Введите все 6 цифр кода.');
        return;
      }
      void run(async (signal) => {
        await verifyPasswordReset(token.current, code, signal);
        setCode('');
        setStep('password');
      });
    } else {
      const issue = newPasswordIssue(secret, repeated);
      if (issue) {
        setMessage(issue);
        return;
      }
      void run(async (signal) => {
        try {
          await completePasswordReset(token.current, secret, signal);
        } finally {
          setSecret('');
          setRepeated('');
        }
        token.current = '';
        await client.cancelQueries();
        client.clear();
        track('password_reset_done');
        await navigate({
          to: '/login',
          search: {
            redirect: returnTo,
            method,
            contact: method === 'phone' ? phone : email,
          },
          state: { accountNotice: 'password-changed' },
          replace: true,
        });
      });
    }
  }

  function resend() {
    if (performance.now() < deadlines.current.resend) return;
    void run(async (signal) => {
      await resendPasswordReset(token.current, signal);
      startTimer('resend', 60);
      setCode('');
      setNotice(
        'Если аккаунт существует, новый код придёт на указанный контакт.',
      );
      firstInput.current?.focus();
    });
  }

  return (
    <div className="auth-page">
      <main id="main" className="auth-main">
        <section className="auth-panel" aria-labelledby="reset-heading">
          <Link className="auth-logo" to="/" aria-label="mental — главная">
            <img src={brandLogo} alt="" width={40} height={40} />
          </Link>
          <h1 id="reset-heading" className="auth-heading" aria-live="polite">
            {titles[step]}
          </h1>
          <form className="auth-form" onSubmit={submit} noValidate>
            {step === 'contact' && (
              <>
                <div
                  className="auth-method"
                  role="group"
                  aria-label="Способ восстановления"
                >
                  {(['phone', 'email'] as const).map((value) => (
                    <Button
                      key={value}
                      type="button"
                      disabled={busy}
                      variant={method === value ? 'default' : 'outline'}
                      aria-pressed={method === value}
                      onClick={() => {
                        setMethod(value);
                        setMessage('');
                      }}
                    >
                      {value === 'phone' ? 'По телефону' : 'По почте'}
                    </Button>
                  ))}
                </div>
                {method === 'phone' ? (
                  <TextField
                    {...phoneInput}
                    ref={firstInput}
                    disabled={busy}
                    label="Номер телефона"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+996 (XXX) XX-XX-XX"
                  />
                ) : (
                  <TextField
                    ref={firstInput}
                    disabled={busy}
                    label="Электронная почта"
                    type="email"
                    autoComplete="email"
                    value={email}
                    maxLength={320}
                    onChange={(event) => {
                      setEmail(event.target.value);
                    }}
                  />
                )}
              </>
            )}
            {step === 'code' && (
              <>
                <p className="auth-description">
                  Если аккаунт существует, код придёт на{' '}
                  {maskedContact(method, method === 'phone' ? phone : email)}.
                </p>
                <OneTimeCodeInput
                  ref={firstInput}
                  disabled={busy}
                  label="Код подтверждения"
                  value={code}
                  onCodeChange={setCode}
                />
              </>
            )}
            {step === 'password' && (
              <>
                <TextField
                  ref={firstInput}
                  disabled={busy}
                  label="Новый пароль"
                  type={show ? 'text' : 'password'}
                  value={secret}
                  autoComplete="new-password"
                  hint="От 8 до 128 символов."
                  maxLength={128}
                  onChange={(event) => {
                    setSecret(event.target.value);
                  }}
                />
                <TextField
                  disabled={busy}
                  label="Повторите пароль"
                  type={show ? 'text' : 'password'}
                  value={repeated}
                  autoComplete="new-password"
                  maxLength={128}
                  onChange={(event) => {
                    setRepeated(event.target.value);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  aria-pressed={show}
                  disabled={busy}
                  onClick={() => {
                    setShow(!show);
                  }}
                >
                  {show ? 'Скрыть пароль' : 'Показать пароль'}
                </Button>
              </>
            )}
            {message && (
              <p className="field-error" role="alert">
                {message}
              </p>
            )}
            {notice && <p role="status">{notice}</p>}
            <Button
              type="submit"
              fullWidth
              loading={busy}
              disabled={timers.retry > 0}
            >
              {timers.retry > 0
                ? 'Повторить через ' + clockLabel(timers.retry)
                : step === 'contact'
                  ? 'Получить код'
                  : step === 'code'
                    ? 'Подтвердить код'
                    : 'Сохранить пароль'}
            </Button>
            {step === 'code' && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || timers.resend > 0 || timers.retry > 0}
                  onClick={resend}
                >
                  {timers.resend > 0
                    ? 'Отправить код повторно через ' +
                      clockLabel(timers.resend)
                    : 'Отправить код повторно'}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    token.current = '';
                    setCode('');
                    setMessage('');
                    setNotice('');
                    setStep('contact');
                  }}
                >
                  {method === 'phone'
                    ? 'Изменить номер'
                    : 'Изменить адрес почты'}
                </Button>
              </>
            )}
          </form>
          <Link
            className="auth-catalog"
            to="/login"
            search={{
              redirect: returnTo,
              method,
              contact: method === 'phone' ? phone : email,
            }}
          >
            Вернуться ко входу
          </Link>
        </section>
      </main>
    </div>
  );
}
