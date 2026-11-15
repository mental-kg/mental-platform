import { test as base } from '@playwright/test';
import { mockDiagnosticApi } from './diagnostic-handlers';

export { expect, type Page } from '@playwright/test';

export const test = base.extend<{
  diagnostic: Awaited<ReturnType<typeof mockDiagnosticApi>>;
}>({
  diagnostic: [
    async ({ context }, use) => {
      await context.route('**/auth-api/**', (route) =>
        route.fulfill({
          status: 401,
          json: { error: { code: 'unauthorized' } },
        }),
      );
      await use(await mockDiagnosticApi(context));
    },
    { auto: true },
  ],
});
