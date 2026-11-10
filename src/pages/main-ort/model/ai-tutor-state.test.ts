import { expect, it, vi } from 'vitest';
import {
  initialTutorProgress,
  readTutorProgress,
  saveTutorProgress,
} from './ai-tutor-state';

it('keeps lessons and attempts separate and reports a storage failure', () => {
  const first = 'tutor-test-first';
  const second = 'tutor-test-second';
  const progress = {
    step: 3,
    baseAnswer: '9' as const,
    practiceAnswer: '64',
    completed: false,
  };
  expect(saveTutorProgress(first, 'algebra', progress)).toBe(true);
  expect(readTutorProgress(first, 'algebra')).toEqual(progress);
  expect(readTutorProgress(first, 'reading')).toEqual(initialTutorProgress);
  expect(readTutorProgress(second, 'algebra')).toEqual(initialTutorProgress);
  const unavailable = vi
    .spyOn(Storage.prototype, 'setItem')
    .mockImplementation(() => {
      throw new DOMException('Quota', 'QuotaExceededError');
    });
  expect(saveTutorProgress(second, 'algebra', progress)).toBe(false);
  unavailable.mockRestore();
});
