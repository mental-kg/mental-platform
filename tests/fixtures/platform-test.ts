import { getResponse } from 'msw';
import { readFile } from 'node:fs/promises';
import { test as base } from './diagnostic-test';
import { authHandlers } from './auth-handlers';
import { preferences, trial } from './account-rollout';
import { registrationHandlers } from './registration-handlers';
import { planKeys, planTasks, planUnits } from './study-plan-fixture';
import {
  planCheckSchema,
  planSubmissionSchema,
  type PlanStatus,
} from '../../src/entities/study-plan/model/schema';
import { dateAfter } from '../../src/entities/study-plan/model/queue';

export { expect, type Page } from '@playwright/test';

export const test = base.extend<{ platform: undefined }>({
  platform: [
    async ({ context }, use) => {
      const date = new Date();
      const today = `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      let revision = 0;
      let settings = { ...preferences };
      const statuses = new Map<string, PlanStatus>();
      const snapshot = () => ({
        revision,
        today,
        units: planUnits,
        tasks: planTasks.map(({ day, ...task }) => ({
          ...task,
          due: dateAfter(today, day),
          status: statuses.get(task.id) ?? 'new',
          theory: (task.theory ?? []).map((step, index) => ({
            ...step,
            body: task.body.split('\n\n')[index] ?? task.body,
          })),
        })),
      });
      const grade = (questionId: string, answer: string | undefined) => ({
        questionId,
        correct: planKeys[questionId]?.answer === answer,
        explanation: planKeys[questionId]?.explanation ?? '',
      });
      await context.route('**/auth-api/**', async (route) => {
        const request = route.request();
        const body = request.postData();
        const url = new URL(request.url());
        const path = url.pathname.slice('/auth-api'.length);
        if (path === '/me/settings') {
          if (request.method() === 'PATCH')
            settings = {
              ...settings,
              ...(request.postDataJSON() as Partial<typeof settings>),
            };
          await route.fulfill({ json: settings });
          return;
        }
        if (path === '/analytics/events') {
          await route.fulfill({ status: 202, json: { accepted: 1 } });
          return;
        }
        const response = await getResponse(
          [...authHandlers, ...registrationHandlers],
          new Request(request.url(), {
            method: request.method(),
            headers: await request.allHeaders(),
            ...(body === null ? {} : { body }),
          }),
        );
        if (response) {
          await route.fulfill({
            status: response.status,
            headers: Object.fromEntries(response.headers),
            body: await response.text(),
          });
          return;
        }
        if (path === '/study-plan/check') {
          const input = planCheckSchema.parse(request.postDataJSON());
          await route.fulfill({ json: grade(input.questionId, input.answer) });
          return;
        }
        if (path === '/study-plan') {
          if (request.method() === 'GET') {
            await route.fulfill({ json: snapshot() });
            return;
          }
          const input = planSubmissionSchema.parse(request.postDataJSON());
          const task = planTasks.find((item) => item.id === input.taskId);
          if (!task) throw new Error('Unknown plan test task');
          const feedback = task.questions.map((question) =>
            grade(question.id, input.answers[question.id]),
          );
          const complete = feedback.every((item) => item.correct);
          statuses.set(
            task.id,
            complete
              ? task.kind === 'quiz'
                ? 'mastered'
                : 'proficient'
              : 'attempted',
          );
          revision++;
          await route.fulfill({
            json: { plan: snapshot(), complete, feedback },
          });
          return;
        }
        const responses: Record<string, unknown> = {
          '/subscription': trial,
          '/saved': {
            items: [],
            used: 0,
            limit: 500,
            total: 0,
            page: 1,
            page_size: 20,
          },
          '/bank/sections': [],
          '/bank/topics': [],
          '/mock-exam/attempts/active': { attempt: null },
          '/mock-exam/attempts': {
            items: [],
            next_cursor: null,
            server_now: date.toISOString(),
          },
          '/mock-exam/entitlements': {
            access_level: 'free',
            capabilities: {},
            expires_at: null,
            server_now: date.toISOString(),
          },
          '/learning/progress': {
            today,
            dailyMinutes: 15,
            goalsSet: false,
            todayMinutes: 0,
            streak: { current: 0, best: 0, activeToday: false },
            activity: [],
            accuracy: { correct: 0, total: 0, percent: null },
            subjects: [],
            lastTest: null,
          },
          '/learning/goals': {
            revision: 0,
            mainTargetScore: null,
            subjectTargets: {},
            examDate: null,
            dailyMinutes: null,
            updatedAt: null,
            notice: '',
          },
          '/learning/history': { items: [], total: 0, nextOffset: null },
          '/practice/sets': { sets: [] },
          '/courses': { items: [] },
        };
        if (Object.hasOwn(responses, path))
          await route.fulfill({ json: responses[path] });
        else
          await route.fulfill({
            status: 404,
            json: { error: { code: 'UNHANDLED_TEST_REQUEST' } },
          });
      });
      await context.route('**/test-media/*', async (route) => {
        const file = new URL(route.request().url()).pathname.split('/').at(-1);
        if (file === 'fractions.mp4') {
          const media = await readFile(
            new URL('./media/fractions.mp4', import.meta.url),
          );
          const range = route
            .request()
            .headers()
            .range?.match(/^bytes=(\d+)-(\d*)$/);
          if (!range) {
            await route.fulfill({
              contentType: 'video/mp4',
              headers: { 'Accept-Ranges': 'bytes' },
              body: media,
            });
            return;
          }
          const start = Number(range[1]);
          const end = range[2]
            ? Math.min(Number(range[2]), media.length - 1)
            : media.length - 1;
          await route.fulfill({
            status: 206,
            contentType: 'video/mp4',
            headers: {
              'Content-Range': `bytes ${String(start)}-${String(end)}/${String(media.length)}`,
              'Accept-Ranges': 'bytes',
            },
            body: media.subarray(start, end + 1),
          });
        } else if (
          file === 'fractions-poster.png' ||
          file === 'fractions-ru.vtt'
        ) {
          await route.fulfill({ path: `tests/fixtures/media/${file}` });
        } else await route.abort();
      });
      await use(undefined);
    },
    { auto: true },
  ],
});
