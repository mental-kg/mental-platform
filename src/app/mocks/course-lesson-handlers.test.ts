import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';
import { setupServer } from 'msw/node';
import {
  lessonSnapshotSchema,
  type LessonAction,
  type LessonSnapshot,
} from '@/entities/course-lesson';
import { courseLessonHandlers } from './course-lesson-handlers';
import { lessonKeys } from './course-lesson-fixture';

const server = setupServer(...courseLessonHandlers);
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});
async function call(input?: LessonAction) {
  return fetch(
    `${location.origin}/__lesson-preview`,
    input
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        }
      : undefined,
  );
}
async function read(input?: LessonAction) {
  const response = await call(input);
  expect(response.status).toBe(200);
  const raw: unknown = await response.json();
  return lessonSnapshotSchema.parse(raw);
}
async function questions() {
  let s = await read();
  s = await read({ action: 'start', revision: s.revision });
  for (let i = 0; i < 3; i++)
    s = await read({ action: 'continue', revision: s.revision });
  return s;
}
function correct(s: LessonSnapshot) {
  const key = s.question && lessonKeys[s.question.id];
  if (!key) throw new Error('Missing fixture');
  return key.optionId;
}

it('persists feedback, repeats mistakes until corrected and preserves first-attempt accuracy', async () => {
  let s = await questions();
  expect(JSON.stringify(s)).not.toContain('correctOptionId');
  const wrong = s.question?.options.find((o) => o.id !== correct(s))?.id;
  if (!wrong) throw new Error('Missing option');
  s = await read({ action: 'answer', revision: s.revision, optionId: wrong });
  expect(s.feedback?.correct).toBe(false);
  expect(await read()).toEqual(s);
  s = await read({ action: 'continue', revision: s.revision });
  for (let i = 0; i < 4; i++) {
    s = await read({
      action: 'answer',
      revision: s.revision,
      optionId: correct(s),
    });
    s = await read({ action: 'continue', revision: s.revision });
  }
  expect(s).toMatchObject({
    phase: 'review-intro',
    correct: 4,
    total: 5,
    mistakes: 1,
  });
  s = await read({ action: 'continue', revision: s.revision });
  s = await read({ action: 'answer', revision: s.revision, optionId: wrong });
  s = await read({ action: 'continue', revision: s.revision });
  expect(s).toMatchObject({ phase: 'review', remaining: 1, reviewed: 0 });
  s = await read({
    action: 'answer',
    revision: s.revision,
    optionId: correct(s),
  });
  s = await read({ action: 'continue', revision: s.revision });
  expect(s).toMatchObject({
    phase: 'result',
    correct: 4,
    reviewed: 1,
    remaining: 0,
  });
  expect(await read()).toEqual(s);
  expect(
    (await call({ action: 'continue', revision: s.revision })).status,
  ).toBe(422);
  const reset = await read({ action: 'restart', revision: s.revision });
  expect(reset).toMatchObject({ phase: 'intro', answered: 0, correct: 0 });
}, 15_000);

it('rejects stale/double writes and invalid actions without advancing a question', async () => {
  const s = await questions();
  expect(
    (await call({ action: 'continue', revision: s.revision })).status,
  ).toBe(422);
  expect(
    (
      await call({
        action: 'answer',
        revision: s.revision,
        optionId: 'missing',
      })
    ).status,
  ).toBe(422);
  const input: LessonAction = {
    action: 'answer',
    revision: s.revision,
    optionId: correct(s),
  };
  const responses = await Promise.all([call(input), call(input)]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(await read()).toMatchObject({ answered: 1, revision: s.revision + 1 });
});

it('does not acknowledge storage failure or overwrite corrupt progress', async () => {
  const before = await questions();
  const write = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
  expect(
    (
      await call({
        action: 'answer',
        revision: before.revision,
        optionId: correct(before),
      })
    ).status,
  ).toBe(503);
  write.mockRestore();
  expect(await read()).toEqual(before);
  localStorage.setItem('mental-course-preview:v1', 'broken');
  expect((await call()).status).toBe(503);
  expect(localStorage.getItem('mental-course-preview:v1')).toBe('broken');
});
