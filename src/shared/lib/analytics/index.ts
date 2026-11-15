import { z } from 'zod';
import { request } from '@/shared/api';
import { env } from '@/shared/config';
import { propertyNames, type EventName, type EventProps } from './events';
import { createEventQueue } from './queue';
import { createVisitorId } from './visitor-id';

const receipt = z.object({ accepted: z.number().int().nonnegative() });
const visitorId = createVisitorId(() => localStorage);

const queue = createEventQueue((events, keepalive) =>
  request('/analytics/events', receipt, {
    method: 'POST',
    baseUrl: env.authApiUrl,
    requestedWith: false,
    keepalive,
    signal: new AbortController().signal,
    body: { visitor_id: visitorId(), source: 'platform', events },
  }),
);

if (typeof document !== 'undefined' && import.meta.env.MODE !== 'test') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') queue.flush(true);
  });
}

export function track(name: EventName, props?: EventProps, value?: number) {
  if (typeof document === 'undefined' || import.meta.env.MODE === 'test')
    return;
  const safeProps: EventProps = {};
  if (props) {
    for (const key of propertyNames) {
      const entry = props[key];
      if (entry) safeProps[key] = entry.slice(0, 200);
    }
  }
  queue.enqueue({
    name,
    ...(Object.keys(safeProps).length ? { props: safeProps } : {}),
    ...(typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= 1e9
      ? { value }
      : {}),
  });
}
