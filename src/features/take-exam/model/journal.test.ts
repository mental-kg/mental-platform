import { describe, it, expect } from 'vitest';
import type { Attempt } from '@/entities/exam-attempt';
import { journalRepository, reconcile, type Journal } from './journal';
const id = '9a7ae33a-646a-43b5-9a4b-fcc6b803cb62';
const attempt: Attempt = {
  id,
  status: 'active',
  startedAt: '2026-01-01T00:00:00.000Z',
  expiresAt: '2026-01-01T00:20:00.000Z',
  serverNow: '2026-01-01T00:00:01.000Z',
  answers: { q1: { optionId: 'a', sequence: 2 } },
};
const local: Journal = {
  attemptId: id,
  answers: {
    q1: { optionId: 'b', sequence: 3 },
    q2: { optionId: 'c', sequence: 1 },
  },
  pending: {},
  currentIndex: 1,
  finishKey: crypto.randomUUID(),
};
describe('reconciliation', () => {
  it('keeps newer local edits and queues them', () => {
    const merged = reconcile(attempt, local);
    expect(merged.pending).toEqual(local.answers);
    expect(merged.currentIndex).toBe(1);
  });
  it('accepts newer server versions and clears acknowledged pending', () => {
    const merged = reconcile(
      {
        ...attempt,
        answers: { ...local.answers, q1: { optionId: 'd', sequence: 4 } },
      },
      local,
    );
    expect(merged.pending).toEqual({});
    expect(merged.answers.q1?.optionId).toBe('d');
  });
  it('ignores a journal for a different attempt', () => {
    expect(
      reconcile(attempt, { ...local, attemptId: crypto.randomUUID() }).answers,
    ).toEqual(attempt.answers);
  });
  it('does not resurrect pending edits on a completed attempt', () => {
    expect(
      reconcile({ ...attempt, status: 'completed' }, local).pending,
    ).toEqual({});
  });
  it('round trips the journal through IndexedDB', async () => {
    await journalRepository.save(local);
    expect(await journalRepository.load(id)).toEqual(local);
    await journalRepository.remove(id);
    expect(await journalRepository.load(id)).toBeUndefined();
  });
});
