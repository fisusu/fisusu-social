import { createServer, type IncomingMessage, type Server } from 'node:http';
import { bearerMatches, type AdminApi } from './admin.js';
import type { Bot } from './bot.js';
import { parseEnvelope, timestampFresh, verifyHmac } from './webhook.js';

const MAX_BODY = 7_000_000; // room for one proof-of-payment picture on the internal route

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export function createWebhookServer(opts: { bot: Bot; hmacKey: string; status: () => Promise<{ status: string }>; admin?: AdminApi; adminToken?: string; now?: () => number; log?: (l: string) => void }): Server {
  const now = opts.now ?? Date.now;
  const log = opts.log ?? ((l) => console.log(l));
  // One at a time, in arrival order, so a person's messages are handled in the order they were sent.
  let chain: Promise<void> = Promise.resolve();

  return createServer(async (req, res) => {
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method === 'GET' && req.url === '/health') {
        const w = await opts.status().catch(() => ({ status: 'UNREACHABLE' }));
        return send(w.status === 'WORKING' ? 200 : 503, { ok: w.status === 'WORKING', whatsapp: w.status, bot: opts.bot.sessionStatus });
      }
      if (req.method === 'POST' && req.url === '/webhook') {
        const raw = await readBody(req);
        const hmac = req.headers['x-webhook-hmac'];
        const ts = req.headers['x-webhook-timestamp'];
        if (!verifyHmac(raw, Array.isArray(hmac) ? hmac[0] : hmac, opts.hmacKey)) return send(401, { error: 'bad signature' });
        if (!timestampFresh(Array.isArray(ts) ? ts[0] : ts, now())) return send(401, { error: 'stale' });
        let json: unknown;
        try {
          json = JSON.parse(raw.toString('utf8'));
        } catch {
          return send(400, { error: 'bad json' });
        }
        const env = parseEnvelope(json);
        if (!env) return send(400, { error: 'unrecognised' });
        chain = chain.then(() => opts.bot.handle(env)).catch((e) => log(`ERROR webhook: ${e instanceof Error ? e.message : String(e)}`));
        return send(200, { ok: true }); // answer at once; WAHA retries on slow or failed responses
      }
      if (req.url?.startsWith('/internal/')) {
        // Only the Fisusu API calls these, with the shared service token. Nothing here is reachable from the internet.
        if (!opts.admin || !bearerMatches(req.headers.authorization, opts.adminToken)) return send(401, { error: 'unauthorized' });
        const path = req.url.split('?')[0]!;
        if (req.method === 'GET' && path === '/internal/status') return send(200, await opts.admin.status());
        if (req.method === 'GET' && path === '/internal/qr') return send(200, await opts.admin.qr());
        if (req.method === 'POST') {
          let body: Record<string, unknown> = {};
          try {
            const raw = await readBody(req);
            body = raw.length ? (JSON.parse(raw.toString('utf8')) as Record<string, unknown>) : {};
          } catch {
            return send(400, { error: 'bad json' });
          }
          if (path === '/internal/action') return send(200, await opts.admin.action(String(body.action ?? '')));
          if (path === '/internal/pairing-code') return send(200, await opts.admin.pairingCode(String(body.phone ?? '')));
          if (path === '/internal/unlink') return send(200, opts.admin.unlink(String(body.wa_group_id ?? '')));
          if (path === '/internal/send-image') return send(200, await opts.admin.sendImage(String(body.phone ?? ''), String(body.caption ?? ''), String(body.mimetype ?? ''), String(body.data ?? '')));
          if (path === '/internal/send') return send(200, opts.admin.send(String(body.phone ?? ''), String(body.text ?? ''), body.kind === 'notice' ? 'notice' : 'reminder'));
        }
      }
      return send(404, { error: 'not found' });
    } catch (e) {
      log(`ERROR request: ${e instanceof Error ? e.message : String(e)}`);
      return send(500, { error: 'server error' });
    }
  });
}
