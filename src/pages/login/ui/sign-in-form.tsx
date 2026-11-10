import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { sessionKey, signIn, emailSchema } from '@/entities/session';
import { guestHeaders } from '@/entities/diagnostic';
import { safeReturnTo } from '@/features/authentication';
import { ApiError, errorMessage } from '@/shared/api';
import { Alert, Button, Input } from '@/shared/ui';
import { useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import {
  formatKyrgyzPhone,
  localPhoneDigits,
  normalizeKyrgyzPhone,
  phoneCaretPosition,
  phonePrefix,
} from '@/shared/lib/phone';

const passwordSchema = z
  .string()
  .min(1, 'Введите пароль.')
  .max(1024, 'Пароль не должен быть длиннее 1024 символов.');
const credentialsSchema = z.discriminatedUnion('method', [
  z
    .object({
      method: z.literal('phone'),
      phone: z.string().trim(),
      password: passwordSchema,
    })
    .refine(({ phone }) => normalizeKyrgyzPhone(phone) !== null, {
      path: ['phone'],
      message: 'Введите номер в формате +996 (XXX) XX-XX-XX.',
    }),
  z.object({
    method: z.literal('email'),
    email: emailSchema,
    password: passwordSchema,
  }),
]);

type FieldErrors = {
  email?: string | undefined;
  phone?: string | undefined;
  password?: string | undefined;
};
type Feedback = {
  tone: 'error' | 'info';
  title: string;
  detail: string;
};

export function SignInForm({
  returnTo,
  demoAccount,
}: {
  returnTo: string;
  // Только в демо-сборке: заполняет поля готовым вымышленным аккаунтом (сам вход не запускает).
  demoAccount?: { phone: string; password: string } | undefined;
}) {
  const client = useQueryClient();
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const navigate = useNavigate();
  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [email, setEmail] = useState('');
  const retryUntil = useRef(0);
  const [retrySeconds, setRetrySeconds] = useState(0);
  useEffect(() => {
    if (retrySeconds <= 0) return;
    const timer = setInterval(() => {
      setRetrySeconds(
        Math.max(0, Math.ceil((retryUntil.current - performance.now()) / 1000)),
      );
    }, 250);
    return () => {
      clearInterval(timer);
    };
  }, [retrySeconds]);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [checking, setChecking] = useState(false);

  async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || performance.now() < retryUntil.current) return;
    setFeedback(null);
    const parsed = credentialsSchema.safeParse({
      method,
      phone,
      email,
      password,
    });
    if (!parsed.success) {
      setErrors({
        email: parsed.error.issues.find((issue) => issue.path[0] === 'email')
          ?.message,
        phone: parsed.error.issues.find((issue) => issue.path[0] === 'phone')
          ?.message,
        password: parsed.error.issues.find(
          (issue) => issue.path[0] === 'password',
        )?.message,
      });
      return;
    }
    setErrors({});

    const credentials =
      parsed.data.method === 'email'
        ? { email: parsed.data.email, password: parsed.data.password }
        : {
            phone: normalizeKyrgyzPhone(parsed.data.phone) ?? '',
            password: parsed.data.password,
          };
    let guestId: string | undefined;
    // Cookie login still works when browser storage is unavailable.
    try {
      guestId = guestHeaders()['X-Guest-Id'];
    } catch {
      guestId = undefined;
    }
    const controller = new AbortController();
    pending.current = controller;
    setChecking(true);
    try {
      const session = await signIn(credentials, controller.signal, guestId);
      await client.cancelQueries();
      client.clear();
      client.setQueryData(sessionKey, session);
      await navigate({ href: safeReturnTo(returnTo), replace: true });
    } catch (error) {
      if (!controller.signal.aborted) {
        if (
          error instanceof ApiError &&
          (error.status === 429 || (error.status === 503 && error.retryAfter))
        ) {
          const seconds = error.retryAfter ?? 900;
          retryUntil.current = performance.now() + seconds * 1000;
          setRetrySeconds(seconds);
        }
        setFeedback({
          tone: 'error',
          title: 'Не удалось войти',
          detail:
            error instanceof ApiError && error.status === 401
              ? method === 'email'
                ? 'Проверьте почту и пароль.'
                : 'Проверьте номер телефона и пароль.'
              : error instanceof ApiError && error.status === 429
                ? 'Слишком много попыток. Дождитесь окончания паузы и повторите вход.'
                : error instanceof ApiError && error.status === 422
                  ? method === 'email'
                    ? 'Проверьте адрес почты и пароль.'
                    : 'Проверьте формат номера телефона и пароль.'
                  : errorMessage(error),
        });
      }
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) {
        setPassword('');
        setChecking(false);
      }
    }
  }

  return (
    <>
      <form
        className="auth-form"
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className="auth-method" role="group" aria-label="Способ входа">
          {(['phone', 'email'] as const).map((value) => (
            <Button
              key={value}
              type="button"
              variant={method === value ? 'default' : 'outline'}
              aria-pressed={method === value}
              disabled={checking}
              onClick={() => {
                setMethod(value);
                setErrors({});
                setFeedback(null);
              }}
            >
              {value === 'phone' ? 'По телефону' : 'По почте'}
            </Button>
          ))}
        </div>
        {method === 'phone' ? (
          <Input
            label="Номер телефона"
            name="phone"
            disabled={checking}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+996 (XXX) XX-XX-XX"
            value={phone}
            error={errors.phone}
            onClick={(event) => {
              const input = event.currentTarget;
              if ((input.selectionStart ?? 0) < phonePrefix.length)
                input.setSelectionRange(phonePrefix.length, phonePrefix.length);
            }}
            onKeyDown={(event) => {
              const input = event.currentTarget;
              if (
                event.key === 'Backspace' &&
                input.selectionStart === input.selectionEnd &&
                (input.selectionStart ?? 0) <= phonePrefix.length
              )
                event.preventDefault();
            }}
            onChange={(event) => {
              const input = event.currentTarget;
              const raw = input.value;
              let cursorDigits = localPhoneDigits(
                raw.slice(0, input.selectionStart ?? raw.length),
              ).length;
              let digits = localPhoneDigits(raw);
              const isDeletingSeparator =
                'inputType' in event.nativeEvent &&
                event.nativeEvent.inputType === 'deleteContentBackward' &&
                digits === localPhoneDigits(phone) &&
                cursorDigits > 0;
              if (isDeletingSeparator) {
                digits =
                  digits.slice(0, cursorDigits - 1) +
                  digits.slice(cursorDigits);
                cursorDigits -= 1;
              }
              const formatted = formatKyrgyzPhone(digits);
              setPhone(formatted);
              setErrors((current) => ({ ...current, phone: undefined }));
              setFeedback(null);
              requestAnimationFrame(() => {
                if (
                  document.activeElement === input &&
                  input.value === formatted &&
                  input.selectionStart === input.selectionEnd
                ) {
                  const position = phoneCaretPosition(formatted, cursorDigits);
                  input.setSelectionRange(position, position);
                }
              });
            }}
            onBlur={() => {
              if (localPhoneDigits(phone).length === 0) setPhone('');
            }}
          />
        ) : (
          <Input
            label="Электронная почта"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={320}
            placeholder="name@example.com"
            disabled={checking}
            value={email}
            error={errors.email}
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors((current) => ({ ...current, email: undefined }));
              setFeedback(null);
            }}
          />
        )}
        <Input
          label="Пароль"
          name="password"
          disabled={checking}
          type="password"
          autoComplete="current-password"
          placeholder="Введите пароль"
          value={password}
          error={errors.password}
          onChange={(event) => {
            setPassword(event.target.value);
            setErrors((current) => ({ ...current, password: undefined }));
            setFeedback(null);
          }}
        />
        <Button
          type="submit"
          fullWidth
          disabled={retrySeconds > 0}
          loading={checking}
          loadingLabel="Входим…"
        >
          {retrySeconds > 0
            ? `Повторить через ${String(retrySeconds)} сек.`
            : 'Войти'}
        </Button>
      </form>
      {feedback && (
        <Alert
          className="auth-feedback"
          variant={feedback.tone}
          title={feedback.title}
          role={feedback.tone === 'error' ? 'alert' : 'status'}
        >
          {feedback.detail}
        </Alert>
      )}
      {import.meta.env.MODE === 'demo' && demoAccount && (
        <Button
          type="button"
          variant="outline"
          className="auth-demo-fill"
          disabled={checking}
          onClick={() => {
            setMethod('phone');
            setPhone(formatKyrgyzPhone(localPhoneDigits(demoAccount.phone)));
            setPassword(demoAccount.password);
            setErrors({});
            setFeedback(null);
          }}
        >
          Заполнить демо-данными
        </Button>
      )}
    </>
  );
}
