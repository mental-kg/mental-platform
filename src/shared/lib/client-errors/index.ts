export interface ClientErrorReport {
  message: string;
  stack: string;
  url: string;
  release: string;
  user_agent: string;
  ts: string;
}
type Send = (
  errors: ClientErrorReport[],
  keepalive: boolean,
) => Promise<unknown>;

export function cleanErrorText(value: string) {
  return value
    .replace(/https?:\/\/[^\s<>]+/g, (url) => cleanErrorUrl(url))
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/\+?996(?:[\s().-]*\d){9}/g, '[phone]')
    .replace(/\b(?:authorization|cookie)["']?\s*[:=]\s*[^\r\n]+/gim, '[secret]')
    .replace(/\bbearer\s+[A-Za-z0-9._~+/-]+=*/gi, '[secret]')
    .replace(
      /\b(?:access[_-]?token|refresh[_-]?token|token|password|secret|session(?:id)?|api[_-]?key)\b["']?\s*[:=]\s*["']?[^"'\s,;}]+/gi,
      '[secret]',
    )
    .replace(/[A-Za-z0-9_+/=-]{24,}/g, '[token]');
}
export function cleanErrorUrl(value: string) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol)
      ? `${url.origin}${url.pathname}`
      : '/';
  } catch {
    return '/';
  }
}
export function createErrorReporter(send: Send, now = () => performance.now()) {
  const seen = new Set<string>();
  let windowStart = now();
  let count = 0;
  const queue: ClientErrorReport[] = [];
  return {
    report(report: ClientErrorReport) {
      const time = now();
      if (time - windowStart >= 60_000) {
        windowStart = time;
        count = 0;
        seen.clear();
      }
      const sanitized = {
        ...report,
        message: cleanErrorText(report.message).slice(0, 500),
        stack: cleanErrorText(report.stack).slice(0, 1000),
        url: cleanErrorText(cleanErrorUrl(report.url)).slice(0, 2048),
        user_agent: cleanErrorText(report.user_agent).slice(0, 500),
      };
      const httpFailure =
        !sanitized.stack &&
        /^HTTP 5\d\d (GET|POST|PUT|PATCH|DELETE) /.test(sanitized.message);
      const key = httpFailure
        ? sanitized.message
        : `${sanitized.message}|${sanitized.stack}|${sanitized.url}`;
      if (seen.has(key) || count >= 20 || queue.length >= 20) return;
      seen.add(key);
      count += 1;
      queue.push(sanitized);
    },
    flush(keepalive = false) {
      // Five bounded records remain below the browser keepalive body limit.
      const batch = queue.splice(0, 5);
      if (!batch.length) return;
      void send(batch, keepalive).catch(() => undefined);
    },
  };
}

let active: ReturnType<typeof createErrorReporter> | undefined;
let release = '';
export function reportClientError(value: unknown) {
  if (!active) return;
  active.report({
    message:
      value instanceof Error
        ? value.message
        : typeof value === 'string'
          ? value
          : 'Unexpected rejection',
    stack: value instanceof Error ? (value.stack ?? '') : '',
    url: window.location.href,
    release,
    user_agent: navigator.userAgent,
    ts: new Date().toISOString(),
  });
}
export function installErrorReporting(buildSha: string, send: Send) {
  if (!import.meta.env.PROD || import.meta.env.MODE === 'test' || active)
    return () => undefined;
  release = buildSha;
  active = createErrorReporter(send);
  const onError = (event: ErrorEvent) => {
    reportClientError(event.error ?? event.message);
  };
  const onRejection = (event: PromiseRejectionEvent) => {
    reportClientError(event.reason);
  };
  const onHide = () => active?.flush(true);
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') onHide();
  };
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  window.addEventListener('pagehide', onHide);
  document.addEventListener('visibilitychange', onVisibility);
  const timer = window.setInterval(() => active?.flush(), 10_000);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    window.removeEventListener('pagehide', onHide);
    document.removeEventListener('visibilitychange', onVisibility);
    active = undefined;
  };
}
