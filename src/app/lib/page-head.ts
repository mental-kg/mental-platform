export function pageHead(name: string, options: { noindex?: boolean } = {}) {
  return {
    meta: [
      { title: `${name} · mental` },
      ...(options.noindex ? [{ name: 'robots', content: 'noindex' }] : []),
    ],
  };
}
