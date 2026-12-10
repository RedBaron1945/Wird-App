/**
 * عامل الخدمة الخاص بإشعارات الويب الفورية (Web Push Notifications / FCM).
 * يستقبل رسائل الدفع في الخلفية حتى عند إغلاق التطبيق بالكامل، ويعرضها بإيقونة «ورد» ويفتح التطبيق عند النقر.
 */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = {
        notification: {
          title: 'ورد',
          body: event.data.text(),
        },
      };
    }
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title =
    (typeof notif.title === 'string' && notif.title.trim()) ||
    (typeof data.title === 'string' && data.title.trim()) ||
    'إشعار جديد من ورد';
  const body =
    (typeof notif.body === 'string' && notif.body.trim()) ||
    (typeof data.body === 'string' && data.body.trim()) ||
    'لديك تحديث جديد في تطبيق ورد.';
  const rawUrl =
    (typeof data.url === 'string' && data.url) ||
    (payload.fcmOptions &&
      typeof payload.fcmOptions.link === 'string' &&
      payload.fcmOptions.link) ||
    '/';
  const targetUrl =
    typeof rawUrl === 'string' &&
    (rawUrl.startsWith('/') || rawUrl.startsWith(self.location.origin))
      ? rawUrl
      : '/';

  const tag =
    (typeof data.tag === 'string' && data.tag.trim()) ||
    (typeof notif.tag === 'string' && notif.tag.trim()) ||
    `wird-push-${Date.now()}`;

  const options = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/favicon-64x64.png',
    dir: 'rtl',
    lang: 'ar',
    tag,
    renotify: false,
    data: {
      url: targetUrl,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl =
    (event.notification.data && event.notification.data.url) || '/';
  const safeUrl =
    typeof rawUrl === 'string' &&
    (rawUrl.startsWith('/') || rawUrl.startsWith(self.location.origin))
      ? rawUrl
      : '/';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(safeUrl);
        }
        return undefined;
      })
  );
});
