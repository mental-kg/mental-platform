import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';
import {
  lessonActionSchema,
  lessonSnapshotSchema,
  type LessonAction,
  type LessonSnapshot,
} from '@/entities/course-lesson';
import {
  lessonKeys,
  lessonQuestions,
  lessonTheories,
} from './course-lesson-fixture';

const storageKey = 'mental-course-preview:v1';
const stateSchema = z.object({
  revision: z.number().int().nonnegative(),
  phase: lessonSnapshotSchema.shape.phase,
  theoryIndex: z.number().int().min(0).max(2),
  index: z.number().int().min(0).max(4),
  first: z.record(z.string(), z.boolean()),
  review: z.array(z.string()),
  reviewed: z.array(z.string()),
  feedback: lessonSnapshotSchema.shape.feedback,
  streak: z.number().int().nonnegative(),
});
type State = z.infer<typeof stateSchema>;
const initial = (): State => ({
  revision: 0,
  phase: 'intro',
  theoryIndex: 0,
  index: 0,
  first: {},
  review: [],
  reviewed: [],
  feedback: null,
  streak: 0,
});
function current(state: State) {
  return state.phase === 'review'
    ? lessonQuestions.find((q) => q.id === state.review[0])
    : lessonQuestions[state.index];
}
function snapshot(state: State): LessonSnapshot {
  const first = Object.values(state.first);
  return lessonSnapshotSchema.parse({
    ...state,
    title: 'Доли и проценты',
    theories: lessonTheories,
    question: ['question', 'review'].includes(state.phase)
      ? current(state)
      : null,
    answered: first.length,
    total: lessonQuestions.length,
    correct: first.filter(Boolean).length,
    mistakes: first.filter((v) => !v).length,
    reviewed: state.reviewed.length,
    remaining: state.review.length,
  });
}
function advance(state: State, input: LessonAction): State | null {
  if (input.action === 'restart')
    return { ...initial(), revision: state.revision + 1 };
  const next = structuredClone(state);
  if (input.action === 'start' && state.phase === 'intro')
    next.phase = input.entry === 'lesson' ? 'question' : 'theory';
  else if (
    input.action === 'answer' &&
    ['question', 'review'].includes(state.phase) &&
    !state.feedback
  ) {
    const question = current(state);
    const key = question && lessonKeys[question.id];
    if (
      !question ||
      !key ||
      !question.options.some((o) => o.id === input.optionId)
    )
      return null;
    const correct = input.optionId === key.optionId;
    next.feedback = {
      correct,
      optionId: input.optionId,
      correctOptionId: key.optionId,
      explanation: key.explanation,
    };
    next.streak = correct ? state.streak + 1 : 0;
    if (state.phase === 'question') {
      next.first[question.id] = correct;
      if (!correct) next.review.push(question.id);
    } else if (correct && !next.reviewed.includes(question.id))
      next.reviewed.push(question.id);
  } else if (input.action === 'continue') {
    if (state.phase === 'theory') {
      if (state.theoryIndex < lessonTheories.length - 1) next.theoryIndex++;
      else next.phase = 'question';
    } else if (state.phase === 'review-intro') next.phase = 'review';
    else if (state.phase === 'question' && state.feedback) {
      next.feedback = null;
      if (state.index < lessonQuestions.length - 1) next.index++;
      else next.phase = state.review.length ? 'review-intro' : 'result';
    } else if (state.phase === 'review' && state.feedback) {
      next.feedback = null;
      const id = next.review.shift();
      if (!state.feedback.correct && id) next.review.push(id);
      if (!next.review.length) next.phase = 'result';
    } else return null;
  } else return null;
  next.revision++;
  return next;
}
const failure = (status: number, code: string) =>
  HttpResponse.json({ error: { code } }, { status });
let queue: Promise<unknown> = Promise.resolve();
async function transact(input?: LessonAction) {
  const run = () => {
    try {
      const raw = localStorage.getItem(storageKey);
      const state =
        raw === null ? initial() : stateSchema.parse(JSON.parse(raw));
      if (!input) return HttpResponse.json(snapshot(state));
      if (input.revision !== state.revision)
        return failure(409, 'PREVIEW_VERSION_CONFLICT');
      const next = advance(state, input);
      if (!next) return failure(422, 'PREVIEW_INVALID_ACTION');
      localStorage.setItem(storageKey, JSON.stringify(next));
      return HttpResponse.json(snapshot(next));
    } catch {
      return failure(503, 'PREVIEW_STORAGE_UNAVAILABLE');
    }
  };
  const locked = () =>
    typeof navigator.locks !== 'undefined'
      ? navigator.locks.request(storageKey, run)
      : run();
  const result = queue.then(locked, locked);
  queue = result.catch(() => undefined);
  return result;
}
export const courseLessonHandlers = [
  http.get('/__lesson-preview', async () => {
    await delay(180);
    return transact();
  }),
  http.post('/__lesson-preview', async ({ request }) => {
    const input = lessonActionSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!input.success) return failure(422, 'PREVIEW_INVALID_ACTION');
    await delay(200);
    return transact(input.data);
  }),
];
