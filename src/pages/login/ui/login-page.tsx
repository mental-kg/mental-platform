import { env } from '@/shared/config';
import { Link } from '@tanstack/react-router';
import { brandLogo } from '@/shared/branding';
import { Alert } from '@/shared/ui';
import { SignInForm } from './sign-in-form';
import './login-page.css';

export function LoginPage({
  returnTo = '/',
  initialMethod,
  initialContact,
  resetDone,
  accountClosed,
}: {
  returnTo?: string;
  initialMethod?: 'phone' | 'email' | undefined;
  initialContact?: string | undefined;
  resetDone?: boolean | undefined;
  accountClosed?: boolean | undefined;
}) {
  return (
    <div className="auth-page">
      <a className="skip-link" href="#main">
        К форме входа
      </a>
      <main id="main" className="auth-main">
        <section className="auth-panel" aria-labelledby="auth-heading">
          <Link className="auth-logo" to="/" aria-label="mental — главная">
            <img src={brandLogo} alt="" width={40} height={40} />
          </Link>
          <h1 id="auth-heading" className="auth-heading">
            Войти в аккаунт
          </h1>
          <p className="auth-description">
            Продолжите подготовку вместе с mental.
          </p>
          {resetDone && (
            <Alert variant="success" title="Пароль изменён" role="status">
              Войдите с новым паролем.
            </Alert>
          )}
          {accountClosed && (
            <Alert
              variant="success"
              title="Запрос на удаление принят"
              role="status"
            >
              Аккаунт закрыт. Все сеансы завершены.
            </Alert>
          )}
          <SignInForm
            returnTo={returnTo}
            initialMethod={initialMethod}
            initialContact={initialContact}
          />
          <p>
            <a href={env.privacyUrl}>Политика конфиденциальности</a>
            {' · '}
            <a href={env.termsUrl}>Пользовательское соглашение</a>
          </p>
          <p className="auth-note">
            Войдите по телефону или почте и паролю вашего аккаунта.
          </p>
          <Link
            className="auth-catalog"
            to="/register"
            search={{ redirect: returnTo }}
          >
            Нет аккаунта? Зарегистрироваться <span aria-hidden="true">→</span>
          </Link>
          <Link className="auth-catalog" to="/ort">
            Попробовать экзамен без входа <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>
    </div>
  );
}
