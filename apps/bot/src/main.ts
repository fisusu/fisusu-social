import { AdminApi, AlertLog } from './admin.js';
import { HttpBackend, MemoryBackend, UnavailableBackend, type BackendPort } from './backend.js';
import { Bot } from './bot.js';
import { loadConfig } from './config.js';
import { RouterProvider } from './messaging/router.js';
import { TelegramGateway } from './messaging/telegram.js';
import { WahaProvider } from './messaging/waha.js';
import { Sender } from './sender.js';
import { createWebhookServer } from './server.js';
import { Store } from './store.js';
import { TelegramChannel } from './telegram-channel.js';

const cfg = loadConfig();
const store = new Store(cfg.BOT_DB_PATH);
const waha = new WahaProvider(cfg.WAHA_URL, cfg.WAHA_API_KEY, cfg.WAHA_SESSION);
const telegram = new TelegramGateway((chatId) => !!store.person(chatId)?.phone);
// One sender for both apps: each message goes back through the app its chat lives in.
const provider = new RouterProvider(waha, telegram);
const alerts = new AlertLog();
const log = (line: string) => {
  console.log(line);
  alerts.record(line);
};
const sender = new Sender(store, provider, cfg, undefined, log);

let backend: BackendPort = new UnavailableBackend();
if (cfg.BACKEND_GRAPHQL_URL && cfg.BOT_SERVICE_TOKEN) {
  backend = new HttpBackend(new URL(cfg.BACKEND_GRAPHQL_URL).origin, cfg.BOT_SERVICE_TOKEN);
  console.log(`backend connected: ${new URL(cfg.BACKEND_GRAPHQL_URL).origin}`);
} else if (cfg.ALLOW_MEMORY_BACKEND === 'true' && cfg.NODE_ENV !== 'production') {
  backend = new MemoryBackend();
  console.warn('WARNING no backend: answers come from in-memory demo data (development only)');
} else {
  console.warn('NOTICE no backend connected: the bot handles WhatsApp-side commands (connect, YES, STOP) and says it cannot do payment commands yet');
}

const bot = new Bot({ store, provider, backend, sender, cfg, log });
const admin = new AdminApi({ store, sender, gateway: waha, telegram, cfg, alerts, botStatus: () => bot.sessionStatus });
const server = createWebhookServer({ bot, hmacKey: cfg.WEBHOOK_HMAC_KEY, status: () => provider.status(), admin, adminToken: cfg.BOT_SERVICE_TOKEN, log });
server.listen(cfg.PORT, () => console.log(`fisusu bot listening on :${cfg.PORT}`));

// Telegram: ask the API which bot to run (the owner sets it in the dashboard), then listen.
const telegramChannel = new TelegramChannel({ gateway: telegram, bot, store, sender, backend, log });
void telegramChannel.refreshConfig().catch(() => undefined);
const telegramConfig = setInterval(() => void telegramChannel.refreshConfig().catch(() => undefined), 60_000);
void telegramChannel.run();

const ticker = setInterval(() => void bot.tick().catch((e) => console.error('tick failed', e)), 2000);
const janitor = setInterval(() => store.purge(Date.now()), 6 * 3_600_000);

const stop = () => {
  clearInterval(ticker);
  clearInterval(janitor);
  clearInterval(telegramConfig);
  telegramChannel.stop();
  server.close(() => {
    store.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
