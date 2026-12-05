/* Mental: напоминания о занятиях (Web Push). Только показ уведомления и переход по клику. */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function parsePayload(event) {
  try {
    return event.data ? event.data.json() || {} : {};
  } catch {
    return {};
  }
}

function readPayload(event) {
  const data = parsePayload(event);
  const title =
    typeof data.title === 'string' && data.title ? data.title : 'Mental';
  const body = typeof data.body === 'string' ? data.body : '';
  let url = self.location.origin + '/';
  try {
    const parsed = new URL(String(data.url || ''), self.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:')
      url = parsed.href;
  } catch {
    /* оставляем главную */
  }
  return { title, body, url };
}

self.addEventListener('push', (event) => {
  const { title, body, url } = readPayload(event);
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/miki-192.png',
      badge: '/miki-192.png',
      tag: 'mental-study-reminder',
      data: { url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url =
    (event.notification.data && event.notification.data.url) ||
    self.location.origin + '/';
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      const open = windows.find(
        (client) => new URL(client.url).origin === new URL(url).origin,
      );
      if (open) {
        /* Не уводим открытую вкладку с места: ученик мог быть посреди занятия. */
        await open.focus();
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
