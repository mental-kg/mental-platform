import { useState } from 'react';
import { z } from 'zod';
import type { PracticeAttempt } from './practice/schema';

type Review = NonNullable<PracticeAttempt['questions'][number]['review']>;
const idsSchema = z.array(z.string()).max(1000);

export function usePracticeRepetition(
  attemptId: string,
  attempt?: PracticeAttempt,
) {
  const key = `mental-practice-repetition:v1:${attemptId}`;
  const [corrected, setCorrected] = useState<string[]>(() => {
    try {
      return idsSchema.parse(JSON.parse(localStorage.getItem(key) ?? '[]'));
    } catch {
      return [];
    }
  });
  const [phase, setPhase] = useState<'none' | 'intro' | 'question'>('none');
  const [questionId, setQuestionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remaining = (attempt?.questions ?? []).filter(
    (q) => q.review?.correct === false && !corrected.includes(q.id),
  );
  const question = attempt?.questions.find((q) => q.id === questionId);
  function answer(selectedOptionId: Review['selectedOptionId']) {
    if (!question?.review || feedback) return null;
    const correct = question.review.correctOptionId === selectedOptionId;
    if (correct) {
      try {
        const saved = idsSchema.parse(
          JSON.parse(localStorage.getItem(key) ?? '[]'),
        );
        const next = [...new Set([...saved, ...corrected, question.id])];
        localStorage.setItem(key, JSON.stringify(next));
        setCorrected(next);
      } catch {
        setError(
          'Не удалось сохранить повтор. Освободите место в браузере и попробуйте снова.',
        );
        return null;
      }
    }
    const review = { ...question.review, selectedOptionId, correct };
    setFeedback(review);
    setError(null);
    return review;
  }
  function next() {
    const nextQuestion =
      remaining.find((q) => q.id !== questionId) ?? remaining[0];
    if (!nextQuestion) return false;
    setPhase('question');
    setQuestionId(nextQuestion.id);
    setFeedback(null);
    setError(null);
    return true;
  }
  return {
    phase,
    question,
    feedback,
    error,
    remaining,
    answer,
    next,
    introduce: () => {
      setPhase('intro');
    },
  };
}
