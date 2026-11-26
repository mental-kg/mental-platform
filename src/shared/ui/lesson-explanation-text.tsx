import { Fragment } from 'react';
import { MathText } from './math-text';
import './lesson-explanation.css';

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

export function LessonExplanationText({ text }: { text: string }) {
  // Preserve display formulas intact, including multiline aligned equations.
  return (
    <div className="lesson-explanation__text">
      {text
        .split(/(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\])/g)
        .map((block, index) => {
          if (!block.trim()) return null;
          if (block.startsWith('$$') || block.startsWith('\\['))
            return (
              <div className="lesson-explanation__formula" key={index}>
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
