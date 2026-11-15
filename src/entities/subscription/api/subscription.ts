import { queryOptions } from '@tanstack/react-query';
import { request, retryQuery } from '@/shared/api';
import { env } from '@/shared/config';
import {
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
