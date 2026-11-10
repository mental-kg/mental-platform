import { http, HttpResponse } from 'msw';
import { z } from 'zod';
import {
  answerSchema,
  snapshotSchema,
  variantSchema,
  type DiagnosticSnapshot,
} from '@/entities/diagnostic';
import { env } from '@/shared/config';
import metadata from './diagnostic-metadata.json';

const base = env.diagnosticApiUrl;
const stateKey = 'mental-diagnostic-mock-server';
const stateSchema = z.object({
  attempts: z.record(z.string(), snapshotSchema),
  owners: z.record(z.string(), z.string()),
  keys: z.record(z.string(), z.string()),
});
type State = z.infer<typeof stateSchema>;
const load = (): State => {
  const raw = localStorage.getItem(stateKey);
  return raw
    ? stateSchema.parse(JSON.parse(raw))
    : { attempts: {}, owners: {}, keys: {} };
};
const save = (state: State) => {
  localStorage.setItem(stateKey, JSON.stringify(state));
};
const error = (status: number) =>
  HttpResponse.json(
    {
      error: {
        code: `HTTP_${String(status)}`,
        message: 'Mock request failed',
        request_id: 'mock',
      },
    },
    { status },
  );
const spec = (variant: string | null) =>
  metadata.items.find((item) => item.variant === variant) ??
  metadata.items.find((item) => item.variant === 'full') ??
  (() => {
    throw new Error('Missing mock metadata');
  })();
const ids = (attempt: DiagnosticSnapshot, sectionId: string) =>
  Array.from(
    {
      length:
        spec(attempt.variant).sections.find((item) => item.id === sectionId)
          ?.count ?? 0,
    },
    (_, index) => `${sectionId}-${String(index + 1)}`,
  );
function advance(attempt: DiagnosticSnapshot, now: number) {
  const index = attempt.sections.findIndex(
    (section) => section.id === attempt.current_section_id,
  );
  const section = attempt.sections[index];
  if (section) section.status = 'completed';
  const next = attempt.sections[index + 1];
  attempt.current_section_id = next?.id ?? null;
  if (next) {
    next.status = 'active';
    next.deadline_at = new Date(
      now +
        (spec(attempt.variant).sections[index + 1]?.duration_sec ?? 0) * 1000,
    ).toISOString();
  } else attempt.status = 'completed';
  attempt.revision++;
}
function update(attempt: DiagnosticSnapshot) {
  const now = Date.now();
  let section = attempt.sections.find(
    (item) => item.id === attempt.current_section_id,
  );
  while (
    attempt.status === 'in_progress' &&
    section?.deadline_at &&
    Date.parse(section.deadline_at) <= now
  ) {
    advance(attempt, Date.parse(section.deadline_at));
    section = attempt.sections.find(
      (item) => item.id === attempt.current_section_id,
    );
  }
  attempt.server_now = new Date(now).toISOString();
  for (const item of attempt.sections) {
    item.answered_count = ids(attempt, item.id).filter(
      (id) => attempt.answers[id],
    ).length;
    item.can_complete_early =
      item.status === 'active' &&
      item.answered_count === ids(attempt, item.id).length;
  }
}
let queue: Promise<unknown> = Promise.resolve();
function transaction(
  request: Request,
  id: string | undefined,
  action: (
    state: State,
    attempt: DiagnosticSnapshot | undefined,
    owner: string,
  ) => Response | Promise<Response>,
) {
  const run = async () => {
    const owner = request.headers.get('X-Guest-Id');
    if (!owner) return error(401);
    const state = load();
    const attempt = id ? state.attempts[id] : undefined;
    if (id && (!attempt || state.owners[id] !== owner)) return error(404);
    if (attempt) update(attempt);
    const result = await action(state, attempt, owner);
    save(state);
    return result;
  };
  const result = queue.then(run, run);
  queue = result.catch(() => undefined);
  return result;
}
const versionsSchema = z.object({
  expected_answer_versions: z.record(z.string(), z.number().int().positive()),
});
export const diagnosticHandlers = [
  http.get(`${base}/mock-exam/exams`, () => HttpResponse.json(metadata)),
  http.get(`${base}/legal/consent`, () =>
    HttpResponse.json({
      version: 'test-consent-v1',
      text: 'Тестовое согласие локального стенда. Данные не отправляются в CRM.',
      stored_outside_kg: false,
    }),
  ),
  http.post(`${base}/trial/start`, async ({ request }) => {
    const body = z
      .object({
        name: z.string().min(2),
        phone: z.string().regex(/^\+996\d{9}$/),
        consent_version: z.literal('test-consent-v1'),
      })
      .safeParse(await request.json());
    return body.success
      ? HttpResponse.json(
          {
            lead_id: crypto.randomUUID(),
            guest: true,
            guest_id: request.headers.get('X-Guest-Id') ?? crypto.randomUUID(),
          },
          { status: 201 },
        )
      : error(422);
  }),
  http.get(`${base}/mock-exam/attempts/active`, ({ request }) =>
    transaction(request, undefined, (state, _attempt, owner) => {
      Object.values(state.attempts).forEach(update);
      return HttpResponse.json({
        attempt:
          Object.values(state.attempts).find(
            (item) =>
              state.owners[item.id] === owner && item.status === 'in_progress',
          ) ?? null,
      });
    }),
  ),
  http.post(`${base}/mock-exam/attempts`, ({ request }) =>
    transaction(request, undefined, async (state, _attempt, owner) => {
      const body = z
        .object({ variant: variantSchema })
        .safeParse(await request.json());
      const key = request.headers.get('Idempotency-Key');
      if (!body.success || !key) return error(422);
      const prior = Object.values(state.attempts).find(
        (item) =>
          state.owners[item.id] === owner &&
          (item.status === 'in_progress' ||
            state.keys[`${owner}:${key}`] === item.id),
      );
      if (prior) return HttpResponse.json(prior);
      const exam = spec(body.data.variant);
      const attempt: DiagnosticSnapshot = {
        id: crypto.randomUUID(),
        variant: body.data.variant,
        status: 'in_progress',
        revision: 1,
        server_now: new Date().toISOString(),
        current_section_id: exam.sections[0]?.id ?? 'math_compare',
        answers: {},
        navigation: { question_id: null, sequence: 0 },
        sections: exam.sections.map((item, i) => ({
          id: item.id,
          status: i ? 'locked' : 'active',
          deadline_at: i
            ? null
            : new Date(Date.now() + item.duration_sec * 1000).toISOString(),
          answered_count: 0,
          can_complete_early: false,
        })),
      };
      state.attempts[attempt.id] = attempt;
      state.owners[attempt.id] = owner;
      state.keys[`${owner}:${key}`] = attempt.id;
      return HttpResponse.json(
        { ...attempt, navigation: null },
        { status: 201 },
      );
    }),
  ),
  http.get(`${base}/mock-exam/attempts/:id`, ({ request, params }) =>
    transaction(request, String(params.id), (_state, attempt) =>
      HttpResponse.json(attempt),
    ),
  ),
  http.get(
    `${base}/mock-exam/attempts/:id/sections/:section/questions`,
    ({ request, params }) =>
      transaction(request, String(params.id), (_state, attempt) => {
        if (!attempt || attempt.current_section_id !== params.section)
          return error(410);
        const sectionId = params.section;
        return HttpResponse.json({
          section_id: sectionId,
          passages:
            sectionId === 'reading'
              ? [
                  {
                    id: 'passage',
                    title: 'Учебный текст',
                    paragraphs: [
                      'Ученики готовятся к экзамену вместе. Они обсуждают решения и проверяют ответы.',
                    ],
                  },
                ]
              : [],
          questions: ids(attempt, sectionId).map((id, index) => ({
            id,
            type:
              sectionId === 'math_compare'
                ? 'quantitative_comparison'
                : 'single_choice',
            stem:
              sectionId === 'math_compare'
                ? 'Сравните величины.'
                : `Учебный вопрос ${String(index + 1)}. Выберите ответ.`,
            column_a: '$\\frac{1}{2}$',
            column_b: '$0{,}6$',
            passage_id: sectionId === 'reading' ? 'passage' : null,
            options: ['А', 'Б', 'В', 'Г'].map((option, i) => ({
              id: option,
              text:
                sectionId === 'math_compare'
                  ? [
                      'Колонка А больше',
                      'Колонка Б больше',
                      'Величины равны',
                      'Недостаточно данных',
                    ][i]
                  : `Вариант ${option}`,
            })),
          })),
        });
      }),
  ),
  http.put(
    `${base}/mock-exam/attempts/:id/answers/:question`,
    ({ request, params }) =>
      transaction(request, String(params.id), async (_state, attempt) => {
        const body = answerSchema.safeParse(await request.json());
        const id = String(params.question);
        if (
          !attempt ||
          attempt.status !== 'in_progress' ||
          !ids(attempt, attempt.current_section_id ?? '').includes(id)
        )
          return error(410);
        if (!body.success) return error(422);
        const prior = attempt.answers[id];
        if (!(
          body.data.sequence === (prior?.sequence ?? 0) + 1 ||
          (prior?.sequence === body.data.sequence &&
            prior.option_id === body.data.option_id)
        ))
          return error(409);
        attempt.answers[id] = body.data;
        attempt.revision++;
        update(attempt);
        return HttpResponse.json({
          attempt_id: attempt.id,
          question_id: id,
          accepted: body.data,
        });
      }),
  ),
  ...['finish', 'sections/:section/complete'].map((suffix) =>
    http.post(
      `${base}/mock-exam/attempts/:id/${suffix}`,
      ({ request, params }) =>
        transaction(
          request,
          String(params.id),
          async (state, attempt, owner) => {
            if (!attempt) return error(404);
            const key = request.headers.get('Idempotency-Key');
            const body = versionsSchema.safeParse(await request.json());
            if (!key || !body.success) return error(422);
            const signature = `${owner}:${attempt.id}:${suffix}:${key}`;
            const serialized = JSON.stringify(body.data);
            const response = () =>
              params.section
                ? { operation_id: key, attempt }
                : {
                    operation_id: key,
                    attempt_id: attempt.id,
                    status: 'completed',
                    result_version: 1,
                  };
            if (state.keys[signature])
              return state.keys[signature] === serialized
                ? HttpResponse.json(response())
                : error(409);
            if (
              Object.entries(body.data.expected_answer_versions).some(
                ([id, version]) => attempt.answers[id]?.sequence !== version,
              )
            )
              return error(409);
            if (params.section) {
              if (
                attempt.current_section_id !== params.section ||
                !attempt.sections.find((item) => item.id === params.section)
                  ?.can_complete_early
              )
                return error(409);
              advance(attempt, Date.now());
            } else {
              attempt.status = 'completed';
              attempt.current_section_id = null;
            }
            state.keys[signature] = serialized;
            return HttpResponse.json(response());
          },
        ),
    ),
  ),
  http.get(`${base}/mock-exam/attempts/:id/result`, ({ request, params }) =>
    transaction(request, String(params.id), (_state, attempt) => {
      if (!attempt || attempt.status === 'in_progress') return error(409);
      const exam = spec(attempt.variant);
      const sections = exam.sections.map((item) => ({
        section_id: item.id,
        title: item.title,
        total: item.count,
        correct: ids(attempt, item.id).filter(
          (id) => attempt.answers[id]?.option_id === 'Б',
        ).length,
      }));
      const correct = sections.reduce((sum, item) => sum + item.correct, 0);
      const answered = Object.keys(attempt.answers).length;
      return HttpResponse.json({
        score: {
          points: Math.round((correct / exam.question_count) * 245),
          maximum_points: 245,
          official: false,
          score_kind: 'training_estimate',
          disclaimer: 'Учебная оценка. Это не официальный результат ОРТ.',
        },
        summary: {
          total: exam.question_count,
          correct,
          incorrect: answered - correct,
          skipped: exam.question_count - answered,
          percent: (correct / exam.question_count) * 100,
          duration_sec: 60,
        },
        sections,
        skills_preview: [],
      });
    }),
  ),
];
