import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError, request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  accountPreviewSchema,
  previewMutationSchema,
  type AccountPreview,
  type PreviewMutation,
} from '../model/schema';
const key = ['account-preview'] as const;
const transport = { baseUrl: '/__account-preview', requestedWith: false };
export function accountPreviewOptions() {
  return queryOptions({
    queryKey: key,
    enabled: env.accountPreview,
    queryFn: ({ signal }) =>
      request('', accountPreviewSchema, { ...transport, signal }),
    staleTime: 0,
    retry: false,
  });
}
export function useUpdateAccountPreview() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: PreviewMutation) =>
      request('', accountPreviewSchema, {
        ...transport,
        method: 'PATCH',
        body: previewMutationSchema.parse(input),
        signal: new AbortController().signal,
      }),
    onSuccess: (data) =>
      client.setQueryData<AccountPreview>(key, (previous) =>
        previous && previous.revision > data.revision ? previous : data,
      ),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void client.invalidateQueries({ queryKey: key });
    },
    retry: false,
  });
}
