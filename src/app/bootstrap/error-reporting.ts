import { z } from 'zod';
import { request } from '@/shared/api';
import { installErrorReporting } from '@/shared/lib/client-errors';

declare const __BUILD_SHA__: string;
const acceptedSchema = z.object({ accepted: z.number().int().nonnegative() });
let visitorId: string | undefined;
function getVisitorId() {
  if (visitorId) return visitorId;
  const key = 'mental:client-errors:visitor';
  try {
    const saved = sessionStorage.getItem(key);
    visitorId =
      saved && z.uuid().safeParse(saved).success ? saved : crypto.randomUUID();
    sessionStorage.setItem(key, visitorId);
  } catch {
    visitorId = crypto.randomUUID();
  }
  return visitorId;
}
export function startErrorReporting() {
  return installErrorReporting(__BUILD_SHA__, (errors, keepalive) =>
    request('/client-errors', acceptedSchema, {
      method: 'POST',
      body: { visitor_id: getVisitorId(), errors },
      keepalive,
      timeoutMs: 5000,
    }),
  );
}
