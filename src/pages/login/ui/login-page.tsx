import { Link } from '@tanstack/react-router';
import { brandLogo } from '@/shared/branding';
import { SignInForm } from './sign-in-form';
import './login-page.css';

export function LoginPage({ returnTo = '/' }: { returnTo?: string }) {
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
          <SignInForm returnTo={returnTo} />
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
