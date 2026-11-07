/**
 * Makes sure the WhatsApp session exists and is started, then tells you what to do next.
 *   pnpm --filter @fisusu-social/bot waha:session
 * Webhooks are set globally on the WAHA container (WHATSAPP_HOOK_URL), so the session needs no webhook config.
 */
import { loadConfig } from '../config.js';

const cfg = loadConfig();
const headers = { 'x-api-key': cfg.WAHA_API_KEY, accept: 'application/json', 'content-type': 'application/json' };
const base = cfg.WAHA_URL.replace(/\/$/, '');

async function main() {
  const name = encodeURIComponent(cfg.WAHA_SESSION);
  let res = await fetch(`${base}/api/sessions/${name}`, { headers });
  if (res.status === 404) {
    console.log(`Creating session "${cfg.WAHA_SESSION}"…`);
    res = await fetch(`${base}/api/sessions`, { method: 'POST', headers, body: JSON.stringify({ name: cfg.WAHA_SESSION }) });
  }
  if (!res.ok) throw new Error(`WAHA answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  let s = (await res.json()) as { status?: string };
  if (s.status === 'STOPPED') {
    await fetch(`${base}/api/sessions/${name}/start`, { method: 'POST', headers });
    s = { status: 'STARTING' };
  }
  console.log(`Session "${cfg.WAHA_SESSION}" is ${s.status}.`);
  if (s.status === 'SCAN_QR_CODE' || s.status === 'STARTING') {
    console.log('\nPair the bot number: open the WAHA dashboard through an SSH tunnel (see deploy/README.md),');
    console.log('scan the QR code with WhatsApp > Linked devices on the bot phone, then run this command again.');
  } else if (s.status === 'WORKING') {
    console.log('Connected. Add the bot number to a WhatsApp group and send /connect with your circle code.');
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
