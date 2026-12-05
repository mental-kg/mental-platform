import { urlBase64ToUint8Array, serviceWorkerPath } from './push';

export class PushPermissionError extends Error {
  constructor() {
    super('push-permission-denied');
    this.name = 'PushPermissionError';
  }
}

async function registration() {
  const base = import.meta.env.BASE_URL;
  await navigator.serviceWorker.register(`${base}${serviceWorkerPath}`, {
    scope: base,
  });
  return navigator.serviceWorker.ready;
}

/** Subscription of this browser, or null. Never prompts. */
export async function currentPushSubscription() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window))
    return null;
  const found = await navigator.serviceWorker.getRegistration(
    import.meta.env.BASE_URL,
  );
  return found ? found.pushManager.getSubscription() : null;
}

/** Must run straight from a click: asks permission, registers the worker, subscribes. */
export async function subscribeThisBrowser(vapidPublicKey: string) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new PushPermissionError();
  const ready = await registration();
  const existing = await ready.pushManager.getSubscription();
  return (
    existing ??
    (await ready.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    }))
  );
}
