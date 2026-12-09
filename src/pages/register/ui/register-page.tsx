import { env } from '@/shared/config';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { brandLogo } from '@/shared/branding';
import { ApiError, errorMessage } from '@/shared/api';
import {
  Alert,
  Button,
  Input,
  NativeSelect,
  DateSelect,
  Checkbox,
  OneTimeCodeInput,
} from '@/shared/ui';
import { normalizeKyrgyzPhone, usePhoneInput } from '@/shared/lib/phone';
import { emailSchema, getSession, sessionKey } from '@/entities/session';
import { guestHeaders } from '@/entities/diagnostic';
import { safeReturnTo } from '@/features/authentication';
import { markTrialWelcomePending } from '@/features/subscription-access';
import {
  getConsent,
  startRegistration,
  verifyRegistration,
  completeRegistration,
  findConsultation,
  findConsultationProfile,
  startParentConsent,
  confirmParentConsent,
  resendCode,
  type CompleteRegistrationInput,
  type RegistrationSubject,
} from '@/features/registration';
import './register-page.css';

type Step = 'form' | 'verify' | 'parent-phone' | 'parent-verify' | 'created';
type Method = 'phone' | 'email';
type Consent = Awaited<ReturnType<typeof getConsent>>;
type Field =
  | 'phone'
  | 'email'
  | 'password'
  | 'repeat'
  | 'name'
  | 'grade'
  | 'birthDate'
  | 'accepted';
type FieldErrors = Partial<Record<Field, string | undefined>>;
type Flow = {
  key: string;
  token: string;
  verificationRequired: boolean;
  verified: boolean;
};

const gradeOptions = [
  { value: '9', label: '9 класс' },
  { value: '10', label: '10 класс' },
  { value: '11', label: '11 класс' },
  { value: 'graduate', label: 'Уже окончил(а) школу' },
];

const headings: Record<Step, string> = {
  form: 'Создать аккаунт',
  verify: 'Подтвердить контакт',
  'parent-phone': 'Согласие родителя',
  'parent-verify': 'Подтвердить согласие',
  created: 'Аккаунт создан',
};

const descriptions: Record<Exclude<Step, 'form'>, string> = {
  verify: 'Введите код из SMS.',
  'parent-phone': 'Для доступа к занятиям нужен код на телефон родителя.',
  'parent-verify': 'Введите код, отправленный родителю.',
  created: 'Войдите с паролем, который только что придумали.',
};

function todayInBishkek() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bishkek',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** The test the student takes decides the language; extra choices come from the link. */
function profileSubjects(chosen: RegistrationSubject[]) {
  const language: RegistrationSubject = chosen.includes('kyrgyz_language')
    ? 'kyrgyz_language'
    : 'russian_language';
  return [...new Set<RegistrationSubject>(['math', language, ...chosen])].slice(
    0,
    10,
  );
}

function readGuestId() {
  // Cookie registration still works when browser storage is unavailable.
  try {
    return guestHeaders()['X-Guest-Id'];
  } catch {
    return undefined;
  }
}

function registrationError(error: unknown): string {
  if (!(error instanceof ApiError)) return errorMessage(error);
  if (error.code === 'flow_invalid')
    return 'Время подтверждения истекло. Отправьте форму ещё раз.';
  if (error.code === 'code_invalid')
    return 'Неверный или просроченный код. Проверьте код и повторите.';
  if (error.code === 'consent_version_unknown')
    return 'Текст согласия обновился. Ознакомьтесь с ним и подтвердите снова.';
  if (error.code === 'invalid_phone')
    return 'Проверьте номер телефона Кыргызстана.';
  if (error.code === 'invalid_email') return 'Проверьте адрес почты.';
  if (error.code === 'invalid_birth_date') return 'Проверьте дату рождения.';
  if (error.code === 'password_too_common')
    return 'Этот пароль слишком простой. Придумайте другой.';
  if (error.code?.startsWith('password_'))
    return 'Пароль не подошёл. Используйте от 8 до 128 символов без пробелов по краям.';
  if (error.code === 'sms_unavailable')
    return 'Сейчас не удаётся отправить код. Попробуйте позже или выберите почту.';
  if (error.status === 429)
    return `Слишком много попыток. Повторите позже${error.retryAfter ? `, через ${String(error.retryAfter)} сек.` : '.'}`;
  return errorMessage(error);
}

export function RegisterPage({
  returnTo,
  initialSubjects,
  pendingParent = false,
}: {
  returnTo: string;
  initialSubjects: RegistrationSubject[];
  pendingParent?: boolean;
}) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const pending = useRef<AbortController | null>(null);
  // One-time tokens stay in memory. Reusing the flow keeps retries within the server limit.
  const flow = useRef<Flow | null>(null);
  const main = useRef<HTMLElement>(null);
  const [step, setStep] = useState<Step>(
    pendingParent ? 'parent-phone' : 'form',
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [taken, setTaken] = useState<Method | null>(null);
  const [notice, setNotice] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [consent, setConsent] = useState<Consent | null>(null);
  const [consentError, setConsentError] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [method, setMethod] = useState<Method>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [code, setCode] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentToken, setParentToken] = useState('');

  function edit(field: Field) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFeedback('');
    setTaken(null);
  }
  const phoneInput = usePhoneInput(phone, (value) => {
    setPhone(value);
    edit('phone');
  });

  useEffect(() => {
    const controller = new AbortController();
    getConsent(controller.signal).then(
      (legal) => {
        if (!controller.signal.aborted) setConsent(legal);
      },
      () => {
        if (!controller.signal.aborted) setConsentError(true);
      },
    );
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, []);

  useEffect(() => {
    // Имя и класс из анкеты на сайте подставляем сами, чтобы не вводить заново.
    const controller = new AbortController();
    findConsultationProfile(controller.signal, readGuestId()).then(
      (found) => {
        const answers = found?.answers;
        if (controller.signal.aborted || !answers) return;
        if (answers.name) setName((current) => current || answers.name || '');
        const known = ['9', '10', '11', 'graduate'];
        const value = String(answers.grade ?? '');
        if (known.includes(value)) setGrade((current) => current || value);
      },
      () => undefined,
    );
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    main.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (pending.current) return;
    setFeedback('');
    setTaken(null);
    setNotice('');
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      await action(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) handleError(error);
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function handleError(error: unknown) {
    const failure = error instanceof ApiError ? error.code : undefined;
    // The server reports an occupied contact only at the last step.
    if (failure === 'registration_failed') {
      setStep('form');
      setTaken(method);
      return;
    }
    setFeedback(registrationError(error));
    if (failure === 'consent_version_unknown') {
      setConsent(null);
      setConsentError(true);
      setAccepted(false);
    }
    if (failure === 'flow_invalid') {
      if (step === 'parent-verify') {
        setStep('parent-phone');
        setParentToken('');
      } else {
        flow.current = null;
        setStep('form');
      }
    }
    if (failure?.startsWith('password_')) setStep('form');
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
    const session = await getSession(signal).catch((error: unknown) => {
      if (signal.aborted) throw error;
      return null;
    });
    // The account exists but the browser holds no session: sign in, do not register again.
    if (!session) {
      setStep('created');
      return;
    }
    if (!session.study_access || session.account_status !== 'active') {
      setStep('parent-phone');
      return;
    }
    await client.cancelQueries();
    client.clear();
    client.setQueryData(sessionKey, session);
    // Both callers finish a freshly created account: greet it once on the next screen.
    markTrialWelcomePending();
    await navigate({ href: safeReturnTo(returnTo), replace: true });
  }

  async function createAccount(signal: AbortSignal) {
    const current = flow.current;
    if (!current || !consent) return;
    const guestId = readGuestId();
    const input: CompleteRegistrationInput = {
      token: current.token,
      password,
      name: cleanName(name),
      grade: grade === 'graduate' ? 11 : Number(grade),
      goal: 'Подготовиться к ОРТ',
      subjects: profileSubjects(initialSubjects),
      consent_version: consent.version,
    };
    const consultationId = await findConsultation(signal, guestId);
    let result;
    try {
      result = await completeRegistration(
        consultationId ? { ...input, consultation_id: consultationId } : input,
        signal,
        guestId,
      );
    } catch (error) {
      // A stale questionnaire must not block the account: the guest tests move anyway.
      if (
        !consultationId ||
        !(error instanceof ApiError) ||
        !error.code?.startsWith('consultation_')
      )
        throw error;
      result = await completeRegistration(input, signal, guestId);
    }
    flow.current = null;
    setPassword('');
    setRepeat('');
    if (result.study_access && result.account_status === 'active')
      await finishAccess(signal);
    else {
      setAccepted(false);
      setStep('parent-phone');
    }
  }

  function validate() {
    const found: FieldErrors = {};
    const recipient =
      method === 'phone'
        ? normalizeKyrgyzPhone(phone)
        : emailSchema.safeParse(email).data;
    if (!recipient) {
      if (method === 'phone')
        found.phone = 'Введите номер в формате +996 (XXX) XX-XX-XX.';
      else found.email = 'Проверьте адрес почты.';
    }
    if (
      password.length < 8 ||
      password.length > 128 ||
      password.trim() !== password
    )
      found.password = 'Пароль: от 8 до 128 символов, без пробелов по краям.';
    else if (/^(.)\1*$/u.test(password))
      found.password = 'Этот пароль слишком простой. Придумайте другой.';
    else if (password !== repeat) found.repeat = 'Пароли не совпадают.';
    if (!/^[\p{L} '-]{1,100}$/u.test(cleanName(name)))
      found.name = 'Введите имя буквами.';
    if (!grade) found.grade = 'Выберите класс.';
    if (
      !z.iso.date().safeParse(birthDate).success ||
      birthDate < '1900-01-01' ||
      birthDate > todayInBishkek()
    )
      found.birthDate = 'Проверьте дату рождения.';
    if (consent && !accepted)
      found.accepted = 'Подтвердите согласие на обработку данных.';
    setErrors(found);
    return Object.keys(found).length ? null : recipient;
  }

  function submitForm(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !consent) return;
    const recipient = validate();
    if (!recipient) return;
    void run(async (signal) => {
      const contact =
        method === 'phone' ? { phone: recipient } : { email: recipient };
      const input = { ...contact, birth_date: birthDate };
      const key = JSON.stringify(input);
      if (flow.current?.key !== key) {
        const started = await startRegistration(input, signal);
        flow.current = {
          key,
          token: started.registration_token,
          verificationRequired: started.verification_required,
          verified: false,
        };
      }
      if (flow.current.verificationRequired && !flow.current.verified) {
        setCode('');
        setStep('verify');
        return;
      }
      await createAccount(signal);
    });
  }

  function submitCode(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setFeedback('Введите код из 6 цифр.');
      return;
    }
    void run(async (signal) => {
      const current = flow.current;
      if (!current) return;
      if (!current.verified) {
        await verifyRegistration(current.token, code, signal);
        current.verified = true;
      }
      await createAccount(signal);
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

  const consentFallback = (
    <div className="register-legal">
      <p>
        {consentError
          ? 'Не удалось загрузить действующий текст согласия.'
          : 'Загружаем текст согласия…'}
      </p>
      {consentError && (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => void reloadConsent()}
        >
          Загрузить текст
        </Button>
      )}
    </div>
  );
  const consentText = consent && (
    <>
      <div className="register-legal-text" tabIndex={0}>
        {consent.text}
      </div>
      {consent.stored_outside_kg && (
        <p>Данные могут храниться за пределами Кыргызстана.</p>
      )}
    </>
  );
  const consentBox = (label: string) => (
    <label className="register-check">
      <Checkbox
        checked={accepted}
        aria-invalid={errors.accepted ? true : undefined}
        aria-describedby={
          errors.accepted ? 'register-consent-error' : undefined
        }
        onChange={(event) => {
          setAccepted(event.target.checked);
          edit('accepted');
        }}
      />
      {label}
    </label>
  );

  return (
    <div className="auth-page">
      <a className="skip-link" href="#main">
        К форме регистрации
      </a>
      <main id="main" className="auth-main" ref={main}>
        <section className="auth-panel" aria-labelledby="register-heading">
          <Link className="auth-logo" to="/" aria-label="mental — главная">
            <img src={brandLogo} alt="" width={40} height={40} />
          </Link>
          <h1
            id="register-heading"
            className={
              step === 'form'
                ? 'auth-heading auth-heading--login'
                : 'auth-heading'
            }
          >
            {headings[step]}
          </h1>
          {step !== 'form' && (
            <p className="auth-description">
              {step === 'verify' && method === 'email'
                ? 'Введите код из письма.'
                : descriptions[step]}
            </p>
          )}
          {step === 'form' && (
            <form className="auth-form" onSubmit={submitForm} noValidate>
              <div
                className="auth-method"
                role="group"
                aria-label="Способ регистрации"
              >
                {(['phone', 'email'] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    variant={method === value ? 'default' : 'outline'}
                    aria-pressed={method === value}
                    disabled={busy}
                    onClick={() => {
                      setMethod(value);
                      setErrors({});
                      setFeedback('');
                      setTaken(null);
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
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+996 (XXX) XX-XX-XX"
                  disabled={busy}
                  {...phoneInput}
                  error={errors.phone}
                />
              ) : (
                <Input
                  label="Электронная почта"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={320}
                  placeholder="name@example.com"
                  disabled={busy}
                  value={email}
                  error={errors.email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    edit('email');
                  }}
                />
              )}
              <Input
                label="Пароль"
                name="password"
                type="password"
                autoComplete="new-password"
                maxLength={128}
                placeholder="Не меньше 8 символов"
                disabled={busy}
                value={password}
                error={errors.password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  edit('password');
                }}
              />
              <Input
                label="Повторите пароль"
                name="password-repeat"
                type="password"
                autoComplete="new-password"
                maxLength={128}
                placeholder="Тот же пароль ещё раз"
                disabled={busy}
                value={repeat}
                error={errors.repeat}
                onChange={(event) => {
                  setRepeat(event.target.value);
                  edit('repeat');
                }}
              />
              <Input
                label="Имя"
                name="name"
                autoComplete="given-name"
                maxLength={100}
                placeholder="Как вас зовут"
                disabled={busy}
                value={name}
                error={errors.name}
                onChange={(event) => {
                  setName(event.target.value);
                  edit('name');
                }}
              />
              <NativeSelect
                label="Класс"
                name="grade"
                placeholder="Выберите класс"
                disabled={busy}
                value={grade}
                error={errors.grade}
                options={gradeOptions}
                onValueChange={(value) => {
                  setGrade(value);
                  edit('grade');
                }}
              />
              <DateSelect
                label="Дата рождения"
                fromYear={1950}
                toYear={Number(todayInBishkek().slice(0, 4)) - 6}
                newestFirst
                disabled={busy}
                value={birthDate}
                error={errors.birthDate}
                onChange={(value) => {
                  setBirthDate(value);
                  edit('birthDate');
                }}
              />
              {consent ? (
                <div className="register-consent">
                  {consentBox(
                    'Согласен(на) на обработку моих данных для регистрации и обучения',
                  )}
                  {errors.accepted && (
                    <p
                      id="register-consent-error"
                      className="field-error"
                      role="alert"
                    >
                      {errors.accepted}
                    </p>
                  )}
                  <details className="register-legal">
                    <summary>Текст согласия</summary>
                    {consentText}
                  </details>
                </div>
              ) : (
                consentFallback
              )}
              <Button
                type="submit"
                fullWidth
                loading={busy}
                loadingLabel="Создаём аккаунт…"
                disabled={!consent}
              >
                Зарегистрироваться
              </Button>
            </form>
          )}
          {step === 'verify' && (
            <form className="auth-form" onSubmit={submitCode}>
              <OneTimeCodeInput
                label="Код подтверждения"
                value={code}
                onCodeChange={setCode}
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
                  if (flow.current) resend(flow.current.token);
                }}
              >
                Отправить код ещё раз
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setFeedback('');
                  setStep('form');
                }}
              >
                Изменить контакт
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
              <OneTimeCodeInput
                label="Код родителя"
                value={code}
                onCodeChange={setCode}
              />
              {consent ? (
                <div className="register-legal">
                  <h2>Согласие на обработку данных</h2>
                  {consentText}
                  {consentBox('Я ознакомился(-ась) с текстом согласия')}
                </div>
              ) : (
                consentFallback
              )}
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
          {taken && (
            <Alert
              className="auth-feedback"
              variant="error"
              title={
                taken === 'phone'
                  ? 'Этот номер уже зарегистрирован'
                  : 'Эта почта уже зарегистрирована'
              }
              role="alert"
            >
              <Link
                className="text-link"
                to="/login"
                search={{
                  redirect: returnTo,
                  method: taken,
                  contact: taken === 'phone' ? phone : email.trim(),
                }}
              >
                Войти в аккаунт
              </Link>
            </Alert>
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
          <p className="auth-legal">
            <a href={env.privacyUrl}>Политика конфиденциальности</a>
            <span aria-hidden="true">·</span>
            <a href={env.termsUrl}>Пользовательское соглашение</a>
          </p>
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

/** The server accepts letters, spaces, hyphens and the plain apostrophe. */
function cleanName(value: string) {
  return value
    .normalize('NFC')
    .replaceAll('’', "'")
    .replace(/\s+/g, ' ')
    .trim();
}
