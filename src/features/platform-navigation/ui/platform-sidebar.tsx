import { Link, useRouterState } from '@tanstack/react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  ChartNoAxesCombined,
  ClipboardList,
  LibraryBig,
  ListRestart,
  House,
  Menu,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { brandLogo } from '@/shared/branding';
import { useQuery } from '@tanstack/react-query';
import { subscriptionOptions } from '@/entities/subscription';
import { learnMistakesOptions, mistakeCount } from '@/entities/learning-path';
import { lockBadgeIllustration } from '@/shared/illustrations';
import './platform-sidebar.css';

const homeLinks = [
  { label: 'Главная', to: '/', Icon: House, group: '' },
  { label: 'Сохранённые', to: '/saved', Icon: Bookmark, group: '' },
  {
    label: 'Мой путь',
    to: '/path',
    Icon: ClipboardList,
    group: 'Обучение',
  },
  { label: 'Библиотека', to: '/library', Icon: LibraryBig, group: '' },
  { label: 'Практика', to: '/practice', Icon: Target, group: '' },
  { label: 'Пробные тесты', to: '/probniki', Icon: BookOpen, group: '' },
  { label: 'Мои ошибки', to: '/mistakes', Icon: ListRestart, group: '' },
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
  home = true,
}: {
  onNavigate?: () => void;
  home?: boolean;
}) {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const { data: subscription } = useQuery(subscriptionOptions());
  const locked = subscription?.enforced && !subscription.isActive;
  const mistakes = useQuery({ ...learnMistakesOptions(), enabled: !locked });
  const count = mistakeCount(mistakes.data);
  return (
    <>
      <Link
        to="/"
        className="platform-sidebar__brand"
        aria-label="mental.kg — главная"
        onClick={onNavigate}
      >
        <img src={brandLogo} alt="" className="platform-sidebar__logo" />
        {home && <span className="home-brand-name">mental.kg</span>}
      </Link>
      <nav aria-label="Разделы платформы">
        {homeLinks.map(({ label, to, Icon, group }) => (
          <div key={label}>
            {group && <span className="platform-sidebar__group">{group}</span>}
            <Link
              to={to}
              className="platform-sidebar__link"
              aria-current={
                pathname === to || (to !== '/' && pathname.startsWith(to + '/'))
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
              {to === '/mistakes' && count > 0 && (
                <span className="platform-sidebar__count">{count}</span>
              )}
              {locked &&
                ['/path', '/library', '/practice', '/mistakes'].includes(
                  to,
                ) && (
                  <img
                    src={lockBadgeIllustration}
                    width={16}
                    height={16}
                    alt="Нужна подписка"
                  />
                )}
            </Link>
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

export function PlatformSidebar({ home = true }: { home?: boolean }) {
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
      <div className="platform-mobile-header">
        <Link to="/" aria-label="mental.kg — главная">
          <img src={brandLogo} alt="" width={36} height={36} />
          {home && <span className="home-brand-name">mental.kg</span>}
        </Link>
        <div className="platform-mobile-header__end">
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
        </div>
      </div>
    </>
  );
}
