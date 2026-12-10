import { MathText } from '@/shared/ui';
import './learn-material.css';

type Text = {
  title?: string | null | undefined;
  paragraphs?: string[] | null | undefined;
};

// Текст для чтения в разборе: свёрнут, чтобы не повторяться стеной у каждого вопроса.
export function ReviewPassage({
  title,
  blocks,
}: {
  title: string;
  blocks: (Text | null | undefined)[];
}) {
  return (
    <details className="review-passage">
      <summary>Текст к заданию: {title}</summary>
      {blocks.map((block, index) =>
        block?.paragraphs?.length ? (
          <section key={index}>
            {block.title && block.title !== title && <h4>{block.title}</h4>}
            {block.paragraphs.map((paragraph, number) => (
              <p key={number}>
                <MathText text={paragraph} />
              </p>
            ))}
          </section>
        ) : null,
      )}
    </details>
  );
}
