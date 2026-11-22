importScripts('/controller/controller.sw.js');

self.addEventListener('fetch', (event) => {
  if (self.$scramjetController.shouldRoute(event)) {
    event.respondWith(self.$scramjetController.route(event));
    return;
  }

  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && /^\/(?:-\/sj|~\/sj)\//.test(url.pathname)) {
    event.respondWith(new Response(
      'This Scramjet route has no active frame. Return to Voltex Light and open the destination again.',
      { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
    ));
  }
});
