import { z } from 'zod';
const schema = z.object({
  VITE_API_URL: z
    .string()
    .refine(
      (value) =>
        (value.startsWith('/') && !value.startsWith('//')) ||
        /^https?:\/\//.test(value),
      'Use an absolute HTTP URL or a root-relative URL',
    )
    .optional(),
  VITE_AUTH_API_URL: z
    .string()
    .refine(
      (value) =>
        (value.startsWith('/') && !value.startsWith('//')) ||
        /^https?:\/\//.test(value),
      'Use an absolute HTTP URL or a root-relative URL',
    )
    .optional(),
  VITE_PRIVACY_URL: z.url({ protocol: /^https?$/ }).optional(),
  VITE_TERMS_URL: z.url({ protocol: /^https?$/ }).optional(),
  VITE_CONSULTATION_URL: z.url({ protocol: /^https?$/ }).optional(),
  VITE_SUPPORT_URL: z
    .union([z.literal(''), z.url({ protocol: /^https?$/ })])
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
const defaultApiUrl = 'https://api.mental.kg/api/v1';
export const env = {
  apiUrl: (
    parsed.data.VITE_API_URL ??
    (import.meta.env.DEV ? '/backend-api' : defaultApiUrl)
  ).replace(/\/$/, ''),
  authApiUrl: (
    parsed.data.VITE_AUTH_API_URL ??
    (import.meta.env.DEV
      ? '/auth-api'
      : (parsed.data.VITE_API_URL ?? defaultApiUrl))
  ).replace(/\/$/, ''),
  platformUrl: parsed.data.VITE_PLATFORM_URL || undefined,
  supportUrl: parsed.data.VITE_SUPPORT_URL || undefined,
  privacyUrl: parsed.data.VITE_PRIVACY_URL ?? 'https://mental.kg/ru/privacy',
  termsUrl: parsed.data.VITE_TERMS_URL ?? 'https://mental.kg/ru/terms',
  consultationUrl:
    parsed.data.VITE_CONSULTATION_URL ?? 'https://mental.kg/ru/consultation',
};
