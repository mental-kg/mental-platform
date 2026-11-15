import { ApiError } from '@/shared/api';
import type { Subscription } from './schema';

const bishkekDate = new Intl.DateTimeFormat('ru-KG', {
  timeZone: 'Asia/Bishkek',
  day: 'numeric',
  month: 'long',
});

export function subscriptionTone(subscription: Subscription) {
  if (subscription.isActive) {
    if (!subscription.isTrial) return 'premium';
    return subscription.daysLeft <= 2 ? 'trial-ending' : 'trial';
  }
  return subscription.status === 'none' ? 'none' : 'expired';
}

export function formatEndsOn(day: Subscription['periodEndsOn']) {
  return day ? 'до ' + bishkekDate.format(new Date(day + 'T12:00:00Z')) : '';
}

export function isSubscriptionRequired(error: unknown) {
  return (
    error instanceof ApiError &&
    error.status === 403 &&
    error.code === 'subscription_required'
  );
}
