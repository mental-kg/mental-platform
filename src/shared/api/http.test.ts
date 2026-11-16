import { reportClientError } from '@/shared/lib/client-errors';
vi.mock('@/shared/lib/client-errors', () => ({ reportClientError: vi.fn() }));
import { describe, it, expect, vi, afterEach } from 'vitest';
import { z } from 'zod';
import { request, ApiError, errorMessage, retryQuery } from './http';
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
describe('HTTP boundary', () => {
  it('validates external responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ count: 'wrong' })),
    );
    await expect(
      request('/test', z.object({ count: z.number() })),
    ).rejects.toMatchObject({ kind: 'invalid' });
  });
  it.each([401, 403, 404, 409, 410, 500])(
    'maps HTTP %s without exposing server details',
    async (status) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response('secret stack', { status })),
      );
      await expect(request('/test', z.unknown())).rejects.toMatchObject({
        status,
      });
      expect(errorMessage(new ApiError('http', status))).not.toContain(
        'secret',
      );
    },
  );
  it('maps network failures', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Network failure')),
    );
    await expect(request('/test', z.unknown())).rejects.toMatchObject({
      kind: 'network',
    });
  });
  it('supports timeout and caller cancellation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, options: RequestInit) =>
          new Promise((_resolve, reject) => {
            options.signal?.addEventListener('abort', () => {
              reject(new DOMException('Aborted', 'AbortError'));
            });
          }),
      ),
    );
    await expect(
      request('/test', z.unknown(), { timeoutMs: 5 }),
    ).rejects.toMatchObject({ kind: 'timeout' });
    const controller = new AbortController();
    const pending = request('/test', z.unknown(), {
      signal: controller.signal,
    });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('retries only transient query failures, with a bound', () => {
    expect(retryQuery(0, new ApiError('http', 403))).toBe(false);
    expect(retryQuery(0, new ApiError('network'))).toBe(true);
    expect(retryQuery(2, new ApiError('network'))).toBe(false);
  });
});

it('reports unexpected 5xx without query/body or recursion', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(new Response('private body', { status: 503 })),
  );
  await expect(
    request('/test?token=private', z.unknown()),
  ).rejects.toMatchObject({ status: 503 });
  expect(reportClientError).toHaveBeenCalledWith('HTTP 503 GET /test');
  await expect(request('/client-errors', z.unknown())).rejects.toMatchObject({
    status: 503,
  });
  expect(reportClientError).toHaveBeenCalledTimes(1);
});

it('groups requests with different ids and keeps methods distinct', async () => {
  const { createErrorReporter } = await vi.importActual<
    typeof import('@/shared/lib/client-errors')
  >('@/shared/lib/client-errors');
  const send = vi.fn().mockResolvedValue(undefined);
  const reporter = createErrorReporter(send);
  vi.mocked(reportClientError).mockImplementation((message) => {
    reporter.report({
      message: String(message),
      stack: '',
      url: 'https://app.mental.kg/practice',
      release: '0000000',
      user_agent: 'test',
      ts: '2026-11-16T00:00:00Z',
    });
  });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response('private', { status: 500 })),
      ),
  );
  for (const id of ['first-slug', 'second-slug']) {
    await expect(
      request(`/practice/attempts/${id}/answers?secret=x`, z.unknown(), {
        method: 'POST',
      }),
    ).rejects.toMatchObject({ status: 500 });
  }
  await expect(
    request('/practice/attempts/third-slug/answers', z.unknown(), {
      method: 'PUT',
    }),
  ).rejects.toMatchObject({ status: 500 });
  reporter.flush();
  expect(send).toHaveBeenCalledWith(
    [
      expect.objectContaining({
        message: 'HTTP 500 POST /practice/attempts/:id/answers',
      }),
      expect.objectContaining({
        message: 'HTTP 500 PUT /practice/attempts/:id/answers',
      }),
    ],
    false,
  );
});

it('bounds HTTP messages and avoids recursion with query strings', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response('', { status: 500 })),
      ),
  );
  await expect(
    request('/check'.repeat(100), z.unknown()),
  ).rejects.toMatchObject({ status: 500 });
  expect(String(vi.mocked(reportClientError).mock.calls[0]?.[0]).length).toBe(
    500,
  );
  await expect(
    request('/client-errors?source=app', z.unknown()),
  ).rejects.toMatchObject({ status: 500 });
  expect(reportClientError).toHaveBeenCalledTimes(1);
});
