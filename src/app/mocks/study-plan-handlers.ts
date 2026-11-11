import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';
import {
  dateAfter,
  planCheckSchema,
  planStatusSchema,
  planSubmissionSchema,
  studyPlanSchema,
} from '@/entities/study-plan';
import { planTasks, planUnits, planKeys } from './study-plan-fixture';

const storageKey = 'mental-study-plan-preview:v1';
const stateSchema = z.object({
  revision: z.number().int().nonnegative(),
  anchor: z.string(),
  statuses: z.record(z.string(), planStatusSchema),
});
type State = z.infer<typeof stateSchema>;
function today() {
  const date = new Date();
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function snapshot(state: State) {
  return studyPlanSchema.parse({
    revision: state.revision,
    today: today(),
    units: planUnits,
    tasks: planTasks.map(({ day, ...task }) => ({
      ...task,
      theory: (task.theory ?? []).map((step, index) => ({
        ...step,
        body: task.body.split('\n\n')[index] ?? task.body,
      })),
      due: dateAfter(state.anchor, day),
      status: state.statuses[task.id] ?? 'new',
    })),
  });
}
const failure = (status: number, code: string) =>
  HttpResponse.json({ error: { code } }, { status });
async function transact(input?: z.infer<typeof planSubmissionSchema>) {
  const run = () => {
    try {
      const raw = localStorage.getItem(storageKey);
      const state: State =
        raw === null
          ? { revision: 0, anchor: today(), statuses: {} }
          : stateSchema.parse(JSON.parse(raw));
      if (!input) {
        if (raw === null)
          localStorage.setItem(storageKey, JSON.stringify(state));
        return HttpResponse.json(snapshot(state));
      }
      if (input.revision !== state.revision)
        return failure(409, 'PLAN_VERSION_CONFLICT');
      const task = planTasks.find((task) => task.id === input.taskId);
      if (
        !task ||
        task.questions.some(
          (q) => !q.options.some((o) => o.id === input.answers[q.id]),
        )
      )
        return failure(422, 'PLAN_INVALID_ANSWERS');
      const feedback = task.questions.map((q) => ({
        questionId: q.id,
        correct: planKeys[q.id]?.answer === input.answers[q.id],
        explanation: planKeys[q.id]?.explanation ?? '',
      }));
      const complete = feedback.every((f) => f.correct);
      const status = complete
        ? task.kind === 'quiz'
          ? 'mastered'
          : 'proficient'
        : feedback.some((f) => f.correct)
          ? 'familiar'
          : 'attempted';
      const rank = ['new', 'attempted', 'familiar', 'proficient', 'mastered'];
      const previous = state.statuses[task.id] ?? 'new';
      state.statuses[task.id] =
        rank.indexOf(status) > rank.indexOf(previous) ? status : previous;
      state.revision++;
      localStorage.setItem(storageKey, JSON.stringify(state));
      return HttpResponse.json({ plan: snapshot(state), complete, feedback });
    } catch {
      return failure(503, 'PLAN_STORAGE_UNAVAILABLE');
    }
  };
  return typeof navigator.locks !== 'undefined'
    ? navigator.locks.request(storageKey, run)
    : run();
}
export const studyPlanHandlers = [
  http.post('/auth-api/study-plan/check', async ({ request }) => {
    const parsed = planCheckSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) return failure(422, 'PLAN_INVALID_ANSWERS');
    const { taskId, questionId, answer } = parsed.data;
    const question = planTasks
      .find((task) => task.id === taskId)
      ?.questions.find((q) => q.id === questionId);
    if (!question?.options.some((option) => option.id === answer))
      return failure(422, 'PLAN_INVALID_ANSWERS');
    await delay(180);
    return HttpResponse.json({
      questionId,
      correct: planKeys[questionId]?.answer === answer,
      explanation: planKeys[questionId]?.explanation ?? '',
    });
  }),
  http.get('/auth-api/study-plan', async () => {
    await delay(120);
    return transact();
  }),
  http.post('/auth-api/study-plan', async ({ request }) => {
    const parsed = planSubmissionSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) return failure(422, 'PLAN_INVALID_ANSWERS');
    await delay(180);
    return transact(parsed.data);
  }),
];
