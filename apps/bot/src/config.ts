import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().default(4100),
  WAHA_URL: z.string().url().default('http://waha:3000'),
  WAHA_API_KEY: z.string().min(1, 'WAHA_API_KEY is required'),
  WAHA_SESSION: z.string().min(1).default('default'),
  /** Same value as WHATSAPP_HOOK_HMAC_KEY on the WAHA container. */
  WEBHOOK_HMAC_KEY: z.string().min(16, 'WEBHOOK_HMAC_KEY must be at least 16 characters'),
  /** The bot's own WhatsApp number, digits only with country code. Used for wa.me links. */
  BOT_PHONE: z.string().regex(/^[0-9]{8,15}$/, 'BOT_PHONE must be digits with country code, e.g. 2348012345678'),
  BOT_DB_PATH: z.string().default('./data/bot.sqlite'),
  /** Pause before a reply, to look like a person typing (ms). */
  REPLY_DELAY_MIN_MS: z.coerce.number().int().min(0).default(1500),
  REPLY_DELAY_MAX_MS: z.coerce.number().int().min(0).default(4500),
  /** A person is sent at most this many messages per hour. */
  MAX_PER_CHAT_PER_HOUR: z.coerce.number().int().min(1).default(4),
  /** Answers to something the person just sent are not unprompted messages, so they get a higher ceiling. */
  MAX_REPLIES_PER_CHAT_PER_HOUR: z.coerce.number().int().min(1).default(30),
  /** Groups get a higher ceiling because one message reaches everyone. */
  MAX_PER_GROUP_PER_HOUR: z.coerce.number().int().min(1).default(10),
  /** Only message people privately for reminders if they wrote to the bot within this many days. */
  REMINDER_WINDOW_DAYS: z.coerce.number().int().min(1).default(30),
  /** Quiet period after "YES" messages before one summary goes to the group (ms). */
  DIGEST_QUIET_MS: z.coerce.number().int().min(0).default(20_000),
  /** Backend connection. Without these the bot only handles WhatsApp-side commands. */
  BACKEND_GRAPHQL_URL: z.string().url().optional(),
  BOT_SERVICE_TOKEN: z.string().min(24, 'BOT_SERVICE_TOKEN must be at least 24 characters').optional(),
  /** Development only: answer from in-memory data instead of the backend. */
  ALLOW_MEMORY_BACKEND: z.enum(['true', 'false']).default('false'),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.') || 'env'}: ${i.message}`);
    throw new Error(`Invalid bot configuration:\n${lines.join('\n')}`);
  }
  return parsed.data;
}
