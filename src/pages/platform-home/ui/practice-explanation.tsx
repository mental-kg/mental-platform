import { LessonExplanationText, StepExplanation } from '@/shared/ui';
import type { PracticeAttempt } from '../model/practice/schema';
import { MikiSpeech } from '@/shared/ui/miki';

type Review = NonNullable<PracticeAttempt['questions'][number]['review']>;

export function PracticeExplanation({
  review,
  question,
}: {
  review: Review;
  question?: PracticeAttempt['questions'][number];
}) {
  const explanation = review.explanation.trim();
  const solution = review.solution.trim();
  const mistake = review.mistake?.trim();
  return (
    <div className="lesson-explanation">
      <section
        className="lesson-explanation__answer"
        aria-label="Правильный ответ"
      >
        <div className="miki-heading">
          <MikiSpeech decorative messageKey={question?.id ?? explanation} />
          <h3>Правильный ответ · {review.correctOptionId}</h3>
        </div>
        <LessonExplanationText text={review.correctText} />
      </section>
      {mistake && !review.correct && mistake !== explanation && (
        <section>
          <h3>На что обратить внимание</h3>
          <LessonExplanationText text={mistake} />
        </section>
      )}
      {(explanation || review.steps?.length || question?.steps?.length) && (
        <section>
          <h3>Почему так</h3>
          <StepExplanation
            figure={review.figure ?? question?.figure}
            graph={review.graph ?? question?.graph}
            steps={review.steps ?? question?.steps}
            text={explanation}
            renderText={(text) => <LessonExplanationText text={text} />}
          />
        </section>
      )}
      {solution &&
        solution.replace(/\s+/g, ' ') !== explanation.replace(/\s+/g, ' ') && (
          <section>
            <h3>Решение</h3>
            <LessonExplanationText text={solution} />
          </section>
        )}
    </div>
  );
}
