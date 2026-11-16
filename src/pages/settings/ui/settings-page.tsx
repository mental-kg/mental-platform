import { env } from '@/shared/config';
import { useQuery } from '@tanstack/react-query';
import { sessionOptions } from '@/entities/session';
import { ProfileSection } from './profile-section';
import { ComplaintsSection } from './complaints-section';
import { AccountDataSection, SecuritySection } from './security-section';
import { StudySettings, SubscriptionSettings } from './study-settings';
import './settings.css';

const sectionLinks = [
  ['profile', 'Профиль'],
  ['study', 'Занятия'],
  ['notifications', 'Уведомления'],
  ['subscription', 'Подписка'],
  ['security', 'Безопасность'],
  ['data', 'Данные'],
  ['reports', 'Мои сообщения об ошибках'],
] as const;

export function SettingsPage() {
  const session = useQuery(sessionOptions());
  if (!session.data) return null;
  return (
    <div className="settings-page">
      <h1>Настройки</h1>
      <div className="settings-layout">
        <nav aria-label="Разделы настроек" className="settings-nav">
          {sectionLinks.map(([id, title]) => (
            <a key={id} className="text-link" href={'#' + id}>
              {title}
            </a>
          ))}
        </nav>
        <div className="settings-content">
          <ProfileSection profile={session.data} />
          <StudySettings />
          <SubscriptionSettings />
          <SecuritySection />
          <AccountDataSection />
          <p>
            <a href={env.privacyUrl}>Политика конфиденциальности</a>
            {' · '}
            <a href={env.termsUrl}>Пользовательское соглашение</a>
          </p>
          <ComplaintsSection />
        </div>
      </div>
    </div>
  );
}
