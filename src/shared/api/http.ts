import { reportClientError } from '@/shared/lib/client-errors';
import { z } from 'zod';
import { env } from '@/shared/config';
import { errorPath } from './error-path';
export class ApiError extends Error {
  constructor(
    public readonly kind: 'http' | 'network' | 'timeout' | 'invalid',
    public readonly status = 0,
    public readonly code?: string,
    public readonly retryAfter?: number,
  ) {
    super(kind);
    this.name = 'ApiError';
  }
}
interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal | undefined;
  timeoutMs?: number;
  idempotencyKey?: string;
  baseUrl?: string;
  requestedWith?: boolean;
  keepalive?: boolean;
  headers?: Record<string, string>;
}
export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestOptions = {},
): Promise<T> {
  const controller = new AbortController();
  const abort = () => {
    controller.abort(options.signal?.reason);
  };
  if (options.signal?.aborted) abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  let timedOut = false;
  const didTimeout = () => timedOut;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? 12000);
  try {
    const response = await fetch(`${options.baseUrl ?? env.apiUrl}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      cache: 'no-store',
      keepalive: options.keepalive ?? false,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...options.headers,
        ...(options.body === undefined
          ? {}
          : {
              'Content-Type': 'application/json',
              ...(options.requestedWith === false
                ? {}
                : { 'X-Requested-With': 'MentalAcademy' }),
            }),
        ...(options.idempotencyKey
          ? { 'Idempotency-Key': options.idempotencyKey }
          : {}),
      },
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
    });
    if (!response.ok) {
      if (response.status >= 500 && errorPath(path) !== '/client-errors')
        reportClientError(
          `HTTP ${String(response.status)} ${options.method ?? 'GET'} ${errorPath(path)}`.slice(
            0,
            500,
          ),
        );
      const raw: unknown = await response.json().catch(() => undefined);
      const failure = z
        .object({ error: z.object({ code: z.string().max(100) }) })
        .safeParse(raw);
      const retry = Number(response.headers.get('Retry-After'));
      throw new ApiError(
        'http',
        response.status,
        failure.success ? failure.data.error.code : undefined,
        Number.isFinite(retry) && retry > 0 ? retry : undefined,
      );
    }
    const data: unknown =
      response.status === 204 ? undefined : await response.json();
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw new ApiError('invalid');
    return parsed.data;
  } catch (error) {
    if (options.signal?.aborted)
      throw options.signal.reason instanceof Error
        ? options.signal.reason
        : new DOMException('Aborted', 'AbortError');
    if (error instanceof ApiError) throw error;
    if (didTimeout()) throw new ApiError('timeout');
    if (error instanceof SyntaxError) throw new ApiError('invalid');
    throw new ApiError('network');
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError))
    return 'Не удалось выполнить действие. Попробуйте ещё раз.';
  if (error.status === 401)
    return 'Сессия истекла. Откройте приложение заново.';
  if (error.status === 403)
    return 'У этой сессии нет доступа к запрошенным данным.';
  if (error.status === 404) return 'Данные не найдены. Проверьте адрес.';
  if (error.status === 410)
    return 'Срок действия запроса истёк. Обновите данные.';
  if (error.status === 409)
    return 'Данные изменились. Обновите страницу для сверки данных.';
  if (error.kind === 'network')
    return 'Нет соединения с сервером. Проверьте подключение и повторите.';
  if (error.kind === 'timeout')
    return 'Сервер не ответил вовремя. Попробуйте ещё раз.';
  return 'Сервис временно недоступен. Попробуйте ещё раз.';
}
export function retryQuery(failures: number, error: unknown) {
  return (
    failures < 2 &&
    error instanceof ApiError &&
    (error.kind === 'network' ||
      error.kind === 'timeout' ||
      error.status >= 500)
  );
}
