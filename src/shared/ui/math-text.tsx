import { Fragment } from 'react';
import { MathExpression } from './math-expression';

const fractions: Record<string, string> = {
  '¼': '\\frac{1}{4}',
  '½': '\\frac{1}{2}',
  '¾': '\\frac{3}{4}',
};

/** Typeset numeric arithmetic in supplied prose. Words and punctuation stay text. */
export function MathText({ text }: { text: string }) {
  const pattern =
    /[¼½¾]|\d+(?:[.,]\d+)?(?:\/\d+)?%?(?:\s*[×÷=−+]\s*\d+(?:[.,]\d+)?(?:\/\d+)?%?)*/g;
  const nodes = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const value = match[0]
      .replace(/(\d+)\/(\d+)/g, '\\frac{$1}{$2}')
      .replace(/[¼½¾]/g, (fraction) => fractions[fraction] ?? fraction)
      .replace(/%/g, '\\%')
      .replace(/×/g, '\\times ')
      .replace(/÷/g, '\\div ')
      .replace(/−/g, '-');
    nodes.push(
      <Fragment key={match.index}>
        {text.slice(end, match.index)}
        <MathExpression value={value} format="latex" />
      </Fragment>,
    );
    end = match.index + match[0].length;
  }
  return (
    <>
      {nodes}
      {text.slice(end)}
    </>
  );
}
