import { getResponse } from 'msw';
import { test as base } from './diagnostic-test';
import { authHandlers } from './auth-handlers';
import { preferences, trial } from './account-rollout';
import { registrationHandlers } from './registration-handlers';
import { learningReads } from './learning-path';

export { expect, type Page } from '@playwright/test';

export const test = base.extend<{
  platform: undefined;
}>({
  platform: [
    async ({ context }, use) => {
      const date = new Date();
      const today = `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      let settings = { ...preferences };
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
        const responses: Record<string, unknown> = {
          ...learningReads(today),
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
      await use(undefined);
    },
    { auto: true },
  ],
});
