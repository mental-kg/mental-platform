import { env } from '@/shared/config';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from '@tanstack/react-router';
import { sessionOptions } from '@/entities/session';
import { ProfileSection } from './profile-section';
import { ComplaintsSection } from './complaints-section';
import { AccountDataSection, SecuritySection } from './security-section';
import { StudySettings, SubscriptionSettings } from './study-settings';
import { AppearanceSettings } from './appearance-settings';
import './settings.css';

const sectionLinks = [
  ['profile', 'Профиль'],
  ['appearance', 'Оформление'],
  ['study', 'Занятия'],
  ['notifications', 'Уведомления'],
  ['subscription', 'Подписка'],
  ['security', 'Безопасность'],
  ['data', 'Данные'],
  ['reports', 'Мои сообщения об ошибках'],
] as const;

export function SettingsPage() {
  const session = useQuery(sessionOptions());
  const hash = useLocation({ select: (location) => location.hash });
  const currentSection =
    sectionLinks.find(([id]) => id === hash)?.[0] ?? 'profile';
  if (!session.data) return null;
  return (
    <div className="settings-page">
      <h1>Настройки</h1>
      <nav aria-label="Разделы настроек" className="settings-nav">
        {sectionLinks.map(([id, title]) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={currentSection === id ? 'location' : undefined}
          >
            {title}
          </a>
        ))}
      </nav>
      <div className="settings-content">
        <ProfileSection profile={session.data} />
        <AppearanceSettings />
        <StudySettings />
        <SubscriptionSettings />
        <SecuritySection />
        <AccountDataSection />
        <p className="settings-legal">
          <a href={env.privacyUrl}>Политика конфиденциальности</a>
          <a href={env.termsUrl}>Пользовательское соглашение</a>
        </p>
        <ComplaintsSection />
      </div>
    </div>
  );
}
