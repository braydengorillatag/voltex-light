importScripts('/controller/controller.sw.js');

function unavailableResponse() {
  return new Response(
    '<!doctype html><meta charset="utf-8"><title>Voltex proxy unavailable</title>'
      + '<h1>Voltex proxy unavailable</h1>'
      + '<p>This Scramjet route has no active Voltex frame. Return home and open the destination again.</p>'
      + '<a href="/">Return to Voltex Light</a>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  const isScramjetRoute = url.origin === self.location.origin
    && /^\/(?:-\/sj|~\/sj)\//.test(url.pathname);
  if (!isScramjetRoute) return;

  event.respondWith((async () => {
    try {
      if (self.$scramjetController.shouldRoute(event)) {
        return await self.$scramjetController.route(event);
      }
    } catch (error) {
      console.error('Scramjet route failed:', error);
    }
    return unavailableResponse();
  })());
});

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
