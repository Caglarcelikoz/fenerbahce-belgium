// Opens the card when there is no connection. Holds no status: that can only be checked online.
const SECONDS = 8;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.mode !== 'navigate' || !/^\/[a-z]{2}\/uyem(\/kart)?$/.test(new URL(request.url).pathname)) return;
  event.respondWith(open(request));
});

async function open(request) {
  const online = fetch(request);
  const late = new Promise((_, stop) => setTimeout(stop, SECONDS * 1000));
  try {
    return await Promise.race([online, late]);
  } catch {
    const card = await caches.match('/card', { cacheName: 'card' });
    return card ?? online;
  }
}
