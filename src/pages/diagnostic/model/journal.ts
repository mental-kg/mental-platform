import { z } from 'zod';
import { answerSchema, type DiagnosticSnapshot } from '@/entities/diagnostic';
import { readRecord, writeRecord } from '@/shared/lib/storage';

const pendingSchema = z.object({
  questionId: z.string(),
  sectionId: z.string(),
  answer: answerSchema,
});
export const journalSchema = z.object({
  attemptId: z.uuid(),
  answers: z.record(z.string(), answerSchema),
  pending: z.array(pendingSchema),
  questionId: z.string().nullable(),
  finishKey: z.uuid(),
  operation: z
    .object({
      sectionId: z.string().nullable(),
      key: z.uuid(),
      versions: z.record(z.string(), z.number().int().positive()),
    })
    .nullable()
    .default(null),
  sectionKeys: z.record(z.string(), z.uuid()),
  expiredCount: z.number().int().nonnegative(),
});
export type DiagnosticJournal = z.infer<typeof journalSchema>;
export const journalRepository = {
  async load(id: string) {
    const raw = await readRecord('mental-diagnostic-journal', 'attempts', id);
    if (raw === undefined) return undefined;
    const parsed = journalSchema.safeParse(raw);
    if (!parsed.success)
      throw new Error(
        'Не удалось прочитать сохранённые ответы. Не очищайте данные браузера. Обратитесь в поддержку.',
      );
    return parsed.data;
  },
  save: (journal: DiagnosticJournal) =>
    writeRecord(
      'mental-diagnostic-journal',
      'attempts',
      journal.attemptId,
      journal,
    ),
};

export function reconcileJournal(
  snapshot: DiagnosticSnapshot,
  local?: DiagnosticJournal,
): DiagnosticJournal {
  const answers = { ...snapshot.answers };
  const pending: DiagnosticJournal['pending'] = [];
  let expiredCount = local?.expiredCount ?? 0;
  for (const item of local?.pending ?? []) {
    const remote = snapshot.answers[item.questionId];
    if (remote && remote.sequence >= item.answer.sequence) {
      if (
        remote.sequence === item.answer.sequence &&
        remote.option_id !== item.answer.option_id
      )
        throw new Error(
          'Этот ответ изменён в другой вкладке. Закройте её и обновите страницу для сверки.',
        );
      continue;
    }
    if (
      snapshot.status !== 'in_progress' ||
      item.sectionId !== snapshot.current_section_id
    ) {
      expiredCount += 1;
      continue;
    }
    pending.push(item);
    answers[item.questionId] = item.answer;
  }
  return {
    attemptId: snapshot.id,
    answers,
    pending,
    questionId: local?.questionId ?? snapshot.navigation.question_id,
    finishKey: local?.finishKey ?? crypto.randomUUID(),
    sectionKeys: local?.sectionKeys ?? {},
    expiredCount,
    operation:
      local?.operation &&
      snapshot.status === 'in_progress' &&
      (local.operation.sectionId === null ||
        local.operation.sectionId === snapshot.current_section_id)
        ? local.operation
        : null,
  };
}
