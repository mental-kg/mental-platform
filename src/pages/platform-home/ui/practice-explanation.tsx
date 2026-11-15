import { Fragment } from 'react';
import { MathText, StepExplanation } from '@/shared/ui';
import type { PracticeAttempt } from '../model/practice/schema';
import './practice-explanation.css';
import { KimiSpeech } from '@/shared/ui/animated-kimi';

type Review = NonNullable<PracticeAttempt['questions'][number]['review']>;

function InlineText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={index}>
            <MathText text={part.slice(2, -2)} />
          </strong>
        ) : (
          <Fragment key={index}>
            <MathText text={part} />
          </Fragment>
        ),
      )}
    </>
  );
}

function ExplanationText({ text }: { text: string }) {
  // Preserve display formulas intact, including multiline aligned equations.
  return (
    <div className="practice-explanation__text">
      {text
        .split(/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g)
        .map((block, index) => {
          if (!block.trim()) return null;
          if (block.startsWith('$$') || block.startsWith('\\['))
            return (
              <div className="practice-explanation__formula" key={index}>
                <MathText text={block} />
              </div>
            );
          const lines = block.split(/\r?\n/).filter((line) => line.trim());
          const groups: {
            kind: 'paragraph' | 'ordered' | 'bullet';
            lines: string[];
            start: number;
          }[] = [];
          for (const line of lines) {
            const ordered = /^\s*(\d+)[.)]\s+(.+)$/.exec(line);
            const bullet = /^\s*[-*•]\s+(.+)$/.exec(line);
            const kind = ordered ? 'ordered' : bullet ? 'bullet' : 'paragraph';
            const content = ordered?.[2] ?? bullet?.[1] ?? line;
            const last = groups.at(-1);
            if (kind !== 'paragraph' && last?.kind === kind)
              last.lines.push(content);
            else
              groups.push({
                kind,
                lines: [content],
                start: Number(ordered?.[1] ?? 1),
              });
          }
          return (
            <Fragment key={index}>
              {groups.map((group, groupIndex) => {
                const items = group.lines.map((line, i) => (
                  <li key={i}>
                    <InlineText text={line} />
                  </li>
                ));
                if (group.kind === 'ordered')
                  return (
                    <ol start={group.start} key={groupIndex}>
                      {items}
                    </ol>
                  );
                if (group.kind === 'bullet')
                  return <ul key={groupIndex}>{items}</ul>;
                return (
                  <p key={groupIndex}>
                    <InlineText text={group.lines[0] ?? ''} />
                  </p>
                );
              })}
            </Fragment>
          );
        })}
    </div>
  );
}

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
    <div className="practice-explanation">
      <section
        className="practice-explanation__answer"
        aria-label="Правильный ответ"
      >
        <div className="kimi-heading">
          <KimiSpeech decorative messageKey={question?.id ?? explanation} />
          <h3>Правильный ответ · {review.correctOptionId}</h3>
        </div>
        <ExplanationText text={review.correctText} />
      </section>
      {mistake && !review.correct && mistake !== explanation && (
        <section>
          <h3>На что обратить внимание</h3>
          <ExplanationText text={mistake} />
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
            renderText={(text) => <ExplanationText text={text} />}
          />
        </section>
      )}
      {solution &&
        solution.replace(/\s+/g, ' ') !== explanation.replace(/\s+/g, ' ') && (
          <section>
            <h3>Решение</h3>
            <ExplanationText text={solution} />
          </section>
        )}
    </div>
  );
}
