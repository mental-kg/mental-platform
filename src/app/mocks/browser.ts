import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { authHandlers } from './auth-handlers';
import { diagnosticHandlers } from './diagnostic-handlers';
import { platformHandlers } from './platform-handlers';
import { env } from '@/shared/config';
import { courseLessonHandlers } from './course-lesson-handlers';
import { studyPlanHandlers } from './study-plan-handlers';
import { accountPreviewHandlers } from './account-preview-handlers';
import { registrationHandlers } from './registration-handlers';
import { goalsPracticeHandlers } from './goals-practice-handlers';
import { learningProgressHandlers } from './learning-progress-handlers';
let starting: Promise<void> | undefined;
export function startMocks() {
  starting ??= initializeMocks().catch((error: unknown) => {
    starting = undefined;
    throw error;
  });
  return starting;
}
async function initializeMocks() {
  if (
    !document.cookie
      .split('; ')
      .some((item) => item.startsWith('mental_demo_session='))
  )
    document.cookie = `mental_demo_session=${crypto.randomUUID()}; SameSite=Lax; Path=/`;
  const worker = setupWorker(
    ...(env.accountPreview ? accountPreviewHandlers : []),
    ...(env.studyPlanMocks ? studyPlanHandlers : []),
    ...(env.coursePreview ? courseLessonHandlers : []),
    ...(env.mocks ? handlers : []),
    ...(env.authMocks
      ? [
          ...authHandlers,
          ...registrationHandlers,
          ...platformHandlers,
          ...goalsPracticeHandlers,
          ...learningProgressHandlers,
        ]
      : []),
    ...(env.diagnosticMocks ? diagnosticHandlers : []),
  );
  await worker.start({
    onUnhandledFrame: 'bypass',
    quiet: true,
    // В демо сайт живёт на /demo/, worker лежит рядом с index.html и управляет этим путём.
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  });
}
