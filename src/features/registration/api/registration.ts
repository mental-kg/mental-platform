import { z } from 'zod';
import { request } from '@/shared/api';
import { env } from '@/shared/config';

const transport = { baseUrl: env.authApiUrl, requestedWith: false };
const token = z.string().min(16).max(128);
const code = z.string().regex(/^\d{6}$/);
const consentSchema = z.object({
  version: z.string().min(1).max(40),
  text: z.string().min(1),
  stored_outside_kg: z.boolean(),
  effective_from: z.string(),
  text_sha256: z.string(),
});
const startSchema = z.object({
  registration_token: token,
  code_expires_in: z.number().int(),
  verification_required: z.boolean(),
});
const verifiedSchema = z.object({
  status: z.literal('verified'),
  needs_parent_consent: z.boolean(),
});
const completeSchema = z.object({
  account_status: z.enum([
    'active',
    'pending_parent_consent',
    'deletion_requested',
    'anonymized',
  ]),
  study_access: z.boolean(),
});
const parentStartSchema = z.object({
  consent_token: token,
  code_expires_in: z.number().int(),
});
const parentConfirmSchema = z.object({
  status: z.literal('active'),
  study_access: z.literal(true),
});
const subjectSchema = z.enum([
  'math',
  'physics',
  'chemistry',
  'biology',
  'geography',
  'history_kg',
  'russian_language',
  'kyrgyz_language',
  'english',
  'literature',
]);
export const registrationSubjects = subjectSchema.options;
export type RegistrationSubject = z.infer<typeof subjectSchema>;

const startInput = z.union([
  z.strictObject({
    phone: z.string().regex(/^\+996\d{9}$/),
    birth_date: z.iso.date(),
  }),
  z.strictObject({ email: z.email().max(320), birth_date: z.iso.date() }),
]);
const completeInput = z.strictObject({
  token,
  password: z
    .string()
    .min(8)
    .max(128)
    .refine((value) => value.trim() === value),
  name: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[\p{L}\p{M} '\-’]+$/u),
  grade: z.number().int().min(1).max(11),
  goal: z.string().trim().min(1).max(120),
  subjects: z
    .array(subjectSchema)
    .min(1)
    .max(10)
    .refine((values) => new Set(values).size === values.length),
  consent_version: z.string().min(1).max(40),
  consultation_id: z.uuid().optional(),
});
export type CompleteRegistrationInput = z.infer<typeof completeInput>;

export function getConsent(signal: AbortSignal) {
  return request('/legal/consent', consentSchema, { ...transport, signal });
}
export function startRegistration(
  input: z.input<typeof startInput>,
  signal: AbortSignal,
) {
  return request('/auth/register/start', startSchema, {
    ...transport,
    method: 'POST',
    body: startInput.parse(input),
    signal,
  });
}
export function verifyRegistration(
  registrationToken: string,
  verificationCode: string,
  signal: AbortSignal,
) {
  return request('/auth/register/verify', verifiedSchema, {
    ...transport,
    method: 'POST',
    body: {
      token: token.parse(registrationToken),
      code: code.parse(verificationCode),
    },
    signal,
  });
}
export function completeRegistration(
  input: CompleteRegistrationInput,
  signal: AbortSignal,
  guestId?: string,
) {
  return request('/auth/register/complete', completeSchema, {
    ...transport,
    method: 'POST',
    body: completeInput.parse(input),
    signal,
    headers: guestId ? { 'X-Guest-Id': z.uuid().parse(guestId) } : {},
  });
}
/**
 * Анкета, которую этот гость сохранил на mental.kg (гостевая cookie общая для API).
 * С её id сервер берёт профиль и цели из анкеты, и спрашивать их заново не нужно.
 * Анкета необязательна: её отсутствие или сбой чтения не мешают регистрации.
 */
export async function findConsultationProfile(
  signal: AbortSignal,
  guestId?: string,
) {
  try {
    const found = await request(
      '/consultation',
      z
        .object({
          id: z.uuid(),
          answers: z
            .object({
              name: z.string().optional(),
              grade: z.union([z.number(), z.string()]).optional(),
            })
            .optional(),
        })
        .nullable(),
      {
        ...transport,
        signal,
        timeoutMs: 5000,
        headers: guestId ? { 'X-Guest-Id': z.uuid().parse(guestId) } : {},
      },
    );
    return found ?? undefined;
  } catch (error) {
    if (signal.aborted) throw error;
    return undefined;
  }
}
export async function findConsultation(signal: AbortSignal, guestId?: string) {
  return (await findConsultationProfile(signal, guestId))?.id;
}
export function startParentConsent(phone: string, signal: AbortSignal) {
  return request('/auth/parent-consent/start', parentStartSchema, {
    ...transport,
    method: 'POST',
    body: {
      parent_phone: z
        .string()
        .regex(/^\+996\d{9}$/)
        .parse(phone),
    },
    signal,
  });
}
export function confirmParentConsent(
  parentToken: string,
  verificationCode: string,
  version: string,
  signal: AbortSignal,
) {
  return request('/auth/parent-consent/confirm', parentConfirmSchema, {
    ...transport,
    method: 'POST',
    body: {
      token: token.parse(parentToken),
      code: code.parse(verificationCode),
      consent_version: version,
    },
    signal,
  });
}
export function resendCode(flowToken: string, signal: AbortSignal) {
  return request('/auth/resend', z.object({ status: z.literal('sent') }), {
    ...transport,
    method: 'POST',
    body: { token: token.parse(flowToken) },
    signal,
  });
}
