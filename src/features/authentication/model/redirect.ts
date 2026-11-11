const platformPaths = new Set([
  '/',
  '/dashboard',
  '/homework',
  '/assignments',
  '/practice',
  '/progress',
  '/settings',
  '/profile',
  '/saved',
  '/ranking',
  '/courses/lesson-preview',
]);

export function isPlatformPath(path: string) {
  return platformPaths.has(path);
}

export function safeReturnTo(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\\\s]/.test(value)
  )
    return '/';
  const url = new URL(value, 'https://mental.kg');
  return url.origin === 'https://mental.kg' && isPlatformPath(url.pathname)
    ? `${url.pathname}${url.search}${url.hash}`
    : '/';
}
