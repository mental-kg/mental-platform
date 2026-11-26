import { z } from 'zod';
import { request, ApiError, errorMessage } from '@/shared/api';
import { streakChangeSchema } from '@/shared/lib/streak-change';
import { env } from '@/shared/config';
import { track } from '@/shared/lib/analytics';
import {
  answerSchema,
  metadataSchema,
  profileSchema,
  snapshotSchema,
  questionsSchema,
  resultSchema,
  reviewsSchema,
  consentSchema,
  type DiagnosticVariant,
  type DiagnosticProfile,
  type DiagnosticAnswer,
} from '../model/schema';

const guestKey = 'mental-guest-id';
export function guestHeaders(): Record<string, string> {
  // The backend explicitly supports this opaque guest identifier in Web Storage.
  let value: string | null;
  try {
    value = localStorage.getItem(guestKey);
  } catch {
    throw new Error(
      'Разрешите браузеру сохранять данные сайта и повторите действие.',
    );
  }
  const parsed = z.uuid().safeParse(value);
  return parsed.success ? { 'X-Guest-Id': parsed.data } : {};
}
function transport(signal: AbortSignal, account = false) {
  return {
    baseUrl: env.apiUrl,
    requestedWith: false,
    headers: account ? {} : guestHeaders(),
    signal,
  };
}
const path = (id: string) => `/mock-exam/attempts/${encodeURIComponent(id)}`;
export const diagnosticApi = {
  metadata: (signal: AbortSignal) =>
    request('/mock-exam/exams', z.object({ items: z.array(metadataSchema) }), {
      baseUrl: env.apiUrl,
      requestedWith: false,
      signal,
    }),
  consent: (signal: AbortSignal) =>
    request('/legal/consent', consentSchema, {
      baseUrl: env.apiUrl,
      signal,
    }),
  async active(signal: AbortSignal, account = false) {
    try {
      return (
        await request(
          '/mock-exam/attempts/active',
          z.object({ attempt: snapshotSchema.nullable() }),
          transport(signal, account),
        )
      ).attempt;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  async identify(
    profile: DiagnosticProfile,
    consentVersion: string,
    signal: AbortSignal,
  ) {
    // Verify storage before creating a CRM record; never create a lead automatically.
    try {
      const probe = 'mental-storage-check';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
    } catch {
      throw new Error(
        'Разрешите сохранение данных сайта, затем начните пробник.',
      );
    }
    const result = await request(
      '/trial/start',
      z.object({
        guest_id: z.uuid().nullable(),
        guest: z.boolean(),
        lead_id: z.uuid(),
      }),
      {
        ...transport(signal),
        method: 'POST',
        body: {
          name: profile.full_name,
          phone: profile.phone,
          consent_version: consentVersion,
        },
      },
    );
    if (result.guest_id) localStorage.setItem(guestKey, result.guest_id);
  },
  start: async (
    variant: DiagnosticVariant,
    profile: DiagnosticProfile | undefined,
    key: string,
    signal: AbortSignal,
  ) => {
    const attempt = await request('/mock-exam/attempts', snapshotSchema, {
      ...transport(signal, profile === undefined),
      method: 'POST',
      idempotencyKey: key,
      body: {
        variant,
        locale: 'ru-KG',
        ...(profile === undefined
          ? {}
          : { profile: profileSchema.parse(profile) }),
      },
    });
    track('diagnostic_start', { variant });
    return attempt;
  },
  snapshot: (id: string, signal: AbortSignal) =>
    request(path(id), snapshotSchema, transport(signal)),
  questions: (id: string, section: string, signal: AbortSignal) =>
    request(
      `${path(id)}/sections/${encodeURIComponent(section)}/questions`,
      questionsSchema,
      transport(signal),
    ),
  async saveAnswer(
    id: string,
    question: string,
    answer: DiagnosticAnswer,
    signal: AbortSignal,
  ) {
    const ack = await request(
      `${path(id)}/answers/${encodeURIComponent(question)}`,
      z.object({
        attempt_id: z.uuid(),
        question_id: z.string(),
        accepted: answerSchema,
      }),
      { ...transport(signal), method: 'PUT', body: answer },
    );
    if (ack.attempt_id !== id || ack.question_id !== question)
      throw new ApiError('invalid');
    return ack.accepted;
  },
  navigate: (
    id: string,
    question: string,
    sequence: number,
    signal: AbortSignal,
  ) =>
    request(`${path(id)}/navigation`, z.record(z.string(), z.unknown()), {
      ...transport(signal),
      method: 'PUT',
      body: { question_id: question, sequence },
    }),
  finish: async (
    id: string,
    key: string,
    versions: Record<string, number>,
    signal: AbortSignal,
  ) => {
    const result = await request(
      `${path(id)}/finish`,
      z.object({
        operation_id: z.uuid(),
        attempt_id: z.uuid(),
        status: z.literal('completed'),
        result_version: z.number().int(),
        streak: streakChangeSchema.nullish(),
      }),
      {
        ...transport(signal),
        method: 'POST',
        idempotencyKey: key,
        body: { expected_answer_versions: versions },
      },
    );
    if (result.attempt_id !== id) throw new ApiError('invalid');
    return {
      attempt_id: result.attempt_id,
      status: result.status,
      ...(result.streak ? { streak: result.streak } : {}),
    };
  },
  completeSection: async (
    id: string,
    section: string,
    key: string,
    versions: Record<string, number>,
    signal: AbortSignal,
  ) => {
    const result = await request(
      `${path(id)}/sections/${encodeURIComponent(section)}/complete`,
      z.object({
        operation_id: z.uuid(),
        attempt: snapshotSchema,
        streak: streakChangeSchema.nullish(),
      }),
      {
        ...transport(signal),
        method: 'POST',
        idempotencyKey: key,
        body: { expected_answer_versions: versions },
      },
    );
    if (result.attempt.id !== id) throw new ApiError('invalid');
    return result;
  },
  result: (id: string, signal: AbortSignal) =>
    request(`${path(id)}/result`, resultSchema, transport(signal)),
  reviews: (id: string, page: number, signal: AbortSignal) =>
    request(
      `${path(id)}/reviews?page=${String(page)}`,
      reviewsSchema,
      transport(signal),
    ),
};
export function diagnosticError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'study_access_denied')
      return 'Для этого аккаунта занятия закрыты до согласия родителя. Обратитесь в поддержку.';
    if (error.code === 'SECTION_INCOMPLETE')
      return 'Ответьте на все вопросы раздела и дождитесь сохранения.';
    if (error.code === 'invalid_phone')
      return 'Проверьте номер телефона: +996 и 9 цифр.';
    if (error.status === 429)
      return `Слишком много запросов. Повторите через ${String(error.retryAfter ?? 60)} сек.`;
    if (error.code === 'consent_version_unknown')
      return 'Текст согласия обновился. Обновите страницу и подтвердите новую версию.';
    if (error.status === 409)
      return 'Данные попытки изменились. Сверьте ответы с сервером и повторите действие.';
    if (error.status === 410)
      return 'Время раздела закончилось. Обновите попытку, чтобы продолжить.';
    if (error.status === 401)
      return 'Гостевая сессия недоступна. Вернитесь к выбору пробника в этом браузере.';
  }
  return error instanceof Error && !(error instanceof ApiError)
    ? error.message
    : errorMessage(error);
}
