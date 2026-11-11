import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';
import {
  accountPreviewSchema,
  previewMutationSchema,
} from '@/entities/account-preview';
import { accountPreviewFixture } from './account-preview-fixture';
const storageKey = 'mental-account-preview:v1';
const stateSchema = z.object({
  revision: z.number().int().nonnegative(),
  profile: accountPreviewSchema.shape.profile,
  settings: accountPreviewSchema.shape.settings,
  removed: z.array(z.string()),
});
type State = z.infer<typeof stateSchema>;
const failure = (status: number, code: string) =>
  HttpResponse.json({ error: { code } }, { status });
function snapshot(state: State) {
  return accountPreviewSchema.parse({
    ...accountPreviewFixture,
    revision: state.revision,
    profile: state.profile,
    settings: state.settings,
    saved: accountPreviewFixture.saved.filter(
      (item) => !state.removed.includes(item.id),
    ),
    ranking: accountPreviewFixture.ranking
      .filter((item) => !state.settings.privateProfile || !item.current)
      .map((item) =>
        item.current
          ? {
              ...item,
              name: state.profile.name,
              city: state.profile.city,
              grade: state.profile.grade,
            }
          : item,
      ),
  });
}
async function transact(input?: z.infer<typeof previewMutationSchema>) {
  const run = () => {
    try {
      const raw = localStorage.getItem(storageKey);
      const state: State =
        raw === null
          ? {
              revision: 0,
              profile: accountPreviewFixture.profile,
              settings: accountPreviewFixture.settings,
              removed: [],
            }
          : stateSchema.parse(JSON.parse(raw));
      if (!input) {
        if (raw === null)
          localStorage.setItem(storageKey, JSON.stringify(state));
        return HttpResponse.json(snapshot(state));
      }
      if (input.revision !== state.revision)
        return failure(409, 'ACCOUNT_PREVIEW_VERSION_CONFLICT');
      if (input.kind === 'profile') state.profile = input.profile;
      else if (input.kind === 'settings') state.settings = input.settings;
      else {
        if (!accountPreviewFixture.saved.some((item) => item.id === input.id))
          return failure(404, 'ACCOUNT_PREVIEW_ITEM_NOT_FOUND');
        state.removed =
          input.kind === 'remove-saved'
            ? [...new Set([...state.removed, input.id])]
            : state.removed.filter((id) => id !== input.id);
      }
      state.revision++;
      localStorage.setItem(storageKey, JSON.stringify(state));
      return HttpResponse.json(snapshot(state));
    } catch {
      return failure(503, 'ACCOUNT_PREVIEW_STORAGE_UNAVAILABLE');
    }
  };
  return typeof navigator.locks !== 'undefined'
    ? navigator.locks.request(storageKey, run)
    : run();
}
export const accountPreviewHandlers = [
  http.get('/__account-preview', async () => {
    await delay(120);
    return transact();
  }),
  http.patch('/__account-preview', async ({ request }) => {
    const parsed = previewMutationSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) return failure(422, 'ACCOUNT_PREVIEW_INVALID_INPUT');
    await delay(180);
    return transact(parsed.data);
  }),
];
