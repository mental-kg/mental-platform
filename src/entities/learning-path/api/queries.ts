import { queryOptions } from '@tanstack/react-query';
import { request, retryQuery } from '@/shared/api';
import { env } from '@/shared/config';
import {
  dailyPlanSchema,
  forecastSchema,
  learnMeSchema,
  librarySchema,
  mistakesSchema,
  pathSchema,
  subjectsSchema,
  unitDetailsSchema,
  type LearnSubject,
} from '../model/catalog';
import {
  diagnosticSchema,
  sessionSchema,
  theorySchema,
} from '../model/session';

const transport = { baseUrl: env.authApiUrl };
const defaults = { staleTime: 30_000, retry: retryQuery };

export const learnMeOptions = () =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'me'] as const,
    queryFn: ({ signal }) =>
      request('/learn/me', learnMeSchema, { ...transport, signal }),
  });

export const learnSubjectsOptions = () =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'subjects'] as const,
    queryFn: ({ signal }) =>
      request('/learn/subjects', subjectsSchema, { ...transport, signal }),
  });

export const learnPathOptions = (subject: LearnSubject) =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'path', subject] as const,
    queryFn: ({ signal }) =>
      request(`/learn/subjects/${subject}/path`, pathSchema, {
        ...transport,
        signal,
      }),
  });

export const learnUnitOptions = (slug: string) =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'unit', slug] as const,
    queryFn: ({ signal }) =>
      request(`/learn/units/${encodeURIComponent(slug)}`, unitDetailsSchema, {
        ...transport,
        signal,
      }),
  });

export const learnTodayOptions = () =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'plan', 'today'] as const,
    queryFn: ({ signal }) =>
      request('/learn/plan/today', dailyPlanSchema, { ...transport, signal }),
  });

export const learnForecastOptions = () =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'forecast'] as const,
    queryFn: ({ signal }) =>
      request('/learn/forecast', forecastSchema, { ...transport, signal }),
  });

export const learnMistakesOptions = () =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'mistakes'] as const,
    queryFn: ({ signal }) =>
      request('/learn/mistakes', mistakesSchema, { ...transport, signal }),
  });

export const learnLibraryOptions = (subject: LearnSubject) =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'library', subject] as const,
    queryFn: ({ signal }) =>
      request(`/learn/library/${subject}`, librarySchema, {
        ...transport,
        signal,
      }),
  });

export const learnTheoryOptions = (slug: string) =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'theory', slug] as const,
    queryFn: ({ signal }) =>
      request(`/learn/units/${encodeURIComponent(slug)}/theory`, theorySchema, {
        ...transport,
        signal,
      }),
  });

export const learnDiagnosticOptions = () =>
  queryOptions({
    ...defaults,
    queryKey: ['learn', 'diagnostic'] as const,
    queryFn: ({ signal }) =>
      request('/learn/diagnostic/result', diagnosticSchema, {
        ...transport,
        signal,
      }),
  });

export const learnSessionOptions = (id: string) =>
  queryOptions({
    queryKey: ['learn', 'session', id] as const,
    queryFn: async ({ signal }) => ({
      ...(await request(
        `/learn/sessions/${encodeURIComponent(id)}`,
        sessionSchema,
        { ...transport, signal },
      )),
      observedAt: performance.now(),
    }),
    retry: retryQuery,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
