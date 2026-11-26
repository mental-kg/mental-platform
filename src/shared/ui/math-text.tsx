import { Fragment, type ReactNode } from 'react';
import { MathRenderer } from './math-renderer';
import { MathReference } from './math-reference';
import './math.css';

const simpleNumber = /^[-−]?\d+([.,]\d+)?$/;
const fractions: Record<string, string> = {
  '¼': '\\frac{1}{4}',
  '½': '\\frac{1}{2}',
  '¾': '\\frac{3}{4}',
};

function Formula({
  value,
  displayMode = false,
  bigFractions = false,
}: {
  value: string;
  displayMode?: boolean;
  bigFractions?: boolean;
}) {
  if (simpleNumber.test(value.trim()))
    return (
      <span className={displayMode ? 'math-block num' : 'num'}>{value}</span>
    );
  return (
    <MathRenderer
      value={bigFractions ? value.replace(/\\frac\b/g, '\\dfrac') : value}
      format="latex"
      displayMode={displayMode}
    />
  );
}

function LegacyNumbers({
  text,
  bigFractions,
}: {
  text: string;
  bigFractions: boolean;
}) {
  // Keep legacy plain numeric fractions/arithmetic, but never typeset a bare number.
  const pattern =
    /[¼½¾]|[−-]?\d+(?:[.,]\d+)?(?:\/\d+)?[%°²³]?(?:\s*[×÷=−+]\s*\d+(?:[.,]\d+)?(?:\/\d+)?%?)*/g;
  const nodes: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const raw = match[0];
    const value = raw
      .replace(/(\d+)\/(\d+)/g, '\\frac{$1}{$2}')
      .replace(/[¼½¾]/g, (fraction) => fractions[fraction] ?? fraction)
      .replace(/%/g, '\\%')
      .replace(/°/g, '^\\circ')
      .replace(/²/g, '^{2}')
      .replace(/³/g, '^{3}')
      .replace(/×/g, '\\times ')
      .replace(/÷/g, '\\div ')
      .replace(/−/g, '-');
    nodes.push(
      <Fragment key={match.index}>
        {text.slice(end, match.index)}
        {simpleNumber.test(raw) ? (
          <span className="num">{raw}</span>
        ) : (
          <Formula value={value} bigFractions={bigFractions} />
        )}
      </Fragment>,
    );
    end = match.index + raw.length;
  }
  return (
    <>
      {nodes}
      {text.slice(end)}
    </>
  );
}

// Plain bank questions also use powers outside TeX delimiters. Match complete
// math tokens so that letters or digits inside Russian words and IDs stay prose.
const plainPower =
  /(?<![\p{L}\p{N}_\\^])(\d+(?:[.,]\d+)?[a-z]?|[a-z]|\([-−]?\d+(?:\/\d+)?\))\^(?:\(([-−]?(?:\d+[a-z]?|[a-z])(?:\/\d+)?)\)|([-−]?\d+|[a-z]))(?![\p{L}\p{N}_^]|[.,]\d)/giu;

function PlainText({
  text,
  bigFractions,
}: {
  text: string;
  bigFractions: boolean;
}) {
  const nodes: ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(plainPower)) {
    const [, base = '', grouped, simple = ''] = match;
    const exponent = grouped ?? simple;
    nodes.push(
      <Fragment key={match.index}>
        <LegacyNumbers
          text={text.slice(end, match.index)}
          bigFractions={bigFractions}
        />
        <Formula value={`${base}^{${exponent}}`.replace(/−/g, '-')} />
      </Fragment>,
    );
    end = match.index + match[0].length;
  }
  return (
    <>
      {nodes}
      <LegacyNumbers text={text.slice(end)} bigFractions={bigFractions} />
    </>
  );
}

function escaped(text: string, index: number) {
  let slashes = 0;
  while (index > 0 && text[--index] === '\\') slashes++;
  return slashes % 2 === 1;
}

/** One renderer for prose, explicit TeX, numeric legacy content and diagram references. */
export function MathText({
  text,
  bigFractions = false,
  highlight = [],
  format,
  displayMode = false,
}: {
  text: string;
  bigFractions?: boolean;
  highlight?: string[];
  format?: 'plain' | 'latex';
  displayMode?: boolean;
}) {
  if (format === 'latex')
    return (
      <Formula
        value={text}
        displayMode={displayMode}
        bigFractions={bigFractions}
      />
    );
  if (format === 'plain') return <span>{text}</span>;
  const nodes: ReactNode[] = [];
  let plain = '';
  const flush = () => {
    if (plain) {
      nodes.push(
        <PlainText
          key={`text-${String(nodes.length)}`}
          text={plain}
          bigFractions={bigFractions}
        />,
      );
      plain = '';
    }
  };
  for (let i = 0; i < text.length;) {
    if (text.startsWith('\\$', i)) {
      plain += '$';
      i += 2;
      continue;
    }
    const opener = ['$$', '\\[', '\\(', '$', '[[', '**'].find((token) =>
      text.startsWith(token, i),
    );
    const closer =
      opener === '\\['
        ? '\\]'
        : opener === '\\('
          ? '\\)'
          : opener === '[['
            ? ']]'
            : opener;
    if (opener && closer) {
      let end = text.indexOf(closer, i + opener.length);
      while (end !== -1 && escaped(text, end))
        end = text.indexOf(closer, end + closer.length);
      if (end > i + opener.length) {
        flush();
        const value = text.slice(i + opener.length, end);
        const key = `token-${String(i)}`;
        if (opener === '[[')
          nodes.push(
            <MathReference
              key={key}
              name={value}
              highlighted={highlight.includes(value)}
            />,
          );
        else if (opener === '**')
          nodes.push(
            <strong key={key}>
              <MathText
                text={value}
                bigFractions={bigFractions}
                highlight={highlight}
              />
            </strong>,
          );
        else {
          const block = opener === '$$' || opener === '\\[';
          const punctuation = block
            ? ''
            : (/^[.,;:!?]+/.exec(text.slice(end + closer.length))?.[0] ?? '');
          const formula = (
            <Formula
              value={value.trim()}
              displayMode={block}
              bigFractions={bigFractions}
            />
          );
          nodes.push(
            punctuation ? (
              <span className="math-token" key={key}>
                {formula}
                <span>{punctuation}</span>
              </span>
            ) : (
              <Fragment key={key}>{formula}</Fragment>
            ),
          );
          end += punctuation.length;
        }
        i = end + closer.length;
        continue;
      }
    }
    plain += text[i] ?? '';
    i++;
  }
  flush();
  return <>{nodes}</>;
}
