import {
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError, request } from '@/shared/api';
import { env } from '@/shared/config';
import {
  lessonActionSchema,
  lessonSnapshotSchema,
  type LessonAction,
} from '../model/schema';

const key = ['course-lesson-preview'] as const;
const transport = { baseUrl: '/__lesson-preview', requestedWith: false };
export function lessonPreviewOptions() {
  return queryOptions({
    queryKey: key,
    enabled: env.coursePreview,
    queryFn: ({ signal }) =>
      request('', lessonSnapshotSchema, { ...transport, signal }),
    retry: false,
    staleTime: 0,
  });
}
export function useLessonAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (action: LessonAction) =>
      request('', lessonSnapshotSchema, {
        ...transport,
        method: 'POST',
        body: lessonActionSchema.parse(action),
        signal: new AbortController().signal,
      }),
    onSuccess: (snapshot) =>
      client.setQueryData(key, (previous: typeof snapshot | undefined) =>
        previous && previous.revision > snapshot.revision ? previous : snapshot,
      ),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void client.invalidateQueries({ queryKey: key });
    },
    retry: false,
  });
}
