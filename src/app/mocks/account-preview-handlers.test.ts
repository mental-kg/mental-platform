import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';
import { setupServer } from 'msw/node';
import { accountPreviewSchema } from '@/entities/account-preview';
import { accountPreviewHandlers } from './account-preview-handlers';
const server = setupServer(...accountPreviewHandlers);
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());
afterAll(() => {
  server.close();
});
async function get() {
  const response = await fetch(`${location.origin}/__account-preview`);
  expect(response.status).toBe(200);
  return accountPreviewSchema.parse(await response.json());
}
function patch(body: unknown) {
  return fetch(`${location.origin}/__account-preview`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}
it('persists mock profile and preferences, keeps ranking identity in sync, and preserves real session storage', async () => {
  localStorage.setItem('untouched-real-account', 'keep');
  const initial = await get();
  const profile = {
    ...initial.profile,
    name: 'Новая Алия',
    grade: 10,
    city: 'Ош',
  };
  expect(
    (await patch({ kind: 'profile', revision: initial.revision, profile }))
      .status,
  ).toBe(200);
  const updated = await get();
  expect(updated.profile).toEqual(profile);
  expect(updated.ranking.find((item) => item.current)?.name).toBe(profile.name);
  const settings = { ...updated.settings, sound: false, reminders: false };
  expect(
    (await patch({ kind: 'settings', revision: updated.revision, settings }))
      .status,
  ).toBe(200);
  expect((await get()).settings).toEqual(settings);
  expect(localStorage.getItem('untouched-real-account')).toBe('keep');
});
it('removes and restores saved items only after a durable mock commit', async () => {
  const initial = await get();
  const id = initial.saved[0]?.id;
  expect(id).toBeTruthy();
  expect(
    (await patch({ kind: 'remove-saved', revision: initial.revision, id }))
      .status,
  ).toBe(200);
  const removed = await get();
  expect(removed.saved.some((item) => item.id === id)).toBe(false);
  expect(
    (await patch({ kind: 'restore-saved', revision: removed.revision, id }))
      .status,
  ).toBe(200);
  expect((await get()).saved).toEqual(initial.saved);
});
it('rejects double writes, invalid profiles and unknown items without overwriting newer state', async () => {
  const initial = await get();
  const responses = await Promise.all([
    patch({
      kind: 'settings',
      revision: initial.revision,
      settings: { ...initial.settings, sound: false },
    }),
    patch({
      kind: 'settings',
      revision: initial.revision,
      settings: { ...initial.settings, reminders: false },
    }),
  ]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  const updated = await get();
  expect(updated.revision).toBe(initial.revision + 1);
  expect(
    (
      await patch({
        kind: 'profile',
        revision: updated.revision,
        profile: { ...updated.profile, name: '', grade: 12 },
      })
    ).status,
  ).toBe(422);
  expect(
    (
      await patch({
        kind: 'remove-saved',
        revision: updated.revision,
        id: 'missing',
      })
    ).status,
  ).toBe(404);
  expect(await get()).toEqual(updated);
});
it('never acknowledges failed storage or overwrites corrupt state', async () => {
  const initial = await get();
  const write = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
  expect(
    (
      await patch({
        kind: 'settings',
        revision: initial.revision,
        settings: { ...initial.settings, sound: false },
      })
    ).status,
  ).toBe(503);
  write.mockRestore();
  expect(await get()).toEqual(initial);
  localStorage.setItem('mental-account-preview:v1', 'broken');
  expect((await fetch(`${location.origin}/__account-preview`)).status).toBe(
    503,
  );
  expect(localStorage.getItem('mental-account-preview:v1')).toBe('broken');
});
