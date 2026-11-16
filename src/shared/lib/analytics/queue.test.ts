import { afterEach, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createEventQueue } from './queue';
import { createVisitorId } from './visitor-id';
import type { AnalyticsEvent } from './events';

const event: AnalyticsEvent = {
  name: 'page_view',
  props: { path: '/premium' },
};

afterEach(() => {
  vi.useRealTimers();
});

it('sends batches of 20 immediately and clears the rest after five seconds', () => {
  vi.useFakeTimers();
  const send = vi.fn().mockResolvedValue(undefined);
  const queue = createEventQueue(send);
  for (let index = 0; index < 19; index++) queue.enqueue(event);
  expect(send).not.toHaveBeenCalled();
  queue.enqueue(event);
  expect(send).toHaveBeenCalledWith(
    Array<AnalyticsEvent>(20).fill(event),
    false,
  );
  queue.enqueue(event);
  vi.advanceTimersByTime(4999);
  expect(send).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  expect(send).toHaveBeenLastCalledWith([event], false);
  queue.flush();
  expect(send).toHaveBeenCalledTimes(2);
});

it('sends a hidden-page flush with keepalive and accepts subsequent events after a failed request', async () => {
  vi.useFakeTimers();
  const send = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue(undefined);
  const queue = createEventQueue(send);
  queue.enqueue(event);
  queue.flush(true);
  await Promise.resolve();
  expect(send).toHaveBeenCalledWith([event], true);
  queue.enqueue(event);
  vi.advanceTimersByTime(5000);
  expect(send).toHaveBeenLastCalledWith([event], false);
});

it('retains a valid visitor ID when Web Storage is unavailable or denied', () => {
  const visitor = createVisitorId(() => {
    throw new Error('storage denied');
  });
  const first = visitor();
  expect(z.uuid().parse(first)).toBe(first);
  expect(visitor()).toBe(first);
});
