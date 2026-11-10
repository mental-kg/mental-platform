import { queryOptions } from '@tanstack/react-query';
import { request } from '@/shared/api';
import { examSchema } from '../model/schema';
export const examOptions = () =>
  queryOptions({
    queryKey: ['exam', 'ort'],
    queryFn: ({ signal }) => request('/exams/ort', examSchema, { signal }),
    staleTime: 300000,
  });
