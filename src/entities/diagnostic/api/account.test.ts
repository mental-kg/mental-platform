import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { accountHistoryOptions } from './account';
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});
it('loads account history with the cookie without falling back to a guest ID', async () => {
  localStorage.setItem(
    'mental-guest-id',
    '4c030a38-bb76-4e2d-827a-a6d4b79789de',
  );
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(
    Response.json({
      items: [],
      next_cursor: null,
      server_now: '2026-11-10T12:00:00Z',
    }),
  );
  vi.stubGlobal('fetch', fetch);
  const client = new QueryClient();
  await client.infiniteQuery(accountHistoryOptions());
  expect(fetch.mock.calls[0]?.[0]).toMatch(/mock-exam\/attempts\?limit=10$/);
  expect(fetch.mock.calls[0]?.[1]?.headers).not.toHaveProperty('X-Guest-Id');
  expect(fetch.mock.calls[0]?.[1]?.credentials).toBe('include');
  client.clear();
});
it('rejects an incomplete history instead of showing empty success', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ items: [] })),
  );
  const client = new QueryClient();
  await expect(
    client.infiniteQuery(accountHistoryOptions()),
  ).rejects.toMatchObject({ kind: 'invalid' });
  client.clear();
});
