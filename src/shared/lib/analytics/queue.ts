import type { AnalyticsEvent } from './events';

type Send = (events: AnalyticsEvent[], keepalive: boolean) => Promise<unknown>;

export function createEventQueue(send: Send) {
  let pending: AnalyticsEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  function flush(keepalive = false) {
    clearTimeout(timer);
    timer = undefined;
    if (pending.length === 0) return;
    const batch = pending;
    pending = [];
    void send(batch, keepalive).catch(() => undefined);
  }

  function enqueue(event: AnalyticsEvent) {
    pending.push(event);
    if (pending.length === 20) flush();
    else timer ??= setTimeout(flush, 5_000);
  }

  return { enqueue, flush };
}
