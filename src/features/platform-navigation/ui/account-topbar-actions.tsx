import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Gift } from 'lucide-react';
import { subscriptionOptions, subscriptionTone } from '@/entities/subscription';
import { Avatar } from '@/shared/ui';
export function AccountTopbarActions({ profileName }: { profileName: string }) {
  const { data } = useQuery(subscriptionOptions());
  const tone = data && subscriptionTone(data);
  const trialing = tone === 'trial' || tone === 'trial-ending';
  return (
    <div className="home-topbar-actions">
      <Link
        className="home-upgrade"
        to="/premium"
        data-urgent={tone === 'trial-ending' || tone === 'expired'}
      >
        {trialing && data ? (
          'Пробный: ' + String(data.daysLeft) + ' дн.'
        ) : tone === 'premium' ? (
          'Premium'
        ) : data ? (
          <>
            <span className="home-upgrade__full">Оформить подписку</span>
            <span className="home-upgrade__compact">Подписка</span>
          </>
        ) : (
          'Подписка'
        )}
      </Link>
      <Link className="home-topbar-trial" to="/probniki">
        <Gift size={20} aria-hidden="true" />
        <span>Пробный тест</span>
      </Link>
      <span className="platform-topbar__profile">
        <Avatar name={profileName} size={36} />
      </span>
    </div>
  );
}
