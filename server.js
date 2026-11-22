const express = require('express');
const { createServer } = require('http');
const path = require('path');
const { uvPath } = require('@titaniumnetwork-dev/ultraviolet');
const { baremuxPath } = require('@mercuryworkshop/bare-mux/node');
const epoxyPath = path.dirname(require.resolve('@mercuryworkshop/epoxy-transport'));
const wisp = require('wisp-server-node');

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3000;
const publicPath = path.join(__dirname, 'public');

app.get('/uv/sw.js', (req, res, next) => {
  res.setHeader('Service-Worker-Allowed', '/service/');
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(publicPath, 'uv', 'sw.js'), (error) => {
    if (error) next(error);
  });
});

app.use('/public', express.static(publicPath));
app.use(express.static(publicPath));
app.use('/uv', express.static(uvPath));
app.use('/baremux', express.static(baremuxPath));
app.use('/epoxy', express.static(epoxyPath));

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
  console.log(`  - Ultraviolet: /uv/`);
  console.log(`  - Bare-Mux: /baremux/`);
  console.log(`  - Wisp WebSocket: /wisp/`);
});