import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Clock3 } from 'lucide-react';
import {
  planTitle,
  subscriptionOptions,
  subscriptionTone,
} from '@/entities/subscription';
import { pluralRu } from '@/shared/lib/plural-ru';
import { Avatar } from '@/shared/ui';
export function AccountTopbarActions({
  profileName,
  streak,
}: {
  profileName: string;
  streak?: ReactNode;
}) {
  const { data } = useQuery(subscriptionOptions());
  const tone = data && subscriptionTone(data);
  const trialing = tone === 'trial' || tone === 'trial-ending';
  const urgent = tone === 'trial-ending' || tone === 'expired';
  const days = data?.daysLeft ?? 0;
  return (
    <div className="home-topbar-actions">
      {streak}
      <Link
        className="home-upgrade"
        to="/premium"
        data-urgent={urgent}
        data-trial={trialing}
      >
        {trialing ? (
          <>
            <Clock3 size={16} aria-hidden="true" />
            <span>
              Пробный период:{' '}
              <strong>
                {days} {pluralRu(days, ['день', 'дня', 'дней'])}
              </strong>
            </span>
          </>
        ) : tone === 'premium' ? (
          planTitle(data?.plan ?? null)
        ) : data ? (
          <>
            <span className="home-upgrade__full">Оформить подписку</span>
            <span className="home-upgrade__compact">Подписка</span>
          </>
        ) : (
          'Подписка'
        )}
      </Link>
      <span className="platform-topbar__profile">
        <Avatar name={profileName} size={36} />
      </span>
    </div>
  );
}
