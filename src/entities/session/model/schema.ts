import { z } from 'zod';

export const accountSchema = z.object({
  account_status: z.enum([
    'active',
    'pending_parent_consent',
    'deletion_requested',
    'anonymized',
  ]),
  study_access: z.boolean(),
  role: z.enum(['student', 'parent', 'staff']),
});
export const sessionSchema = accountSchema.extend({
  name: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  grade: z.number().int().nullable(),
  goal: z.string().nullable(),
  subjects: z.array(
    z.enum([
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
    ]),
  ),
});
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(320, 'Адрес почты слишком длинный.')
  .regex(/^[\x21-\x7e]+$/, 'Введите адрес почты латиницей.')
  .pipe(z.email('Проверьте адрес почты.'));
const passwordSchema = z
  .string()
  .min(1, 'Введите пароль.')
  .max(1024, 'Пароль не должен быть длиннее 1024 символов.');
export const credentialsSchema = z.union([
  z.strictObject({
    phone: z.string().regex(/^\+996\d{9}$/),
    password: passwordSchema,
  }),
  z.strictObject({ email: emailSchema, password: passwordSchema }),
]);
export type Session = z.infer<typeof sessionSchema>;
export type Credentials = z.infer<typeof credentialsSchema>;
export function canStudy(session: Session) {
  return session.study_access && session.account_status === 'active';
}
export function accessMessage(session: Session) {
  if (session.account_status === 'pending_parent_consent')
    return 'Для занятий нужно согласие родителя. Обратитесь в поддержку, чтобы завершить подтверждение.';
  if (session.account_status === 'deletion_requested')
    return 'Для аккаунта запрошено удаление данных. Обратитесь в поддержку, если хотите продолжить занятия.';
  if (session.account_status === 'anonymized')
    return 'Данные этого аккаунта удалены. Войдите в другой аккаунт.';
  return 'Доступ к занятиям пока закрыт. Обратитесь в поддержку.';
}
