declare module 'css-has-pseudo/browser' {
  export default function cssHasPseudo(
    document: Document,
    options?: { hover?: boolean; forcePolyfill?: boolean },
  ): void;
}
