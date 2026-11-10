import { z } from 'zod';
import {
  answersSchema,
  type Attempt,
  type Answers,
} from '@/entities/exam-attempt';
import { readRecord, writeRecord, deleteRecord } from '@/shared/lib/storage';
const journalSchema = z.object({
  attemptId: z.uuid(),
  answers: answersSchema,
  pending: answersSchema,
  currentIndex: z.number().int().nonnegative(),
  finishKey: z.uuid(),
  flags: z.record(z.string(), z.boolean()).optional(),
  questionSetVersion: z.string().optional(),
});
export type Journal = z.infer<typeof journalSchema>;
const database = 'mental-exam-journal';
const store = 'attempts';
export const journalRepository = {
  async load(id: string) {
    const value = await readRecord(database, store, id);
    if (value === undefined) return undefined;
    const parsed = journalSchema.safeParse(value);
    if (!parsed.success)
      throw new Error(
        'Локальные данные попытки повреждены. Не очищайте хранилище, если в нём могли остаться неотправленные ответы. Обратитесь в поддержку.',
      );
    return parsed.data;
  },
  save(journal: Journal) {
    return writeRecord(database, store, journal.attemptId, journal);
  },
  remove(id: string) {
    return deleteRecord(database, store, id);
  },
};
export function reconcile(
  attempt: Attempt,
  local: Journal | undefined,
): Journal {
  const currentLocal = local?.attemptId === attempt.id ? local : undefined;
  if (
    currentLocal?.questionSetVersion &&
    currentLocal.questionSetVersion !== attempt.questionSetVersion
  )
    throw new Error(
      'Версия заданий изменилась. Не закрывайте страницу и обратитесь в поддержку.',
    );
  const answers: Answers = { ...attempt.answers };
  const pending: Answers = {};
  if (attempt.status === 'active' && currentLocal) {
    for (const [questionId, answer] of Object.entries(currentLocal.answers)) {
      const remote = attempt.answers[questionId];
      if (!remote || answer.sequence > remote.sequence) {
        answers[questionId] = answer;
        pending[questionId] = answer;
      }
    }
  }
  return {
    attemptId: attempt.id,
    ...(attempt.questionSetVersion
      ? { questionSetVersion: attempt.questionSetVersion }
      : {}),
    ...(currentLocal?.flags ? { flags: currentLocal.flags } : {}),
    answers,
    pending,
    currentIndex: currentLocal?.currentIndex ?? 0,
    finishKey: currentLocal?.finishKey ?? crypto.randomUUID(),
  };
}
