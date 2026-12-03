const express = require('express');
const { createServer } = require('http');
const path = require('path');
const { scramjetPath } = require('@mercuryworkshop/scramjet/path');
const { controllerPath } = require('@mercuryworkshop/scramjet-controller/path');
const epoxyPath = path.dirname(require.resolve('@mercuryworkshop/epoxy-transport'));
const { server: wisp } = require('@mercuryworkshop/wisp-js/server');

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3000;
const publicPath = path.join(__dirname, 'public');

app.get('/sw.js', (req, res, next) => {
  res.setHeader('Service-Worker-Allowed', '/');
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(publicPath, 'sw.js'), (error) => {
    if (error) next(error);
  });
});

app.get('/', (req, res, next) => {
  const destination = req.query.goto;
  if (destination === undefined) return next();
  if (typeof destination !== 'string') {
    return res.status(400).type('text').send('A single HTTP or HTTPS destination is required.');
  }

  let url;
  try {
    url = new URL(destination);
  } catch {
    return res.status(400).type('text').send('The requested destination is not a valid URL.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    return res.status(400).type('text').send('Only HTTP and HTTPS destinations are supported.');
  }
  res.setHeader('Cache-Control', 'no-store');
  return next();
});

app.use('/public', express.static(publicPath));
app.use(express.static(publicPath));
app.use('/scramjet', express.static(scramjetPath));
app.use('/controller', express.static(controllerPath));
app.use('/epoxy', express.static(epoxyPath));

app.get(/^\/(?:-\/sj|~\/sj)(?:\/.*)?$/, (req, res) => {
  const routePrefix = /^\/(?:-\/sj|~\/sj)\//;
  const rawTarget = req.path.replace(routePrefix, '');
  let targetUrl;
  try {
    targetUrl = new URL(decodeURIComponent(rawTarget));
  } catch {
    targetUrl = null;
  }

  if (targetUrl && ['http:', 'https:'].includes(targetUrl.protocol)
    && req.get('sec-fetch-dest') === 'document') {
    return res.redirect(302, `/?goto=${encodeURIComponent(targetUrl.href)}`);
  }

  return res.status(503).type('html').send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Voltex proxy is not ready</title>
<body>
  <h1>Voltex proxy is not ready</h1>
  <p>This Scramjet URL reached the server directly without an active Voltex page to handle it. Open Voltex from its home page and retry the destination.</p>
  <p><a href="/">Return to Voltex Light</a></p>
</body>
</html>`);
});

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'voltex-light' });
});

server.on('upgrade', (req, socket, head) => {
  let pathname;
  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch (error) {
    console.error(`Invalid WebSocket upgrade URL "${req.url}":`, error);
    socket.destroy();
    return;
  }

  if (pathname !== '/wisp/') {
    socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    return;
  }

  req.url = pathname;
  Promise.resolve(wisp.routeRequest(req, socket, head)).catch((error) => {
    console.error(`Wisp upgrade failed for ${req.url}:`, error);
    socket.destroy();
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Voltex Light running on http://localhost:${PORT}`);
  console.log(`  - Static files: /public`);
  console.log(`  - Scramjet: /scramjet/`);
  console.log(`  - Scramjet controller: /controller/`);
  console.log(`  - Epoxy transport: /epoxy/`);
  console.log(`  - Wisp WebSocket: /wisp/`);
});