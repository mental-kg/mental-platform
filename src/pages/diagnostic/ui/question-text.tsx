import { MathExpression } from '@/shared/ui';
export function QuestionText({ text }: { text: string }) {
  return (
    <>
      {text
        .split(/(\$\$[\s\S]*?\$\$|\$[^$]+\$|\*\*[^*]+\*\*)/g)
        .map((part, index) =>
          part.startsWith('$') ? (
            <MathExpression
              key={index}
              value={part.replace(/^\$\$?|\$\$?$/g, '')}
              format="latex"
              displayMode={part.startsWith('$$')}
            />
          ) : part.startsWith('**') ? (
            <strong key={index}>{part.slice(2, -2)}</strong>
          ) : (
            <span key={index}>{part}</span>
          ),
        )}
    </>
  );
}
