import { useQuery } from '@tanstack/react-query';
import { sessionOptions, canStudy } from '@/entities/session';
import { LoadingState } from '@/shared/ui';
import { PlatformLayout } from './platform-layout';
import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { Menu, X } from 'lucide-react';
import { env } from '@/shared/config';
import { Alert } from '@/shared/ui';
import { brandLogo, brandMascot } from '@/shared/branding';
export function PublicExamLayout() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const withAccountLayout =
    pathname === '/ort' || pathname.startsWith('/ort/result/');
  const session = useQuery({ ...sessionOptions(), enabled: withAccountLayout });
  if (withAccountLayout && session.isPending)
    return <LoadingState text="Загружаем…" />;
  if (withAccountLayout && session.data && canStudy(session.data))
    return <PlatformLayout />;
  return <GuestExamLayout />;
}
function GuestExamLayout() {
  const [online, setOnline] = useState(navigator.onLine);
  const [unexpectedError, setUnexpectedError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const examsActive =
    pathname.startsWith('/exam/') ||
    pathname.startsWith('/ort') ||
    pathname.startsWith('/exams/');
  useEffect(() => {
    const network = () => {
      setOnline(navigator.onLine);
    };
    const unexpected = () => {
      setUnexpectedError(true);
    };
    window.addEventListener('online', network);
    window.addEventListener('offline', network);
    window.addEventListener('mental:unexpected-error', unexpected);
    return () => {
      window.removeEventListener('online', network);
      window.removeEventListener('offline', network);
      window.removeEventListener('mental:unexpected-error', unexpected);
    };
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      )
        setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 961px)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
    };
  }, []);
  if (pathname.startsWith('/ort/exam/')) return <Outlet />;
  return (
    <div className="public-exam-workspace">
      <a className="skip-link" href="#main">
        К содержимому
      </a>
      <header className="app-header public-exam-header">
        <Link
          to="/ort"
          search={{}}
          className="brand"
          aria-label="mental — пробные экзамены"
        >
          <img className="brand-logo" src={brandLogo} alt="" />
          <img className="brand-mascot" src={brandMascot} alt="" />
        </Link>
        <nav aria-label="Основная навигация" className="header-links">
          <Link
            to="/ort"
            search={{}}
            className="header-nav"
            aria-current={examsActive ? 'page' : undefined}
          >
            <span>Пробные экзамены</span>
          </Link>
        </nav>
        <div className="header-actions">
          {
            <a
              className="public-platform-link"
              href={env.platformUrl ?? import.meta.env.BASE_URL}
            >
              Войти в платформу
            </a>
          }
          <a
            className="ui-button ui-button-outline header-cta"
            href="https://www.mental.kg/ru#pricing"
            target="_blank"
            rel="noopener noreferrer"
          >
            Оформить подписку
          </a>
          <div className="header-menu" ref={menuRef}>
            <button
              ref={menuButtonRef}
              type="button"
              className="header-menu-button"
              aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? 'header-menu-panel' : undefined}
              onClick={() => {
                setMenuOpen((open) => !open);
              }}
            >
              {menuOpen ? (
                <X size={22} aria-hidden="true" />
              ) : (
                <Menu size={22} aria-hidden="true" />
              )}
            </button>
            {menuOpen && (
              <nav
                id="header-menu-panel"
                className="header-menu-panel"
                aria-label="Дополнительная навигация"
                onBlur={(event) => {
                  if (!menuRef.current?.contains(event.relatedTarget))
                    setMenuOpen(false);
                }}
              >
                <Link
                  to="/ort"
                  search={{}}
                  className="header-menu-link"
                  aria-current={examsActive ? 'page' : undefined}
                  onClick={() => {
                    setMenuOpen(false);
                  }}
                >
                  Пробные экзамены
                </Link>
                {env.platformUrl && (
                  <a className="header-menu-link" href={env.platformUrl}>
                    Войти в платформу
                  </a>
                )}
                <a
                  href="https://www.mental.kg/ru#pricing"
                  className="header-menu-link"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setMenuOpen(false);
                  }}
                >
                  Оформить подписку
                </a>
              </nav>
            )}
          </div>
        </div>
      </header>
      {!online && (
        <Alert variant="warning" title="Вы офлайн" className="network-alert">
          Ответы будут отправлены после восстановления сети.
        </Alert>
      )}
      {unexpectedError && (
        <Alert
          variant="error"
          title="Произошла непредвиденная ошибка"
          className="network-alert"
        >
          Если действие не завершилось, обновите страницу.
        </Alert>
      )}
      <main id="main" className="main-content">
        <Outlet />
      </main>
      <footer className="app-footer">
        <div className="footer-inner">
          <div className="footer-identity">
            <img src={brandMascot} width={38} height={38} alt="" />
            <div>
              <span>Пробные экзамены без подписки.</span>
            </div>
          </div>
          <nav className="footer-links" aria-label="Навигация в подвале">
            <Link to="/ort" search={{}}>
              Пробные экзамены
            </Link>
            {env.platformUrl && (
              <a href={env.platformUrl}>Платформа для учеников</a>
            )}
            <a
              href="https://www.mental.kg/ru#pricing"
              target="_blank"
              rel="noopener noreferrer"
            >
              Подписка
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
