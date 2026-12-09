import cssHasPseudo from 'css-has-pseudo/browser';

// Small stand-ins for APIs that older Safari, Opera and TV browsers lack, so a
// missing method never turns into a blank "page error" screen. Each one only
// installs itself when the browser does not already have the real thing.
function define(target: object, name: string, value: unknown) {
  if (typeof (target as Record<string, unknown>)[name] === 'function') return;
  Object.defineProperty(target, name, {
    value,
    writable: true,
    configurable: true,
  });
}

function relativeIndex(this: ArrayLike<unknown> | string, index: number) {
  const length = this.length;
  const n = Math.trunc(index) || 0;
  const at = n < 0 ? length + n : n;
  return at < 0 || at >= length ? undefined : at;
}

function installApis() {
  const at = function (this: ArrayLike<unknown>, index: number) {
    const found = relativeIndex.call(this, index);
    return found === undefined ? undefined : this[found];
  };
  define(Array.prototype, 'at', at);
  define(String.prototype, 'at', function (this: string, index: number) {
    const found = relativeIndex.call(this, index);
    return found === undefined ? undefined : this.charAt(found);
  });
  define(Object, 'hasOwn', (target: object, key: PropertyKey) =>
    Object.prototype.hasOwnProperty.call(target, key),
  );
  define(
    String.prototype,
    'replaceAll',
    function (
      this: string,
      search: string | RegExp,
      replacement: string | ((substring: string, ...args: never[]) => string),
    ) {
      if (search instanceof RegExp) {
        if (!search.global)
          throw new TypeError('replaceAll must be called with a global RegExp');
        return this.replace(search, replacement as string);
      }
      return this.split(search).join(
        typeof replacement === 'function' ? replacement(search) : replacement,
      );
    },
  );
  define(
    Array.prototype,
    'findLast',
    function (
      this: unknown[],
      test: (value: unknown, index: number, list: unknown[]) => boolean,
    ) {
      for (let index = this.length - 1; index >= 0; index -= 1)
        if (test(this[index], index, this)) return this[index];
      return undefined;
    },
  );
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID !== 'function'
  ) {
    Object.defineProperty(crypto, 'randomUUID', {
      configurable: true,
      value: () => {
        const bytes = new Uint8Array(16);
        if (typeof crypto.getRandomValues === 'function')
          crypto.getRandomValues(bytes);
        else for (let i = 0; i < 16; i += 1) bytes[i] = Math.random() * 256;
        bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
        bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
        const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
        return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex
          .slice(6, 8)
          .join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10).join('')}`;
      },
    });
  }
  if (
    typeof window !== 'undefined' &&
    typeof window.ResizeObserver !== 'function'
  ) {
    // Layout still works without it; the observed measurements just stay put.
    class QuietResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(window, 'ResizeObserver', {
      configurable: true,
      value: QuietResizeObserver,
    });
  }
}

// Browsers that do not understand CSS @layer (Chrome < 99, Safari < 15.4, old
// TV browsers) would drop every Tailwind rule. The build emits a twin of each
// page stylesheet with the layers unwrapped; those browsers switch to it.
function switchToFlatStylesheets() {
  if (typeof CSSLayerBlockRule !== 'undefined') return;
  for (const link of document.querySelectorAll<HTMLLinkElement>(
    'link[rel="stylesheet"]',
  )) {
    const href = link.getAttribute('href');
    if (!href?.endsWith('.css') || href.endsWith('.legacy.css')) continue;
    const twin = document.createElement('link');
    twin.rel = 'stylesheet';
    twin.href = href.replace(/\.css$/, '.legacy.css');
    twin.onload = () => {
      link.remove();
    };
    twin.onerror = () => {
      twin.remove();
    };
    link.after(twin);
  }
}

export function installCompat() {
  try {
    switchToFlatStylesheets();
  } catch {
    // A missing twin only means the browser keeps the regular stylesheet.
  }
  try {
    installApis();
  } catch {
    // Compatibility help must never be the thing that breaks the page.
  }
  try {
    // Teaches browsers without CSS :has() to apply those rules anyway.
    cssHasPseudo(document);
  } catch {
    // Without it the page is still usable, only some highlights are missing.
  }
}
