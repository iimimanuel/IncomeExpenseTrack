import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { randomBytes } from 'node:crypto';
import { WebSocket, WebSocketServer } from 'ws';
import type { Pairing } from '../src/connection/protocol';

const local = (address?: string) =>
  ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address ?? '');
export function lanAddresses() {
  return [
    ...new Set(
      Object.entries(networkInterfaces())
        .sort(
          ([a], [b]) =>
            Number(/virtual|vEthernet|docker|wsl|vmware|vpn|tunnel|tailscale/i.test(a)) -
            Number(/virtual|vEthernet|docker|wsl|vmware|vpn|tunnel|tailscale/i.test(b)),
        )
        .flatMap(([, list]) =>
          (list ?? [])
            .filter(
              (a) =>
                a.family === 'IPv4' &&
                !a.internal &&
                /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
            )
            .map((a) => a.address),
        ),
    ),
  ];
}
export function createRelay({
  port = 5175,
  host = '0.0.0.0',
  origin = 'http://127.0.0.1:5174',
} = {}) {
  let session:
    | {
        pairing: Pairing;
        token: string;
        desktop?: WebSocket;
        phone?: WebSocket;
        timer: ReturnType<typeof setTimeout>;
      }
    | undefined;
  const sockets = new Set<WebSocket>();
  function end() {
    const current = session;
    session = undefined;
    if (current) {
      clearTimeout(current.timer);
      current.desktop?.close(1000, 'Session ended');
      current.phone?.close(1000, 'Session ended');
    }
  }
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // QR secrets are only available to the localhost desktop origin.
    if (
      !local(req.socket.remoteAddress) ||
      req.headers.origin !== origin ||
      !/^127\.0\.0\.1:\d+$/.test(req.headers.host ?? '')
    ) {
      res.writeHead(403).end();
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    if (req.url === '/session' && req.method === 'DELETE') {
      end();
      res.writeHead(204).end();
      return;
    }
    if (req.url !== '/session' || req.method !== 'POST') {
      res.writeHead(404).end();
      return;
    }
    end();
    const actualPort = (server.address() as { port: number }).port;
    const addresses = lanAddresses();
    const pairing: Pairing = {
      format: 'pocketsense-pair',
      version: 1,
      session: randomBytes(16).toString('hex'),
      key: randomBytes(32).toString('hex'),
      expires: Date.now() + 10 * 60_000,
      url: `ws://${addresses[0] ?? '127.0.0.1'}:${actualPort}/phone`,
    };
    const token = randomBytes(32).toString('hex');
    session = { pairing, token, timer: setTimeout(end, 10 * 60_000) };
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ pairing, token, addresses, port: actualPort }));
  });
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 36 * 1024 * 1024,
    perMessageDeflate: false,
  });
  server.on('upgrade', (req, socket, head) => {
    let url: URL;
    try {
      url = new URL(req.url ?? '/', 'http://localhost');
    } catch {
      socket.destroy();
      return;
    }
    const current = session;
    const isDesktop = url.pathname === '/desktop';
    const accepted =
      current &&
      url.searchParams.get('session') === current.pairing.session &&
      (isDesktop
        ? local(req.socket.remoteAddress) &&
          req.headers.origin === origin &&
          url.searchParams.get('token') === current.token &&
          !current.desktop
        : url.pathname === '/phone' &&
          (!req.headers.origin || req.headers.origin === `http://${req.headers.host}`) &&
          Date.now() < current.pairing.expires &&
          !current.phone &&
          current.desktop?.readyState === WebSocket.OPEN);
    if (!accepted || !current) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      sockets.add(ws);
      if (isDesktop) current.desktop = ws;
      else {
        current.phone = ws;
        clearTimeout(current.timer);
        current.timer = setTimeout(end, 60 * 60_000);
      }
      ws.on('error', () => ws.close());
      ws.on('message', (data, binary) => {
        if (binary) {
          ws.close(1003, 'Text messages required');
          return;
        }
        const peer = isDesktop ? current.phone : current.desktop;
        if (session !== current || peer?.readyState !== WebSocket.OPEN) {
          ws.close(1008, 'Peer unavailable');
          return;
        }
        if (peer.bufferedAmount > 40 * 1024 * 1024) {
          end();
          return;
        }
        peer.send(data.toString());
      });
      ws.on('close', () => {
        sockets.delete(ws);
        if (session === current) end();
      });
    });
  });
  const heartbeat = setInterval(() => {
    for (const ws of sockets) ws.ping();
  }, 25_000);
  heartbeat.unref();
  return {
    server,
    listen: () =>
      new Promise<number>((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.off('error', reject);
          resolve((server.address() as { port: number }).port);
        });
      }),
    close: () =>
      new Promise<void>((resolve) => {
        end();
        clearInterval(heartbeat);
        for (const ws of sockets) ws.terminate();
        wss.close();
        server.close(() => resolve());
      }),
  };
}
