import { useId } from 'react';
import { Link } from '@tanstack/react-router';
import { pluralRu } from '@/shared/lib/plural-ru';
import { MikiPeek } from '@/shared/ui/miki';
import './subscribe-card.css';

type SubscribeCardProps = {
  daysLeft: number;
  trial: 'active' | 'ended' | 'none';
  priceLabel?: string;
  onSubscribe: () => void;
};

function trialLabel(trial: SubscribeCardProps['trial'], daysLeft: number) {
  if (trial === 'none') return 'Подписка';
  if (trial === 'ended') return 'Пробный период закончился';
  if (daysLeft === 0) return 'Пробный период закончится сегодня';

  const dayWord = pluralRu(daysLeft, ['день', 'дня', 'дней']);
  const remaining = `${String(daysLeft)} ${dayWord}`;
  if (daysLeft === 1) return `Остался ${remaining} до конца пробного периода`;
  if (daysLeft === 2) return `Осталось ${remaining} до конца пробного периода`;
  return `Пробный период · осталось ${remaining}`;
}

export function SubscribeCard({
  daysLeft,
  trial,
  priceLabel,
  onSubscribe,
}: SubscribeCardProps) {
  const titleId = useId();
  const urgent = trial === 'active' && daysLeft <= 2;

  return (
    <section className="subscribe-card" aria-labelledby={titleId}>
      <div className="subscribe-card__beam" aria-hidden="true" />
      <span
        className="subscribe-card__spark"
        data-position="left"
        aria-hidden="true"
      />
      <span
        className="subscribe-card__spark"
        data-position="right"
        aria-hidden="true"
      />
      <span
        className="subscribe-card__spark"
        data-position="bottom"
        aria-hidden="true"
      />
      <MikiPeek className="subscribe-card__miki" />
      <span className="subscribe-card__badge" data-urgent={urgent}>
        {trialLabel(trial, daysLeft)}
      </span>
      <h2 id={titleId}>Не теряй темп перед ОРТ</h2>
      <p className="subscribe-card__text">
        Занимайся по плану с Мики, практикуйся и разбирай ошибки.
      </p>
      <Link
        className="ui-button subscribe-card__cta"
        to="/premium"
        onClick={onSubscribe}
      >
        Оформить подписку
      </Link>
      {priceLabel && <p className="subscribe-card__price">{priceLabel}</p>}
    </section>
  );
}
