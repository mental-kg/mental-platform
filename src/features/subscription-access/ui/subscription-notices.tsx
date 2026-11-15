import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { X } from 'lucide-react';
import {
  formatEndsOn,
  subscriptionOptions,
  type Subscription,
} from '@/entities/subscription';
import {
  premiumUnlockIllustration,
  trialHourglassIllustration,
} from '@/shared/illustrations';
import { pluralRu } from '@/shared/lib/plural-ru';
import { track } from '@/shared/lib/analytics';
import { Button, Progress, Skeleton } from '@/shared/ui';
import './subscription.css';

const dayWords = ['день', 'дня', 'дней'] as const;

export function SubscriptionWall({
  subscription,
}: {
  subscription?: Subscription | undefined;
}) {
  const reported = useRef(false);
  useEffect(() => {
    if (reported.current) return;
    reported.current = true;
    track('paywall_view', { reason: 'locked', placement: 'subscription_wall' });
  }, []);
  const title =
    subscription?.status === 'canceled'
      ? 'Подписка больше не действует'
      : subscription?.status === 'none'
        ? 'Оформите подписку для занятий'
        : 'Пробный период закончился';
  return (
    <section
      className="subscription-wall"
      aria-labelledby="subscription-wall-title"
    >
      <img src={premiumUnlockIllustration} alt="" width={192} height={144} />
      <h1 id="subscription-wall-title">{title}</h1>
      <p>
        Оформите подписку, чтобы продолжить занятия по плану и практику.
        Пробники ОРТ доступны бесплатно.
      </p>
      <div className="subscription-actions">
        <Button asChild>
          <Link to="/premium">Посмотреть тарифы</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/probniki">Пройти пробник</Link>
        </Button>
      </div>
    </section>
  );
}

function BannerNotice({
  days,
  storageKey,
}: {
  days: number;
  storageKey: string;
}) {
  const [closed, setClosed] = useState(() => {
    try {
      return sessionStorage.getItem('mental.trial-notice') === storageKey;
    } catch {
      return false;
    }
  });
  if (closed) return null;
  function dismiss() {
    setClosed(true);
    try {
      sessionStorage.setItem('mental.trial-notice', storageKey);
    } catch {
      // The dismissal remains in memory when storage is unavailable.
    }
  }
  return (
    <aside className="subscription-banner" aria-label="Пробный период">
      <p>
        {days === 0
          ? 'Пробный период закончится сегодня'
          : 'Пробный период закончится через ' +
            String(days) +
            ' ' +
            pluralRu(days, ['день', 'дня', 'дней'])}
        . Сохраните доступ к плану и практике.
      </p>
      <Button variant="outline" asChild>
        <Link
          to="/premium"
          onClick={() => {
            track('trial_banner_click', { placement: 'banner' });
          }}
        >
          Оформить
        </Link>
      </Button>
      <button
        className="subscription-banner__close"
        type="button"
        onClick={dismiss}
        aria-label="Закрыть напоминание"
      >
        <X size={19} aria-hidden="true" />
      </button>
    </aside>
  );
}

const serverDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Bishkek',
  dateStyle: 'short',
});

export function TrialBanner() {
  const { data } = useQuery(subscriptionOptions());
  if (!data?.isTrial || !data.isActive || data.daysLeft > 2) return null;
  const key =
    String(data.periodStart) + ':' + serverDay.format(new Date(data.serverNow));
  return <BannerNotice key={key} storageKey={key} days={data.daysLeft} />;
}

export function SubscriptionCard() {
  const query = useQuery(subscriptionOptions());
  const subscription = query.data;
  if (query.isPending)
    return (
      <section className="home-rail-card" aria-label="Проверяем подписку">
        <Skeleton style={{ height: 70 }} />
      </section>
    );
  if (!subscription)
    return (
      <section className="home-rail-card">
        <h2>Подписка</h2>
        <p role="alert">Не удалось загрузить подписку.</p>
        <Button variant="outline" onClick={() => void query.refetch()}>
          Повторить
        </Button>
      </section>
    );
  const end = formatEndsOn(subscription.periodEndsOn);
  return (
    <section
      className="home-rail-card subscription-card"
      aria-labelledby="subscription-card-title"
    >
      {subscription.isTrial && subscription.isActive ? (
        <>
          <div className="home-rail-heading">
            <h2 id="subscription-card-title">Пробный период</h2>
            <img
              src={trialHourglassIllustration}
              alt=""
              width={72}
              height={54}
            />
          </div>
          <p>
            {subscription.daysLeft === 0
              ? 'Сегодня последний день'
              : 'Осталось ' +
                String(subscription.daysLeft) +
                ' ' +
                pluralRu(subscription.daysLeft, dayWords)}
            {end && ' · ' + end}
          </p>
          <Progress
            label="Остаток пробного периода"
            max={7}
            value={subscription.daysLeft}
          />
          <Button asChild>
            <Link
              to="/premium"
              onClick={() => {
                track('trial_banner_click', { placement: 'home_card' });
              }}
            >
              Оформить подписку
            </Link>
          </Button>
        </>
      ) : subscription.isActive ? (
        <>
          <h2 id="subscription-card-title">Premium {end}</h2>
          <Link to="/premium" className="home-rail-link">
            Управлять подпиской
          </Link>
        </>
      ) : (
        <>
          <h2 id="subscription-card-title">Подписка не активна</h2>
          <Button asChild>
            <Link to="/premium">Посмотреть тарифы</Link>
          </Button>
        </>
      )}
    </section>
  );
}
