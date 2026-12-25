const CACHE_NAME = 'ntrip-static-v650';
const STATIC_ASSETS = [
  '/manifest.webmanifest',
  '/icon.svg',
  '/favicon.ico',
  '/favicon-32x32.png',
  '/offline.html',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/brand-avatar.png',
];

const SENSITIVE_PATH_PREFIXES = [
  '/api/',
  '/admin',
  '/profile',
  '/checkout',
  '/service-checkout',
  '/cart',
  '/trips',
  '/bookings',
  '/my-bookings',
  '/my-tickets',
  '/my-rentals',
  '/my-transfers',
  '/my-appointments',
  '/my-reservations',
  '/my-food-orders',
  '/my-activities',
  '/service-bookings',
  '/trip-wallet',
  '/pass',
  '/vouchers',
  '/rewards',
  '/affiliate',
  '/creator',
  '/notifications',
  '/messages',
  '/support',
  '/diagnostics',
];

function isSensitivePath(pathname) {
  const withoutLocale = pathname.replace(/^\/(vi|en|zh|ja)(?=\/|$)/, '') || '/';
  return SENSITIVE_PATH_PREFIXES.some(
    (prefix) =>
      pathname.startsWith(prefix) ||
      withoutLocale === prefix ||
      withoutLocale.startsWith(`${prefix}/`)
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('ntrip-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Never queue or simulate offline mutations (payments, bookings, cancellations)
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (isSensitivePath(url.pathname)) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/offline.html'))
    );
    return;
  }

  if (STATIC_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
