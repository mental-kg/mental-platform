import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/shared/api';
import { type DiagnosticSnapshot } from '@/entities/diagnostic';
import { createDiagnosticController } from './controller';
import { reconcileJournal } from './journal';
const id = '7486aeb2-a270-4db4-aa68-957194e6b713';
function snapshot(): DiagnosticSnapshot {
  return {
    id,
    variant: 'short',
    status: 'in_progress',
    revision: 1,
    server_now: '2026-11-10T10:00:00Z',
    current_section_id: 'math_compare',
    sections: [
      {
        id: 'math_compare',
        status: 'active',
        deadline_at: '2026-11-10T10:02:00Z',
        answered_count: 0,
        can_complete_early: false,
      },
    ],
    answers: {},
    navigation: { question_id: null, sequence: 0 },
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function harness() {
  const remote = snapshot();
  const deps = {
    saveLocal: vi.fn(() => Promise.resolve(undefined)),
    saveRemote: vi.fn(
      async (
        _id: string,
        question: string,
        answer: { option_id: 'А' | 'Б' | 'В' | 'Г' | 'Д'; sequence: number },
      ) => {
        remote.answers[question] = answer;
        return Promise.resolve(answer);
      },
    ),
    readRemote: vi.fn(() => Promise.resolve(structuredClone(remote))),
    finishRemote: vi.fn(() => {
      remote.status = 'completed';
      remote.current_section_id = null;
      return Promise.resolve({ attempt_id: id, status: 'completed' as const });
    }),
    completeRemote: vi.fn(() => {
      remote.current_section_id = 'verbal';
      return Promise.resolve({});
    }),
    online: () => true,
  };
  return {
    deps,
    remote,
    controller: createDiagnosticController(reconcileJournal(remote), deps),
  };
}
describe('diagnostic durable journal', () => {
  it('keeps an ambiguous finish without exposing unexpected transport messages', async () => {
    const { deps, controller } = harness();
    deps.finishRemote.mockRejectedValueOnce(
      new Error('private transport detail'),
    );
    await expect(controller.complete()).rejects.toThrow();
    expect(controller.store.getState().error).not.toContain(
      'private transport detail',
    );
    expect(controller.store.getState().journal.operation).not.toBeNull();
    await controller.dispose();
  });
  it('journals offline finish before sending, restores it and confirms exactly once', async () => {
    const { deps, controller, remote } = harness();
    let online = false;
    deps.online = () => online;
    controller.choose('math_compare', 'q1', 'А');
    await controller.sync();
    await expect(controller.complete()).rejects.toThrow('ожидает подключения');
    expect(deps.finishRemote).not.toHaveBeenCalled();
    const journal = structuredClone(controller.store.getState().journal);
    expect(journal.operation?.versions).toEqual({ q1: 1 });
    controller.choose('math_compare', 'q1', 'Б');
    expect(controller.store.getState().journal.answers.q1?.option_id).toBe('А');
    await controller.dispose();
    online = true;
    const restored = createDiagnosticController(
      reconcileJournal(remote, journal),
      deps,
    );
    const finish = restored.complete();
    expect(restored.complete()).toBe(finish);
    await finish;
    expect(deps.saveRemote).toHaveBeenCalledTimes(1);
    expect(deps.finishRemote).toHaveBeenCalledTimes(1);
    expect(restored.store.getState().journal.operation).toBeNull();
    await restored.dispose();
  });
  it('commits before sending and an old ACK retains a newer answer', async () => {
    const { deps, controller } = harness();
    const disk = deferred<undefined>();
    const ack = deferred<{ option_id: 'А'; sequence: number }>();
    deps.saveLocal.mockImplementationOnce(() => disk.promise);
    deps.saveRemote.mockImplementationOnce(() => ack.promise);
    controller.choose('math_compare', 'q1', 'А');
    await Promise.resolve();
    expect(deps.saveRemote).not.toHaveBeenCalled();
    disk.resolve(undefined);
    await vi.waitFor(() => {
      expect(deps.saveRemote).toHaveBeenCalledTimes(1);
    });
    controller.choose('math_compare', 'q1', 'Б');
    ack.resolve({ option_id: 'А', sequence: 1 });
    await controller.sync();
    expect(deps.saveRemote.mock.calls.map((call) => call[2].sequence)).toEqual([
      1, 2,
    ]);
    expect(controller.store.getState().journal.answers.q1).toEqual({
      option_id: 'Б',
      sequence: 2,
    });
    expect(controller.store.getState().journal.pending).toHaveLength(0);
    await controller.dispose();
  });
  it('does not send or claim saved when IndexedDB fails', async () => {
    const { deps, controller } = harness();
    deps.saveLocal.mockRejectedValue(new Error('quota'));
    controller.choose('math_compare', 'q1', 'А');
    await controller.sync();
    expect(deps.saveRemote).not.toHaveBeenCalled();
    expect(controller.store.getState().status).toBe('error');
    await expect(controller.complete()).rejects.toThrow();
    expect(deps.finishRemote).not.toHaveBeenCalled();
    await controller.dispose();
  });
  it('restores an offline queue and reconciles a lost ACK before retry', async () => {
    const { deps, controller, remote } = harness();
    deps.online = () => false;
    controller.choose('math_compare', 'q1', 'Б');
    await controller.sync();
    expect(controller.store.getState().status).toBe('offline');
    const persisted = structuredClone(controller.store.getState().journal);
    await controller.dispose();
    remote.answers.q1 = { option_id: 'Б', sequence: 1 };
    const restored = reconcileJournal(remote, persisted);
    expect(restored.pending).toHaveLength(0);
    expect(restored.answers.q1?.sequence).toBe(1);
  });
  it('drops expired changes explicitly and detects equal-version conflicts', () => {
    const remote = snapshot();
    const local = reconcileJournal(remote);
    local.pending.push({
      sectionId: 'math_compare',
      questionId: 'q1',
      answer: { option_id: 'Б', sequence: 1 },
    });
    remote.current_section_id = 'verbal';
    expect(reconcileJournal(remote, local)).toMatchObject({
      pending: [],
      expiredCount: 1,
    });
    remote.answers.q1 = { option_id: 'А', sequence: 1 };
    expect(() => reconcileJournal(remote, local)).toThrow('другой вкладке');
  });
  it('deduplicates finish and keeps the exact request across an ambiguous failure and reload', async () => {
    const { deps, controller, remote } = harness();
    deps.finishRemote.mockRejectedValueOnce(new ApiError('network'));
    controller.choose('math_compare', 'q1', 'Б');
    await controller.sync();
    const first = controller.complete();
    expect(controller.complete()).toBe(first);
    await expect(first).rejects.toThrow();
    const operation = controller.store.getState().journal.operation;
    expect(operation?.versions).toEqual({ q1: 1 });
    controller.choose('math_compare', 'q1', 'А');
    expect(controller.store.getState().journal.answers.q1?.option_id).toBe('Б');
    const restored = createDiagnosticController(
      reconcileJournal(
        remote,
        structuredClone(controller.store.getState().journal),
      ),
      deps,
    );
    await restored.complete();
    expect(deps.finishRemote.mock.calls[0]?.slice(0, 3)).toEqual(
      deps.finishRemote.mock.calls[1]?.slice(0, 3),
    );
    expect(restored.store.getState().journal.operation).toBeNull();
    await controller.dispose();
    await restored.dispose();
  });
  it('reconnect sends queued versions in order and a completed section is confirmed', async () => {
    const { deps, controller } = harness();
    let online = false;
    deps.online = () => online;
    controller.choose('math_compare', 'q1', 'А');
    controller.choose('math_compare', 'q1', 'Б');
    await controller.sync();
    online = true;
    await controller.retry();
    expect(deps.saveRemote.mock.calls.map((call) => call[2].sequence)).toEqual([
      1, 2,
    ]);
    await controller.complete('math_compare', ['q1']);
    expect(controller.store.getState().journal.operation).toBeNull();
    await controller.dispose();
  });
  it('releases a definitively rejected completion for reconciliation', async () => {
    const { deps, controller } = harness();
    deps.finishRemote.mockRejectedValueOnce(new ApiError('http', 409));
    await expect(controller.complete()).rejects.toThrow();
    expect(controller.store.getState().journal.operation).toBeNull();
    controller.choose('math_compare', 'q1', 'Б');
    await controller.sync();
    await controller.complete();
    expect(deps.finishRemote.mock.calls).toHaveLength(2);
    await controller.dispose();
  });
});
