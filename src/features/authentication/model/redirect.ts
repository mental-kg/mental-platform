const platformPaths = new Set([
  '/',
  '/dashboard',
  '/homework',
  '/assignments',
  '/path',
  '/path/diagnostic',
  '/library',
  '/mistakes',
  '/practice',
  '/probniki',
  '/progress',
  '/premium',
  '/saved',
  '/settings',
]);

export function isPlatformPath(path: string) {
  const pathname = path.toLowerCase().replace(/\/+$/, '') || '/';
  return (
    platformPaths.has(pathname) ||
    /^\/(?:lessons|learn|library)\/[a-z0-9_-]+$/i.test(pathname) ||
    /^\/path\/units\/[a-z0-9_-]+\/theory$/i.test(pathname)
  );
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
