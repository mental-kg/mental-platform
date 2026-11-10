import { Link, useRouterState } from '@tanstack/react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  Trophy,
  ChartNoAxesCombined,
  ClipboardList,
  GraduationCap,
  House,
  Menu,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { brandLogo } from '@/shared/branding';
import './platform-sidebar.css';

const links = [
  { label: 'Главная', to: '/', Icon: House, group: '' },
  {
    label: 'Тесты и темы',
    to: '/assignments',
    Icon: BookOpen,
    group: 'Обучение',
  },
  { label: 'Домашка', to: '/homework', Icon: ClipboardList, group: '' },
  { label: 'Практика', to: '/practice', Icon: Target, group: '' },
  {
    label: 'Пробные экзамены',
    to: '/probniki',
    Icon: GraduationCap,
    group: '',
  },
  {
    label: 'Мой прогресс',
    to: '/progress',
    Icon: ChartNoAxesCombined,
    group: 'Личный кабинет',
  },
  { label: 'Настройки', to: '/settings', Icon: Settings, group: '' },
] as const;

const homeLinks = [
  { label: 'Главная', to: '/', Icon: House, group: '' },
  { label: 'Сохраненные', to: null, Icon: Bookmark, group: '' },
  { label: 'Рейтинг', to: null, Icon: Trophy, group: '' },
  {
    label: 'Курсы',
    to: '/assignments',
    Icon: GraduationCap,
    group: 'Обучение',
  },
  { label: 'Домашка', to: '/homework', Icon: ClipboardList, group: '' },
  { label: 'Практика', to: '/practice', Icon: Target, group: '' },
  { label: 'Пробные тесты', to: '/probniki', Icon: BookOpen, group: '' },
  {
    label: 'Мой прогресс',
    to: '/progress',
    Icon: ChartNoAxesCombined,
    group: 'Личный кабинет',
  },
  { label: 'Настройки', to: '/settings', Icon: Settings, group: '' },
] as const;

function SidebarContent({
  onNavigate,
  home = false,
}: {
  onNavigate?: () => void;
  home?: boolean;
}) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  return (
    <>
      <Link
        to="/"
        className="platform-sidebar__brand"
        aria-label="mental — главная"
        onClick={onNavigate}
      >
        <img src={brandLogo} alt="" className="platform-sidebar__logo" />
        {home && <span className="home-brand-name">mental.kg</span>}
      </Link>
      <nav aria-label="Разделы платформы">
        {(home ? homeLinks : links).map(({ label, to, Icon, group }) => (
          <div key={label}>
            {group && <span className="platform-sidebar__group">{group}</span>}
            {to === null ? (
              <button
                className="platform-sidebar__link"
                type="button"
                disabled
                title="Раздел пока недоступен"
              >
                <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ) : (
              <Link
                to={to}
                className="platform-sidebar__link"
                aria-current={
                  pathname === to || (to === '/' && pathname === '/dashboard')
                    ? 'page'
                    : undefined
                }
                onClick={onNavigate}
              >
                <Icon
                  size={home ? 20 : 18}
                  strokeWidth={home ? 1.8 : 1.7}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </Link>
            )}
          </div>
        ))}
      </nav>
      {!home && (
        <div className="platform-sidebar__footer">
          <span className="platform-sidebar__status" />
          Учебная демоверсия
        </div>
      )}
    </>
  );
}

export function PlatformSidebar({ home = false }: { home?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1101px)');
    const close = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener('change', close);
    return () => {
      desktop.removeEventListener('change', close);
    };
  }, []);
  return (
    <>
      <a className="skip-link" href="#platform-main">
        К содержимому
      </a>
      <aside className="platform-sidebar" data-home={home}>
        <SidebarContent home={home} />
      </aside>
      <header className="platform-mobile-header">
        <Link to="/" aria-label="mental — главная">
          <img src={brandLogo} alt="" width={36} height={36} />
          {home && <span className="home-brand-name">mental.kg</span>}
        </Link>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger
            className="platform-mobile-header__menu"
            aria-label="Открыть меню"
          >
            <Menu size={22} aria-hidden="true" />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="platform-sidebar__scrim" />
            <Dialog.Content
              className="platform-sidebar-drawer"
              data-home={home}
              aria-describedby={undefined}
            >
              <Dialog.Title className="platform-learning__sr-only">
                Меню платформы
              </Dialog.Title>
              <Dialog.Close
                className="platform-sidebar__close"
                aria-label="Закрыть меню"
              >
                <X size={21} aria-hidden="true" />
              </Dialog.Close>
              <SidebarContent
                home={home}
                onNavigate={() => {
                  setOpen(false);
                }}
              />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </header>
    </>
  );
}
