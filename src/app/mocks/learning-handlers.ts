import { delay, http, HttpResponse } from 'msw';
import { z } from 'zod';
import {
  activityCompletionSchema,
  completeActivityInputSchema,
  learningOverviewSchema,
  learningProfileInputSchema,
  type ActivityCompletion,
  type LearningOverview,
} from '@/entities/learning';
import { env } from '@/shared/config';
import { createLearningOverview, learningAnswerKey } from './learning-fixtures';
import { learningCalendarDay } from './learning-dates';

const stateSchema = z.object({
  version: z.literal(1),
  overview: learningOverviewSchema,
  completions: z.record(z.string(), activityCompletionSchema),
});
type State = z.infer<typeof stateSchema>;
const storagePrefix = 'mental-learning-demo:v1:';
let queue: Promise<unknown> = Promise.resolve();
const error = (status: number, code: string) =>
  HttpResponse.json({ code }, { status });

function explanations(
  questions: LearningOverview['lessons'][number]['questions'],
) {
  return questions.map((question) => {
    const answer = learningAnswerKey[question.id];
    if (!answer) throw new Error('Missing training explanation');
    return { questionId: question.id, ...answer };
  });
}

function seedState(): State {
  const overview = createLearningOverview();
  const completions: Record<string, ActivityCompletion> = {};
  for (const lesson of overview.lessons.filter((item) => item.completed)) {
    const history = overview.history.find(
      (item) => item.id === `lesson:${lesson.id}`,
    );
    completions[`lesson:${lesson.id}`] = {
      correct: history?.correct ?? 0,
      total: lesson.questions.length,
      completed: true,
      explanations: explanations(lesson.questions),
    };
  }
  return { version: 1, overview, completions };
}

function transaction(
  session: string | undefined,
  mutate: boolean,
  action: (state: State) => Response | Promise<Response>,
) {
  const run = async () => {
    await delay(120);
    if (!session) return error(401, 'LEARNING_SESSION_REQUIRED');
    const work = async () => {
      try {
        const key = `${storagePrefix}${session}`;
        const stored = localStorage.getItem(key);
        const parsed: unknown =
          stored === null ? undefined : JSON.parse(stored);
        const state =
          parsed === undefined ? seedState() : stateSchema.parse(parsed);
        const response = await action(state);
        // Return an ACK only after durable browser storage succeeds. Failed requests never mutate persistence.
        if (response.ok && (mutate || stored === null))
          localStorage.setItem(key, JSON.stringify(state));
        return response;
      } catch {
        return error(503, 'LEARNING_STORAGE_UNAVAILABLE');
      }
    };
    if (typeof navigator !== 'undefined' && 'locks' in navigator) {
      return navigator.locks.request(`${storagePrefix}${session}`, work);
    }
    return work();
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}

async function jsonBody(request: Request): Promise<unknown> {
  try {
    const body: unknown = await request.json();
    return body;
  } catch {
    return undefined;
  }
}

export const learningHandlers = [
  http.get(`${env.apiUrl}/learning`, ({ cookies }) =>
    transaction(cookies.mental_demo_session, false, (state) =>
      HttpResponse.json(state.overview),
    ),
  ),
  http.put(`${env.apiUrl}/learning/profile`, ({ cookies, request }) =>
    transaction(cookies.mental_demo_session, true, async (state) => {
      const parsed = learningProfileInputSchema
        .strict()
        .safeParse(await jsonBody(request));
      if (!parsed.success) return error(422, 'LEARNING_INVALID_PROFILE');
      state.overview.profile = {
        ...parsed.data,
        phone: state.overview.profile.phone,
      };
      return HttpResponse.json(state.overview.profile);
    }),
  ),
  http.post(
    `${env.apiUrl}/learning/activities/complete`,
    ({ cookies, request }) =>
      transaction(cookies.mental_demo_session, true, async (state) => {
        const parsed = completeActivityInputSchema
          .strict()
          .safeParse(await jsonBody(request));
        if (!parsed.success) return error(422, 'LEARNING_INVALID_ANSWERS');
        const { kind, itemId, answers } = parsed.data;
        const items =
          kind === 'lesson'
            ? state.overview.lessons
            : kind === 'homework'
              ? state.overview.homework
              : state.overview.practice;
        const item = items.find((activity) => activity.id === itemId);
        if (!item) return error(404, 'LEARNING_ACTIVITY_NOT_FOUND');
        if (
          Object.keys(answers).length !== item.questions.length ||
          item.questions.some(
            (question) =>
              !question.options.some(
                (option) => option.id === answers[question.id],
              ),
          )
        ) {
          return error(422, 'LEARNING_ANSWERS_REQUIRED');
        }
        const key = `${kind}:${itemId}`;
        const prior = state.completions[key];
        const result: ActivityCompletion = {
          correct: item.questions.filter(
            (question) =>
              answers[question.id] ===
              learningAnswerKey[question.id]?.correctOptionId,
          ).length,
          total: item.questions.length,
          completed: true,
          explanations: explanations(item.questions),
        };
        state.completions[key] = result;
        if (prior) {
          const history = state.overview.history.find(
            (entry) => entry.id === key,
          );
          if (history) {
            history.correct = result.correct;
            history.total = result.total;
          }
          return HttpResponse.json(result);
        }
        if ('completed' in item) item.completed = true;
        const completedAt = new Date().toISOString();
        state.overview.history.unshift({
          id: key,
          kind,
          title: item.title,
          subjectId: item.subjectId,
          correct: result.correct,
          total: result.total,
          completedAt,
          minutes: item.minutes,
        });
        const date = learningCalendarDay(new Date(completedAt));
        const activity = state.overview.activity.find(
          (day) => day.date === date,
        );
        if (activity) activity.minutes += item.minutes;
        else state.overview.activity.push({ date, minutes: item.minutes });
        return HttpResponse.json(result);
      }),
  ),
];
