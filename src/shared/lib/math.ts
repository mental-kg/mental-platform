import katex from 'katex';

// Bounded presentation cache. Never persisted; contains no exam state.
const cache = new Map<string, string | null>();
const maxEntries = 128;

export function renderMath(value: string, displayMode = false): string | null {
  if (value.length > 2000) return null;
  const key = `${displayMode ? 'block' : 'inline'}:${value}`;
  const cached = cache.get(key);
  if (cached !== undefined) {
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }
  let markup: string | null;
  try {
    markup = katex.renderToString(value, {
      displayMode,
      trust: false,
      throwOnError: false,
      errorColor: '#f00001',
      strict: (code) =>
        code === 'unicodeTextInMathMode' || code === 'unknownSymbol'
          ? 'ignore'
          : 'error',
      macros: {},
      maxExpand: 100,
      maxSize: 10,
      output: 'htmlAndMathml',
    });
    if (
      markup.includes('class="katex-error"') ||
      markup.includes('mathcolor="#f00001"')
    )
      markup = null;
  } catch {
    markup = null;
  }
  // Avoid retaining unusually large output, even when the input is short.
  if (markup === null || markup.length <= 32000) {
    if (cache.size >= maxEntries) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, markup);
  }
  return markup;
}
