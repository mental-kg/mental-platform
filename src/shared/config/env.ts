import { z } from 'zod';
const schema = z.object({
  VITE_ENABLE_ACCOUNT_PREVIEW: z.enum(['true', 'false']).default('true'),
  VITE_ENABLE_STUDY_PLAN_PREVIEW: z.enum(['true', 'false']).default('true'),
  VITE_ENABLE_COURSE_PREVIEW: z.enum(['true', 'false']).default('true'),
  VITE_API_URL: z
    .string()
    .refine(
      (value) =>
        (value.startsWith('/') && !value.startsWith('//')) ||
        /^https?:\/\//.test(value),
      'Use an absolute HTTP URL or a root-relative URL',
    )
    .default('/api'),
  VITE_ENABLE_LEARNING_DEMO: z.enum(['true', 'false']).default('false'),
  VITE_ENABLE_MOCKS: z.enum(['true', 'false']).default('false'),
  VITE_ENABLE_AUTH_MOCKS: z.enum(['true', 'false']).default('false'),
  VITE_ENABLE_DIAGNOSTIC_MOCKS: z.enum(['true', 'false']).default('false'),
  VITE_AUTH_API_URL: z
    .string()
    .refine(
      (value) =>
        (value.startsWith('/') && !value.startsWith('//')) ||
        /^https?:\/\//.test(value),
      'Use an absolute HTTP URL or a root-relative URL',
    )
    .optional(),
  VITE_PLATFORM_URL: z
    .union([z.literal(''), z.url({ protocol: /^https?$/ })])
    .optional(),
});
const parsed = schema.safeParse(import.meta.env);
if (!parsed.success)
  throw new Error(
    'Некорректная конфигурация приложения. Проверьте переменные окружения.',
  );
// Демо-сборка (`vite build --mode demo`) живёт на /demo/ и работает только на моках.
// Её адреса API и флаги моков зафиксированы здесь, а не берутся из VITE_*,
// чтобы CI-переменные боевой сборки не утекли в демо.
// Литералы MODE и DEV подставляются при сборке, поэтому в боевом бандле ветки моков уходят целиком.
const demo = import.meta.env.MODE === 'demo';
const mockable = import.meta.env.DEV || demo;
export const routerBasepath = demo ? '/demo' : '/';
export const env = {
  accountPreview:
    import.meta.env.DEV && parsed.data.VITE_ENABLE_ACCOUNT_PREVIEW === 'true',
  studyPlanPreview:
    import.meta.env.DEV &&
    parsed.data.VITE_ENABLE_STUDY_PLAN_PREVIEW === 'true',
  coursePreview:
    import.meta.env.DEV && parsed.data.VITE_ENABLE_COURSE_PREVIEW === 'true',
  apiUrl: demo ? '/api' : parsed.data.VITE_API_URL.replace(/\/$/, ''),
  mocks: mockable && (demo || parsed.data.VITE_ENABLE_MOCKS === 'true'),
  authMocks:
    mockable && (demo || parsed.data.VITE_ENABLE_AUTH_MOCKS === 'true'),
  authApiUrl: demo
    ? '/auth-api'
    : (
        parsed.data.VITE_AUTH_API_URL ??
        (import.meta.env.DEV ? '/auth-api' : 'https://api.mental.kg/api/v1')
      ).replace(/\/$/, ''),
  learningDemo:
    mockable &&
    (demo ||
      (parsed.data.VITE_ENABLE_LEARNING_DEMO === 'true' &&
        parsed.data.VITE_ENABLE_AUTH_MOCKS === 'true' &&
        parsed.data.VITE_ENABLE_MOCKS === 'true')),
  platformUrl: demo ? undefined : parsed.data.VITE_PLATFORM_URL || undefined,
  diagnosticMocks:
    mockable && (demo || parsed.data.VITE_ENABLE_DIAGNOSTIC_MOCKS === 'true'),
  diagnosticApiUrl: demo
    ? '/backend-api'
    : import.meta.env.DEV
      ? '/backend-api'
      : 'https://api.mental.kg/api/v1',
};
