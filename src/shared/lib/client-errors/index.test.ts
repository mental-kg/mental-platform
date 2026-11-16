import { describe, expect, it, vi } from 'vitest';
import {
  type ClientErrorReport,
  cleanErrorText,
  createErrorReporter,
  installErrorReporting,
  reportClientError,
} from './index';
const report = {
  message: 'Page failed',
  stack: '',
  url: 'https://app.mental.kg/ort?secret=x#anchor',
  release: 'abcdef1',
  user_agent: 'browser',
  ts: '2026-11-16T00:00:00Z',
};
describe('client errors', () => {
  it('groups the same HTTP route across different resource pages', () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const reporter = createErrorReporter(send);
    for (const id of ['first', 'second']) {
      reporter.report({
        ...report,
        message: 'HTTP 500 POST /practice/attempts/:id/answers',
        url: `https://app.mental.kg/practice/${id}`,
      });
    }
    reporter.flush();
    expect(send).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          message: 'HTTP 500 POST /practice/attempts/:id/answers',
        }),
      ],
      false,
    );
  });
  it('deduplicates, sanitizes and flushes a keepalive batch', () => {
    const send = vi
      .fn<(errors: ClientErrorReport[], keepalive: boolean) => Promise<void>>()
      .mockResolvedValue(undefined);
    const reporter = createErrorReporter(send);
    const error = {
      ...report,
      message:
        'Contact test@example.invalid +996 (555) 123-456 token=private-value',
      stack: 'at https://app.mental.kg/a?token=private#hash',
    };
    reporter.report(error);
    reporter.report(error);
    reporter.flush(true);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          message: 'Contact [email] [phone] [secret]',
          url: 'https://app.mental.kg/ort',
          stack: 'at https://app.mental.kg/a',
        }),
      ],
      true,
    );
    reporter.flush();
    expect(send).toHaveBeenCalledTimes(1);
  });
  it('caps bursts to 20 per minute and resets deduplication in the next minute', () => {
    let now = 0;
    const send = vi
      .fn<(errors: ClientErrorReport[], keepalive: boolean) => Promise<void>>()
      .mockResolvedValue(undefined);
    const reporter = createErrorReporter(send, () => now);
    for (let i = 0; i < 30; i++)
      reporter.report({ ...report, message: `error ${String(i)}` });
    for (let i = 0; i < 5; i++) reporter.flush();
    expect(send).toHaveBeenCalledTimes(4);
    expect(send.mock.calls.every(([batch]) => batch.length === 5)).toBe(true);
    now = 60_000;
    reporter.report({ ...report, message: 'error 0' });
    reporter.flush();
    expect(send).toHaveBeenCalledTimes(5);
  });
  it('never installs or sends in tests/dev', () => {
    const send = vi.fn();
    installErrorReporting('abcdef1', send);
    reportClientError(new Error('test'));
    expect(send).not.toHaveBeenCalled();
  });
  it('drops transport failures without producing a reporting loop', async () => {
    const send = vi.fn().mockRejectedValue(new Error('offline'));
    const reporter = createErrorReporter(send);
    reporter.report(report);
    reporter.flush();
    await Promise.resolve();
    reporter.flush();
    expect(send).toHaveBeenCalledTimes(1);
  });
});

it.each([
  'Authorization: Bearer short-value',
  'Cookie: session=a; other=b',
  '"token":"short-value"',
  'access_token=short-value',
  'sessionid=short-value',
  'api_key=short-value',
])('redacts short secrets in %s', (value) => {
  const cleaned = cleanErrorText(value);
  expect(cleaned).not.toMatch(/short-value|session=a|other=b/);
  expect(cleaned).toContain('[secret]');
});
