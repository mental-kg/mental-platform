import { http, HttpResponse } from 'msw';
import { goalsInputSchema, type Goals } from '@/entities/learning-goal';
import {
  practiceAnswerInputSchema,
  type PracticeAttempt,
} from '@/entities/practice';
import { env } from '@/shared/config';

let goals: Goals = {
  revision: 0,
  mainTargetScore: null,
  subjectTargets: {},
  examDate: null,
  dailyMinutes: null,
  updatedAt: null,
  notice:
    'Целевой балл — ваше желание и ориентир для плана, а не гарантия результата. Баллы в Mental — учебная оценка, а не официальный балл ОРТ.',
};
const setId = 'math-practice';
let attempt: PracticeAttempt | null = null;

function unauthorized() {
  return HttpResponse.json(
    { error: { code: 'unauthorized' } },
    { status: 401 },
  );
}
function allowed(cookies: Record<string, string | undefined>) {
  return ['student', 'email'].includes(cookies.mental_auth_demo ?? '');
}
function snapshot() {
  return {
    sets: [
      {
        id: setId,
        subjectId: 'math',
        title: 'Тренировка: математика',
        group: 'main',
        minutes: 6,
        questionCount: 1,
        available: true,
        activeAttemptId: attempt?.status === 'active' ? attempt.id : null,
        lastResult: attempt?.result
          ? {
              attemptId: attempt.id,
              correct: attempt.result.correct,
              total: attempt.result.total,
              finishedAt: attempt.result.finishedAt,
            }
          : null,
      },
    ],
  };
}

export const goalsPracticeHandlers = [
  http.get(`${env.authApiUrl}/learning/goals`, ({ cookies }) =>
    allowed(cookies) ? HttpResponse.json(goals) : unauthorized(),
  ),
  http.put(`${env.authApiUrl}/learning/goals`, async ({ cookies, request }) => {
    if (!allowed(cookies)) return unauthorized();
    const parsed = goalsInputSchema.safeParse(await request.json());
    if (!parsed.success)
      return HttpResponse.json(
        { error: { code: 'validation_error' } },
        { status: 422 },
      );
    if (parsed.data.revision !== goals.revision)
      return HttpResponse.json(
        { error: { code: 'goals_version_conflict' } },
        { status: 409 },
      );
    goals = {
      ...parsed.data,
      revision: goals.revision + 1,
      updatedAt: new Date().toISOString(),
      notice: goals.notice,
    };
    return HttpResponse.json(goals);
  }),
  http.get(`${env.authApiUrl}/practice/sets`, ({ cookies }) =>
    allowed(cookies) ? HttpResponse.json(snapshot()) : unauthorized(),
  ),
  http.post(
    `${env.authApiUrl}/practice/sets/:setId/attempts`,
    ({ cookies, params }) => {
      if (!allowed(cookies)) return unauthorized();
      if (params.setId !== setId)
        return HttpResponse.json(
          { error: { code: 'practice_set_unavailable' } },
          { status: 409 },
        );
      if (!attempt || attempt.status === 'finished')
        attempt = {
          id: crypto.randomUUID(),
          setId,
          subjectId: 'math',
          title: 'Тренировка: математика',
          minutes: 6,
          number: 1,
          status: 'active',
          startedAt: new Date().toISOString(),
          finishedAt: null,
          result: null,
          progress: { answered: 0, correct: 0, total: 1 },
          questions: [
            {
              id: 'demo-math-1',
              position: 1,
              topic: 'Числа',
              stem: 'Сколько будет 2 + 2?',
              prompt: 'Сколько будет 2 + 2?',
              columnA: null,
              columnB: null,
              options: [
                { id: 'А', text: '4' },
                { id: 'Б', text: '5' },
              ],
              review: null,
            },
          ],
        };
      return HttpResponse.json(attempt);
    },
  ),
  http.get(`${env.authApiUrl}/practice/attempts/:id`, ({ cookies, params }) =>
    !allowed(cookies)
      ? unauthorized()
      : attempt?.id === params.id
        ? HttpResponse.json(attempt)
        : HttpResponse.json({ error: { code: 'not_found' } }, { status: 404 }),
  ),
  http.post(
    `${env.authApiUrl}/practice/attempts/:id/answers`,
    async ({ cookies, params, request }) => {
      if (!allowed(cookies)) return unauthorized();
      if (!attempt || attempt.id !== params.id)
        return HttpResponse.json(
          { error: { code: 'not_found' } },
          { status: 404 },
        );
      if (attempt.status === 'finished')
        return HttpResponse.json(
          { error: { code: 'practice_attempt_finished' } },
          { status: 409 },
        );
      const parsed = practiceAnswerInputSchema.safeParse(await request.json());
      if (!parsed.success || parsed.data.questionId !== 'demo-math-1')
        return HttpResponse.json(
          { error: { code: 'validation_error' } },
          { status: 422 },
        );
      const question = attempt.questions[0];
      if (!question)
        return HttpResponse.json(
          { error: { code: 'not_found' } },
          { status: 404 },
        );
      if (
        question.review &&
        question.review.selectedOptionId !== parsed.data.optionId
      )
        return HttpResponse.json(
          { error: { code: 'practice_already_answered' } },
          { status: 409 },
        );
      const review = question.review ?? {
        selectedOptionId: parsed.data.optionId,
        correct: parsed.data.optionId === 'А',
        correctOptionId: 'А' as const,
        correctText: '4',
        explanation: 'Два плюс два равно четыре.',
        explanationKind: 'solution' as const,
        mistake: null,
        solution: '2 + 2 = 4',
      };
      attempt = {
        ...attempt,
        questions: [{ ...question, review }],
        progress: { answered: 1, correct: review.correct ? 1 : 0, total: 1 },
      };
      return HttpResponse.json({
        questionId: question.id,
        review,
        progress: attempt.progress,
      });
    },
  ),
  http.post(
    `${env.authApiUrl}/practice/attempts/:id/finish`,
    ({ cookies, params }) => {
      if (!allowed(cookies)) return unauthorized();
      if (!attempt || attempt.id !== params.id)
        return HttpResponse.json(
          { error: { code: 'not_found' } },
          { status: 404 },
        );
      if (attempt.progress.answered !== attempt.progress.total)
        return HttpResponse.json(
          { error: { code: 'practice_incomplete' } },
          { status: 409 },
        );
      if (!attempt.result) {
        const review = attempt.questions[0]?.review;
        if (!review)
          return HttpResponse.json(
            { error: { code: 'practice_incomplete' } },
            { status: 409 },
          );
        const finishedAt = new Date().toISOString();
        attempt = {
          ...attempt,
          status: 'finished',
          finishedAt,
          result: {
            attemptId: attempt.id,
            setId,
            correct: attempt.progress.correct,
            total: 1,
            completed: true,
            finishedAt,
            explanations: [
              {
                questionId: 'demo-math-1',
                correct: review.correct,
                correctOptionId: review.correctOptionId,
                explanation: review.explanation,
              },
            ],
          },
        };
      }
      return HttpResponse.json(attempt.result);
    },
  ),
];
