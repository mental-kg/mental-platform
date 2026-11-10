import { Link } from '@tanstack/react-router';
import { ArrowLeft, BookOpen, Check } from 'lucide-react';
import { brandLogo } from '@/shared/branding';
import { SignInForm } from './sign-in-form';
import './login-page.css';

export function LoginPage({ returnTo = '/' }: { returnTo?: string }) {
  return (
    <div className="auth-page">
      <a className="skip-link" href="#main">
        К форме входа
      </a>
      <header className="auth-topbar">
        <Link to="/" aria-label="mental — главная">
          <img src={brandLogo} alt="" width={40} height={40} />
        </Link>
        <Link to="/probniki" className="auth-back">
          <ArrowLeft size={16} aria-hidden="true" />К пробным экзаменам
        </Link>
      </header>
      <main id="main" className="auth-main">
        <aside className="auth-story" aria-label="О подготовке">
          <BookOpen size={38} strokeWidth={1.5} aria-hidden="true" />
          <h2>
            Большая цель.
            <br />
            Понятный следующий шаг.
          </h2>
          <p>
            Готовьтесь к ОРТ в своём темпе. От первой темы до полного пробного
            экзамена.
          </p>
          <ul>
            {[
              'Короткие уроки по каждому разделу',
              'Практика с разбором ответов',
              'Весь прогресс в одном месте',
            ].map((text) => (
              <li key={text}>
                <Check size={18} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
          <span className="auth-story__signature">
            Учиться. Понимать. Двигаться дальше.
          </span>
        </aside>
        <section className="auth-panel" aria-labelledby="auth-heading">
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
          <Link className="auth-catalog" to="/probniki">
            Попробовать экзамен без входа <span aria-hidden="true">→</span>
          </Link>
        </section>
      </main>
    </div>
  );
}
