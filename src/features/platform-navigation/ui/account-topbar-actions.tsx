import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Gift } from 'lucide-react';
import { entitlementsOptions } from '@/entities/diagnostic';
import { Avatar } from '@/shared/ui';
export function AccountTopbarActions({ profileName }: { profileName: string }) {
  const access = useQuery(entitlementsOptions());
  return (
    <div className="home-topbar-actions">
      <a
        className="home-upgrade"
        href="https://www.mental.kg/ru#pricing"
        target="_blank"
        rel="noopener noreferrer"
      >
        {access.data?.access_level === 'premium' ? 'Premium' : 'Подписка'}
      </a>
      <Link className="home-topbar-trial" to="/probniki">
        <Gift size={20} aria-hidden="true" />
        <span>Пробный тест</span>
      </Link>
      <Link
        to="/settings"
        className="platform-topbar__profile"
        aria-label={`Профиль: ${profileName}`}
      >
        <Avatar name={profileName} size={36} />
      </Link>
    </div>
  );
}
