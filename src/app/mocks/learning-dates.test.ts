import { describe, expect, it } from 'vitest';
import { learningCalendarDay } from './learning-dates';
import { createLearningOverview } from './learning-fixtures';

describe('local learning calendar days', () => {
  it('keeps a local midnight completion on the current calendar day', () => {
    // With TZ=Asia/Bishkek this instant still belongs to November 3 in UTC.
    const localMidnight = new Date(2026, 10, 4, 0, 30);
    expect(learningCalendarDay(localMidnight)).toBe('2026-11-04');
    expect(learningCalendarDay(new Date(2026, 10, 4, 23, 59))).toBe(
      '2026-11-04',
    );
  });

  it('seeds activity and due dates in local days across a year boundary', () => {
    const data = createLearningOverview(new Date(2026, 11, 31, 0, 30));
    expect(data.activity.at(-1)?.date).toBe('2026-12-31');
    expect(data.activity[0]?.date).toBe('2026-12-25');
    expect(data.homework[0]?.dueDate).toBe('2027-01-01');
    expect(data.homework[1]?.dueDate).toBe('2027-01-02');
    expect(data.history.every((entry) => entry.completedAt.endsWith('Z'))).toBe(
      true,
    );
    expect(data.profile.phone).toBe('+996 (706) 91-61-65');
  });
});
