import {
  attemptSchema,
  examSchema,
  type Attempt,
  type ExamDefinition,
} from '../model/exam';
export interface ExamRepository {
  load(): Promise<ExamDefinition>;
}
export class LocalExamRepository implements ExamRepository {
  async load() {
    const data: unknown = (await import('./exam.json')).default;
    return examSchema.parse(data);
  }
}
export const attemptKey = 'mental-academy:ort:attempt:v1';
export interface AttemptRepository {
  load(exam: ExamDefinition): Attempt | null;
  save(attempt: Attempt): boolean;
}
export class LocalAttemptRepository implements AttemptRepository {
  private memory: Attempt | null = null;
  unavailable = false;
  load(exam: ExamDefinition) {
    let raw: string | null;
    try {
      raw = localStorage.getItem(attemptKey);
    } catch {
      this.unavailable = true;
      return this.memory;
    }
    if (this.unavailable) return this.memory;
    if (!raw) return this.memory;
    const data: unknown = JSON.parse(raw);
    const a = attemptSchema.parse(data);
    if (
      a.examId !== exam.id ||
      a.examVersion !== exam.version ||
      Object.entries(a.answers).some(
        ([id, option]) =>
          !exam.questions.some(
            (q) => q.id === id && q.options.some((o) => o.id === option),
          ),
      ) ||
      a.flaggedQuestionIds.some(
        (id) => !exam.questions.some((q) => q.id === id),
      )
    )
      throw new Error('Не удалось восстановить сохранённый тест');
    this.memory = a;
    return a;
  }
  save(a: Attempt) {
    this.memory = a;
    try {
      localStorage.setItem(attemptKey, JSON.stringify(a));
      return true;
    } catch {
      this.unavailable = true;
      return false;
    }
  }
  archiveCorrupt() {
    try {
      const raw = localStorage.getItem(attemptKey);
      if (raw) localStorage.setItem(`${attemptKey}:corrupt`, raw);
    } catch {
      /* Keep the original record when storage is unavailable. */
    }
  }
}
