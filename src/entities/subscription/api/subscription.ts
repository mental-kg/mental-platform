import { queryOptions } from '@tanstack/react-query';
import { request, retryQuery } from '@/shared/api';
import { env } from '@/shared/config';
import {
  orderSchema,
  quoteSchema,
  subscriptionSchema,
  tariffsSchema,
} from '../model/schema';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };

export const subscriptionOptions = () =>
  queryOptions({
    queryKey: ['subscription'],
    queryFn: ({ signal }) =>
      request('/subscription', subscriptionSchema, { ...transport, signal }),
    staleTime: 60_000,
    retry: retryQuery,
  });

export const tariffsOptions = () =>
  queryOptions({
    queryKey: ['tariffs'],
    queryFn: ({ signal }) =>
      request('/tariffs', tariffsSchema, { ...transport, signal }),
    staleTime: 60_000,
  });

export function quotePromo(
  basePrice: number,
  code: string,
  signal: AbortSignal,
) {
  return request('/promo/quote', quoteSchema, {
    ...transport,
    method: 'POST',
    body: { base_price: basePrice, promo_codes: [code] },
    signal,
  });
}

export function createCheckout(
  tariff: string,
  promoCodes: string[],
  signal: AbortSignal,
) {
  return request('/subscription/checkout', orderSchema, {
    ...transport,
    method: 'POST',
    body: { tariff, promo_codes: promoCodes },
    signal,
    // Сервер ждёт платёжный сервис до 15 секунд.
    timeoutMs: 30_000,
  });
}

export const orderOptions = (orderId: string) =>
  queryOptions({
    queryKey: ['subscription-order', orderId],
    queryFn: ({ signal }) =>
      request(
        '/subscription/orders/' + encodeURIComponent(orderId),
        orderSchema,
        { ...transport, signal },
      ),
    staleTime: 0,
    // Повторы делает опрос статуса.
    retry: false,
  });
