import type { Order } from '@/entities/subscription';
import { ApiError } from '@/shared/api';

const POLL_MS = 3000;
/** Сколько ждём уведомление об оплате после окончания срока заказа. */
const LATE_PAYMENT_MS = 150_000;

/** Остаток опроса по часам сервера: локальные часы ученика не участвуют. */
export function pollingTimeLeft(order: Order) {
  return (
    Date.parse(order.expiresAt) + LATE_PAYMENT_MS - Date.parse(order.serverNow)
  );
}

export function pollInterval(order: Order | undefined, error: unknown) {
  if (
    order &&
    (order.status === 'paid' ||
      order.status === 'canceled' ||
      pollingTimeLeft(order) <= 0)
  )
    return false;
  if (error instanceof ApiError) {
    if ([401, 404, 422].includes(error.status)) return false;
    if (error.status === 429)
      return Math.max(POLL_MS, (error.retryAfter ?? 10) * 1000);
  }
  return POLL_MS;
}
