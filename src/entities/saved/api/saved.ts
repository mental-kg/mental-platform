import {
  queryOptions,
  skipToken,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { z } from 'zod';
import { request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  savedIdSchema,
  savedItemSchema,
  savedKindSchema,
  savedPageSchema,
  type SavedKind,
} from '../model/schema';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };
const toggleKey = ['saved-toggle'] as const;
const changeSchema = z.object({
  kind: savedKindSchema,
  id: savedIdSchema,
  saved: z.boolean(),
});
const confirmedKey = (kind: SavedKind, id: string) =>
  ['saved-confirmed', kind, id] as const;

export function loadSavedPage(
  kind: SavedKind | undefined,
  page: number,
  signal: AbortSignal,
) {
  const search = new URLSearchParams({ page: String(page) });
  if (kind) search.set('kind', kind);
  return request('/saved?' + search.toString(), savedPageSchema, {
    ...transport,
    signal,
  });
}
export function savedListOptions(kind?: SavedKind, page = 1) {
  return queryOptions({
    queryKey: ['saved', 'page', kind ?? 'all', page],
    queryFn: ({ signal }) => loadSavedPage(kind, page, signal),
    staleTime: 60_000,
    retry: false,
  });
}
export function usePendingSavedChanges() {
  return useMutationState({
    filters: { mutationKey: toggleKey, status: 'pending' },
    select: (mutation) => changeSchema.safeParse(mutation.state.variables).data,
  }).filter((change) => change !== undefined);
}
export function useIsSaved(
  kind: SavedKind,
  id: string,
  initiallySaved = false,
) {
  const firstPage = useQuery(savedListOptions());
  const confirmed = useQuery<boolean>({
    queryKey: confirmedKey(kind, id),
    queryFn: skipToken,
  });
  const pending = usePendingSavedChanges()
    .filter((entry) => entry.id === id && entry.kind === kind)
    .at(-1);
  return {
    saved:
      pending?.saved ??
      confirmed.data ??
      (initiallySaved ||
        Boolean(
          firstPage.data?.items.some(
            (item) => item.kind === kind && item.id === id,
          ),
        )),
    pending: Boolean(pending),
  };
}
export function useSaveToggle(
  kind: SavedKind,
  id: string,
  onSaved: (saved: boolean) => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationKey: toggleKey,
    scope: { id: kind + ':' + id },
    mutationFn: async (change: z.infer<typeof changeSchema>) => {
      const path =
        '/saved/' +
        change.kind +
        '/' +
        encodeURIComponent(savedIdSchema.parse(change.id));
      const signal = new AbortController().signal;
      if (change.saved)
        await request(path, savedItemSchema, {
          ...transport,
          method: 'PUT',
          signal,
        });
      else
        await request(path, z.undefined(), {
          ...transport,
          method: 'DELETE',
          signal,
        });
    },
    onSuccess: async (_result, change) => {
      client.setQueryData(confirmedKey(change.kind, change.id), change.saved);
      onSaved(change.saved);
      await client.invalidateQueries({ queryKey: ['saved'] });
    },
  });
}
