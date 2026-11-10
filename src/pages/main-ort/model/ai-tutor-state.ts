import { z } from 'zod';
import type { LessonId } from '../data/ai-lessons';

const progressSchema = z.object({
  step: z.number().int().min(0).max(5),
  baseAnswer: z.enum(['3', '9']).nullable(),
  practiceAnswer: z.string().nullable(),
  completed: z.boolean(),
});
export type TutorProgress = z.infer<typeof progressSchema>;
export const initialTutorProgress: TutorProgress = {
  step: 0,
  baseAnswer: null,
  practiceAnswer: null,
  completed: false,
};
const key = (attemptId: string, lessonId: LessonId) =>
  `mental-ort:tutor:v3:${attemptId}:${lessonId}`;

export function readTutorProgress(
  attemptId: string,
  lessonId: LessonId,
): TutorProgress {
  try {
    const raw = localStorage.getItem(key(attemptId, lessonId));
    return raw
      ? progressSchema.parse(JSON.parse(raw) as unknown)
      : initialTutorProgress;
  } catch {
    return initialTutorProgress;
  }
}
export function saveTutorProgress(
  attemptId: string,
  lessonId: LessonId,
  progress: TutorProgress,
): boolean {
  try {
    localStorage.setItem(
      key(attemptId, lessonId),
      JSON.stringify(progressSchema.parse(progress)),
    );
    return true;
  } catch {
    return false;
  }
}
