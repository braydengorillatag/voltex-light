/*global UVServiceWorker, __uv$config*/
importScripts('/uv/uv.bundle.js');
importScripts('/uv/uv.config.js');
importScripts(__uv$config.sw || '/uv/uv.sw.js');

const uv = new UVServiceWorker();
const bareFetch = uv.bareClient.fetch.bind(uv.bareClient);

uv.bareClient.fetch = async (url, options = {}) => {
    const response = await bareFetch(url, {
        ...options,
        headers: Array.from(new Headers(options.headers || {}).entries()),
    });

    if (Array.isArray(response.rawHeaders)) {
        const headers = Object.create(null);
        // Keep separate Set-Cookie fields; Headers.entries() coalesces them.
        for (const [name, value] of response.rawHeaders) {
            const key = name.toLowerCase();
            if (key === 'set-cookie') {
                (headers[key] ||= []).push(value);
            } else if (headers[key] === undefined) {
                headers[key] = value;
            } else {
                headers[key] = `${headers[key]}, ${value}`;
            }
        }
        response.rawHeaders = headers;
    }
    return response;
};

async function handleRequest(event) {
    if (uv.route(event)) {
      return uv.fetch(event);
    }
    return fetch(event.request);
}

self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', (event) => {
    event.respondWith(handleRequest(event));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});