import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { brandLogo } from '@/shared/branding';
import { ApiError, errorMessage } from '@/shared/api';
import { Alert, Button, Input, Select, Checkbox } from '@/shared/ui';
import { normalizeKyrgyzPhone } from '@/shared/lib/phone';
import {
  emailSchema,
  getSession,
  sessionKey,
  subjectLabels,
} from '@/entities/session';
import { guestHeaders } from '@/entities/diagnostic';
import { safeReturnTo } from '@/features/authentication';
import {
  getConsent,
  startRegistration,
  verifyRegistration,
  completeRegistration,
  startParentConsent,
  confirmParentConsent,
  resendCode,
  registrationSubjects,
  type RegistrationSubject,
} from '@/features/registration';
import './register-page.css';

type Step = 'start' | 'verify' | 'profile' | 'parent-phone' | 'parent-verify';
type Consent = Awaited<ReturnType<typeof getConsent>>;

function todayInBishkek() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bishkek',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function registrationError(error: unknown): string {
  if (!(error instanceof ApiError)) return errorMessage(error);
  if (error.code === 'flow_invalid')
    return 'Время подтверждения истекло. Начните регистрацию заново.';
  if (error.code === 'code_invalid')
    return 'Неверный или просроченный код. Проверьте код и повторите.';
  if (error.code === 'registration_failed')
    return 'Не удалось создать аккаунт. Попробуйте другой номер или почту.';
  if (error.code === 'consent_version_unknown')
    return 'Текст согласия обновился. Загрузите его ещё раз и подтвердите.';
  if (error.code === 'invalid_phone')
    return 'Проверьте номер телефона Кыргызстана.';
  if (error.code === 'invalid_email') return 'Проверьте адрес почты.';
  if (error.code === 'invalid_birth_date') return 'Проверьте дату рождения.';
  if (error.code?.startsWith('password_'))
    return 'Пароль не подошёл. Используйте от 8 до 128 символов без пробелов по краям.';
  if (error.status === 429)
    return `Слишком много попыток. Повторите позже${error.retryAfter ? `, через ${String(error.retryAfter)} сек.` : '.'}`;
  return errorMessage(error);
}

export function RegisterPage({
  returnTo,
  initialSubjects,
}: {
  returnTo: string;
  initialSubjects: RegistrationSubject[];
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const pending = useRef<AbortController | null>(null);
  const [step, setStep] = useState<Step>('start');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [notice, setNotice] = useState('');
  const [consent, setConsent] = useState<Consent | null>(null);
  const [consentError, setConsentError] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [registrationToken, setRegistrationToken] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('11');
  const [goal, setGoal] = useState('');
  const [password, setPassword] = useState('');
  const [subjects, setSubjects] =
    useState<RegistrationSubject[]>(initialSubjects);
  const [parentPhone, setParentPhone] = useState('');
  const [parentToken, setParentToken] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    void Promise.allSettled([
      getConsent(controller.signal),
      getSession(controller.signal),
    ]).then((results) => {
      if (controller.signal.aborted) return;
      const legal = results[0];
      if (legal.status === 'fulfilled') setConsent(legal.value);
      else setConsentError(true);
      const session = results[1];
      if (
        session.status === 'fulfilled' &&
        session.value?.account_status === 'pending_parent_consent'
      ) {
        setStep('parent-phone');
      }
    });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, []);

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return;
    setFeedback('');
    setNotice('');
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      await action(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        setFeedback(registrationError(error));
        if (
          error instanceof ApiError &&
          error.code === 'consent_version_unknown'
        ) {
          setConsent(null);
          setConsentError(true);
          setAccepted(false);
        }
        if (error instanceof ApiError && error.code === 'flow_invalid') {
          setStep(step === 'parent-verify' ? 'parent-phone' : 'start');
          setRegistrationToken('');
          setParentToken('');
        }
      }
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  async function reloadConsent() {
    await run(async (signal) => {
      const legal = await getConsent(signal);
      setConsent(legal);
      setConsentError(false);
      setAccepted(false);
    });
  }

  async function finishAccess(signal: AbortSignal) {
    const session = await getSession(signal);
    if (
      !session ||
      !session.study_access ||
      session.account_status !== 'active'
    ) {
      setStep('parent-phone');
      return;
    }
    await client.cancelQueries();
    client.clear();
    client.setQueryData(sessionKey, session);
    await navigate({ href: safeReturnTo(returnTo), replace: true });
  }

  function submitStart(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async (signal) => {
      const date = z.iso.date().safeParse(birthDate);
      if (
        !date.success ||
        birthDate < '1900-01-01' ||
        birthDate > todayInBishkek()
      ) {
        setFeedback('Проверьте дату рождения.');
        return;
      }
      const recipient =
        method === 'phone'
          ? normalizeKyrgyzPhone(phone)
          : emailSchema.safeParse(email).data;
      if (!recipient) {
        setFeedback(
          method === 'phone'
            ? 'Введите номер в формате +996XXXXXXXXX.'
            : 'Проверьте адрес почты.',
        );
        return;
      }
      const result = await startRegistration(
        method === 'phone'
          ? { phone: recipient, birth_date: birthDate }
          : { email: recipient, birth_date: birthDate },
        signal,
      );
      setRegistrationToken(result.registration_token);
      setCode('');
      setStep(result.verification_required ? 'verify' : 'profile');
    });
  }

  function submitCode(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setFeedback('Введите код из 6 цифр.');
      return;
    }
    void run(async (signal) => {
      await verifyRegistration(registrationToken, code, signal);
      setCode('');
      setStep('profile');
    });
  }

  function submitProfile(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!consent || !accepted) {
      setFeedback('Прочитайте текст согласия и подтвердите его.');
      return;
    }
    if (!/^[\p{L}\p{M} '\-’]{1,100}$/u.test(name.trim())) {
      setFeedback('Введите имя буквами.');
      return;
    }
    if (
      password.length < 8 ||
      password.length > 128 ||
      password.trim() !== password
    ) {
      setFeedback('Пароль: от 8 до 128 символов, без пробелов по краям.');
      return;
    }
    if (!goal.trim() || goal.trim().length > 120) {
      setFeedback('Укажите цель подготовки до 120 символов.');
      return;
    }
    if (subjects.length === 0) {
      setFeedback('Выберите хотя бы один предмет.');
      return;
    }
    void run(async (signal) => {
      let guestId: string | undefined;
      try {
        guestId = guestHeaders()['X-Guest-Id'];
      } catch {
        guestId = undefined;
      }
      const result = await completeRegistration(
        {
          token: registrationToken,
          password,
          name: name.trim(),
          grade: Number(grade),
          goal: goal.trim(),
          subjects,
          consent_version: consent.version,
        },
        signal,
        guestId,
      );
      setPassword('');
      if (result.study_access && result.account_status === 'active')
        await finishAccess(signal);
      else {
        setAccepted(false);
        setStep('parent-phone');
      }
    });
  }

  function submitParentPhone(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeKyrgyzPhone(parentPhone);
    if (!normalized) {
      setFeedback('Введите номер родителя в формате +996XXXXXXXXX.');
      return;
    }
    void run(async (signal) => {
      const result = await startParentConsent(normalized, signal);
      setParentToken(result.consent_token);
      setCode('');
      setStep('parent-verify');
    });
  }

  function submitParentCode(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setFeedback('Введите код из 6 цифр.');
      return;
    }
    if (!consent || !accepted) {
      setFeedback('Прочитайте текст согласия и подтвердите его.');
      return;
    }
    void run(async (signal) => {
      await confirmParentConsent(parentToken, code, consent.version, signal);
      await finishAccess(signal);
    });
  }

  function resend(token: string) {
    void run(async (signal) => {
      await resendCode(token, signal);
      setNotice('Новый код отправлен.');
    });
  }

  const legal = (step === 'profile' || step === 'parent-verify') && (
    <div className="register-legal">
      <h2>Согласие на обработку данных</h2>
      {consent ? (
        <>
          <div className="register-legal-text" tabIndex={0}>
            {consent.text}
          </div>
          {consent.stored_outside_kg && (
            <p>Данные могут храниться за пределами Кыргызстана.</p>
          )}
          <label className="register-check">
            <Checkbox
              checked={accepted}
              onChange={(event) => {
                setAccepted(event.target.checked);
              }}
            />
            Я ознакомился(-ась) с текстом согласия
          </label>
        </>
      ) : (
        <>
          <p>Не удалось загрузить действующий текст согласия.</p>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void reloadConsent()}
          >
            Загрузить текст
          </Button>
        </>
      )}
      {consentError && consent && (
        <p>Текст согласия обновился. Загрузите его ещё раз.</p>
      )}
    </div>
  );

  return (
    <div className="auth-page register-page">
      <a className="skip-link" href="#main">
        К форме регистрации
      </a>
      <main id="main" className="auth-main">
        <section
          className="auth-panel register-panel"
          aria-labelledby="register-heading"
        >
          <Link className="auth-logo" to="/" aria-label="Главная">
            <img src={brandLogo} alt="" width={40} height={40} />
          </Link>
          <h1 id="register-heading" className="auth-heading">
            {step === 'start'
              ? 'Создать аккаунт'
              : step === 'verify'
                ? 'Подтвердить контакт'
                : step === 'profile'
                  ? 'О себе'
                  : step === 'parent-phone'
                    ? 'Согласие родителя'
                    : 'Подтвердить согласие'}
          </h1>
          <p className="auth-description">
            {step === 'start'
              ? 'Укажите телефон или почту и дату рождения.'
              : step === 'verify'
                ? 'Введите код из SMS или письма.'
                : step === 'profile'
                  ? 'Заполните профиль для подготовки.'
                  : step === 'parent-phone'
                    ? 'Для доступа к занятиям нужен код на телефон родителя.'
                    : 'Введите код, отправленный родителю.'}
          </p>
          {step === 'start' && (
            <form className="auth-form" onSubmit={submitStart} noValidate>
              <div
                className="auth-method"
                role="group"
                aria-label="Способ регистрации"
              >
                <Button
                  type="button"
                  variant={method === 'phone' ? 'default' : 'outline'}
                  aria-pressed={method === 'phone'}
                  onClick={() => {
                    setMethod('phone');
                  }}
                >
                  По телефону
                </Button>
                <Button
                  type="button"
                  variant={method === 'email' ? 'default' : 'outline'}
                  aria-pressed={method === 'email'}
                  onClick={() => {
                    setMethod('email');
                  }}
                >
                  По почте
                </Button>
              </div>
              {method === 'phone' ? (
                <Input
                  label="Номер телефона"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+996XXXXXXXXX"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                  }}
                />
              ) : (
                <Input
                  label="Электронная почта"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                  }}
                />
              )}
              <Input
                label="Дата рождения"
                type="date"
                value={birthDate}
                min="1900-01-01"
                max={todayInBishkek()}
                onChange={(event) => {
                  setBirthDate(event.target.value);
                }}
              />
              <Button
                type="submit"
                fullWidth
                loading={busy}
                loadingLabel="Продолжаем…"
              >
                Продолжить
              </Button>
            </form>
          )}
          {step === 'verify' && (
            <form className="auth-form" onSubmit={submitCode}>
              <Input
                label="Код подтверждения"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, ''));
                }}
              />
              <Button
                type="submit"
                fullWidth
                loading={busy}
                loadingLabel="Проверяем код…"
              >
                Подтвердить код
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  resend(registrationToken);
                }}
              >
                Отправить код ещё раз
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setStep('start');
                }}
              >
                Изменить контакт
              </Button>
            </form>
          )}
          {step === 'profile' && (
            <form className="auth-form" onSubmit={submitProfile}>
              <Input
                label="Имя"
                autoComplete="given-name"
                maxLength={100}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                }}
              />
              <Select
                label="Класс"
                value={grade}
                onChange={(event) => {
                  setGrade(event.target.value);
                }}
                options={Array.from({ length: 11 }, (_, index) => ({
                  value: String(index + 1),
                  label: `${String(index + 1)} класс`,
                }))}
              />
              <Input
                label="Цель подготовки"
                maxLength={120}
                placeholder="Например, поступить в вуз"
                value={goal}
                onChange={(event) => {
                  setGoal(event.target.value);
                }}
              />
              <fieldset className="register-subjects">
                <legend>Предметы подготовки</legend>
                {registrationSubjects.map((subject) => (
                  <label key={subject} className="register-check">
                    <Checkbox
                      checked={subjects.includes(subject)}
                      onChange={(event) => {
                        setSubjects((current) =>
                          event.target.checked
                            ? [...current, subject]
                            : current.filter((item) => item !== subject),
                        );
                      }}
                    />
                    {subjectLabels[subject]}
                  </label>
                ))}
              </fieldset>
              <Input
                label="Пароль"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                }}
                hint="От 8 до 128 символов без пробелов по краям."
              />
              {legal}
              <Button
                type="submit"
                fullWidth
                loading={busy}
                loadingLabel="Создаём аккаунт…"
                disabled={!consent || !accepted}
              >
                Создать аккаунт
              </Button>
            </form>
          )}
          {step === 'parent-phone' && (
            <form className="auth-form" onSubmit={submitParentPhone}>
              <Input
                label="Телефон родителя"
                type="tel"
                placeholder="+996XXXXXXXXX"
                value={parentPhone}
                onChange={(event) => {
                  setParentPhone(event.target.value);
                }}
              />
              <Button
                type="submit"
                fullWidth
                loading={busy}
                loadingLabel="Отправляем код…"
              >
                Отправить код родителю
              </Button>
            </form>
          )}
          {step === 'parent-verify' && (
            <form className="auth-form" onSubmit={submitParentCode}>
              <Input
                label="Код родителя"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, ''));
                }}
              />
              {legal}
              <Button
                type="submit"
                fullWidth
                loading={busy}
                loadingLabel="Проверяем код…"
                disabled={!consent || !accepted}
              >
                Подтвердить согласие
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  resend(parentToken);
                }}
              >
                Отправить код ещё раз
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setStep('parent-phone');
                }}
              >
                Изменить номер родителя
              </Button>
            </form>
          )}
          {feedback && (
            <Alert
              className="auth-feedback"
              variant="error"
              title="Не удалось продолжить"
              role="alert"
            >
              {feedback}
            </Alert>
          )}
          {notice && (
            <Alert
              className="auth-feedback"
              variant="success"
              title="Код отправлен"
              role="status"
            >
              {notice}
            </Alert>
          )}
          <Link
            className="auth-catalog"
            to="/login"
            search={{ redirect: returnTo }}
          >
            Уже есть аккаунт? Войти <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>
    </div>
  );
}
