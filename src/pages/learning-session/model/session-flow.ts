import type {
  LearnAnswer,
  LearnReceipt,
  LearnSession,
  LearnSessionKind,
} from '@/entities/learning-path';

export const kindLabel: Record<LearnSessionKind, string> = {
  base_check: 'Проверка основ',
  entry: 'Вход',
  practice: 'Практика',
  mini_test: 'Мини-тест',
  fixing: 'Работа над ошибками',
  prerequisites: 'Проверка основ',
  section_test: 'Тест секции',
  review: 'Повтор',
  rework_practice: 'Доработка юнита',
  rework_test: 'Повторный мини-тест',
  free_practice: 'Тренировка',
  mistakes: 'Работа над ошибками',
  warmup: 'Разминка',
  diagnostic: 'Диагностика',
};

export function nextAnswer(
  session: LearnSession,
  itemId: string,
  answer: string | null,
  hintUsed: boolean,
): LearnAnswer {
  return { itemId, answer, sequence: session.sequence + 1, hintUsed };
}

export function receiptMatches(answer: LearnAnswer, receipt: LearnReceipt) {
  return (
    answer.itemId === receipt.itemId && answer.sequence === receipt.sequence
  );
}

export function applyReceipt(
  session: LearnSession,
  receipt: LearnReceipt,
): LearnSession {
  if (receipt.sequence !== session.sequence + 1) return session;
  const extra = receipt.similar
    ? [receipt.similar, ...receipt.nextQuestions]
    : receipt.nextQuestions;
  const seen = new Set(session.questions.map((question) => question.id));
  const questions = [...session.questions];
  const last = questions.findIndex(
    (question) => question.id === receipt.itemId,
  );
  if (receipt.similar) {
    const existing = questions.findIndex(
      (question) => question.id === receipt.similar?.id,
    );
    if (existing >= 0) questions.splice(existing, 1);
    const index = questions.findIndex(
      (question) => question.id === receipt.itemId,
    );
    questions.splice(index + 1, 0, receipt.similar);
  }
  for (const question of extra) {
    if (question.id === receipt.similar?.id || seen.has(question.id)) continue;
    seen.add(question.id);
    questions.push(question);
  }
  const passages = new Map(
    session.passages.map((passage) => [passage.id, passage]),
  );
  for (const passage of receipt.passages) passages.set(passage.id, passage);
  const advanced = {
    ...session,
    sequence: receipt.sequence,
    answeredItemIds: [...session.answeredItemIds, receipt.itemId],
    questions,
    passages: [...passages.values()],
    ...(receipt.similar && last >= 0 ? { similarId: receipt.similar.id } : {}),
  };
  return advanced;
}

export function nextCorrectRun(
  previous: { sequence: number; count: number },
  receipt: Pick<LearnReceipt, 'sequence' | 'isCorrect'>,
) {
  if (receipt.sequence <= previous.sequence) return previous;
  const consecutive = receipt.sequence === previous.sequence + 1;
  return {
    sequence: receipt.sequence,
    count: receipt.isCorrect ? (consecutive ? previous.count + 1 : 1) : 0,
  };
}

export function remainingMs(session: LearnSession, now: number) {
  if (!session.deadlineAt || session.finishedAt) return null;
  return Math.max(
    0,
    Date.parse(session.deadlineAt) -
      Date.parse(session.serverNow) -
      Math.max(0, now - session.observedAt),
  );
}

export function timerLabel(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}
