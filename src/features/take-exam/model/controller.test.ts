import { describe, it, expect, vi } from 'vitest';
import type { Answer } from '@/entities/exam-attempt';
import { ApiError } from '@/shared/api';
import { createExamController } from './controller';
import type { Journal } from './journal';
const initial = (): Journal => ({
  attemptId: crypto.randomUUID(),
  answers: {},
  pending: {},
  currentIndex: 0,
  finishKey: crypto.randomUUID(),
});
const result = {
  attemptId: crypto.randomUUID(),
  correct: 1,
  total: 6,
  answered: 1,
  completedAt: '2026-01-01T00:00:00.000Z',
  demo: true,
};
function dependencies() {
  return {
    removeLocal: vi
      .fn<(id: string) => Promise<void>>()
      .mockResolvedValue(undefined),
    saveLocal: vi
      .fn<(journal: Journal) => Promise<void>>()
      .mockResolvedValue(undefined),
    saveRemote: vi
      .fn<(id: string, questionId: string, answer: Answer) => Promise<Answer>>()
      .mockImplementation((_id, _questionId, answer) =>
        Promise.resolve(answer),
      ),
    finishRemote: vi.fn().mockResolvedValue(result),
  };
}
describe('exam controller', () => {
  it('updates immediately and persists before sending', async () => {
    const deps = dependencies();
    const controller = createExamController(initial(), deps);
    controller.choose('q1', 'a');
    expect(controller.store.getState().journal.answers.q1?.optionId).toBe('a');
    await controller.sync();
    expect(deps.saveLocal.mock.invocationCallOrder[0]).toBeLessThan(
      deps.saveRemote.mock.invocationCallOrder[0] ?? 0,
    );
    expect(controller.store.getState().saveStatus).toBe('saved');
  });
  it('does not drop a newer answer when an older acknowledgement arrives', async () => {
    const deps = dependencies();
    let acknowledge: ((answer: Answer) => void) | undefined;
    deps.saveRemote.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          acknowledge = resolve;
        }),
    );
    const controller = createExamController(initial(), deps);
    controller.choose('q1', 'a');
    await vi.waitFor(() => {
      expect(acknowledge).toBeDefined();
    });
    controller.choose('q1', 'b');
    acknowledge?.({ optionId: 'a', sequence: 1 });
    await controller.sync();
    expect(controller.store.getState().journal.answers.q1).toEqual({
      optionId: 'b',
      sequence: 2,
    });
    expect(deps.saveRemote).toHaveBeenLastCalledWith(expect.any(String), 'q1', {
      optionId: 'b',
      sequence: 2,
    });
    expect(controller.store.getState().journal.pending).toEqual({});
  });
  it('retains failed edits and safely replays identical versions', async () => {
    const deps = dependencies();
    deps.saveRemote.mockRejectedValueOnce(new ApiError('network'));
    const controller = createExamController(initial(), deps);
    controller.choose('q1', 'a');
    await controller.sync();
    expect(controller.store.getState().saveStatus).toBe('offline');
    expect(controller.store.getState().journal.pending.q1?.sequence).toBe(1);
    await controller.retry();
    expect(deps.saveRemote.mock.calls[0]).toEqual(
      deps.saveRemote.mock.calls[1],
    );
    expect(controller.store.getState().saveStatus).toBe('saved');
  });
  it('does not send answers if local persistence fails', async () => {
    const deps = dependencies();
    deps.saveLocal.mockRejectedValue(new Error('Quota exceeded'));
    const controller = createExamController(initial(), deps);
    controller.choose('q1', 'a');
    await controller.sync();
    expect(deps.saveRemote).not.toHaveBeenCalled();
    expect(controller.store.getState().saveStatus).toBe('error');
    deps.saveLocal.mockResolvedValue(undefined);
    await controller.retry();
    expect(controller.store.getState().saveStatus).toBe('saved');
  });
  it('blocks finish while answers are pending', async () => {
    const deps = dependencies();
    deps.saveRemote.mockRejectedValue(new ApiError('network'));
    const controller = createExamController(initial(), deps);
    controller.choose('q1', 'a');
    await controller.sync();
    await expect(controller.finish()).rejects.toThrow('дождитесь');
    expect(deps.finishRemote).not.toHaveBeenCalled();
  });
  it('deduplicates finish and freezes editing during completion', async () => {
    const deps = dependencies();
    const controller = createExamController(initial(), deps);
    const first = controller.finish();
    expect(controller.finish()).toBe(first);
    controller.choose('q1', 'a');
    await first;
    expect(deps.finishRemote).toHaveBeenCalledTimes(1);
    expect(controller.store.getState().journal.answers).toEqual({});
  });
  it('persists navigation', async () => {
    const deps = dependencies();
    const controller = createExamController(initial(), deps);
    controller.navigate(3);
    await controller.sync();
    expect(controller.store.getState().journal.currentIndex).toBe(3);
    expect(deps.saveLocal).toHaveBeenCalled();
  });
  it('does not automatically retry authorization errors', async () => {
    const deps = dependencies();
    deps.saveRemote.mockRejectedValue(new ApiError('http', 403));
    const controller = createExamController(initial(), deps);
    controller.choose('q1', 'a');
    await controller.sync();
    await controller.sync();
    expect(deps.saveRemote).toHaveBeenCalledTimes(1);
    expect(controller.store.getState().error).toContain('доступа');
  });
});

it('counts one correction, ignores repeated selection and persists flags independently', async () => {
  const deps = dependencies();
  const controller = createExamController(initial(), deps, 1);
  controller.choose('q1', 'A');
  controller.choose('q1', 'A');
  expect(controller.store.getState().journal.answers.q1?.sequence).toBe(1);
  controller.choose('q1', 'D');
  controller.choose('q1', 'C');
  controller.toggleFlag('q1');
  controller.navigate(29);
  await controller.sync();
  expect(controller.store.getState().journal.answers.q1).toEqual({
    optionId: 'D',
    sequence: 2,
  });
  expect(controller.store.getState().journal.flags?.q1).toBe(true);
  expect(controller.store.getState().journal.currentIndex).toBe(29);
});
