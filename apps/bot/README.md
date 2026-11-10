# Fisusu WhatsApp bot

Listens to WhatsApp through [WAHA](https://waha.devlike.pro) (NOWEB engine) and keeps savings groups on track.

```bash
pnpm --filter @fisusu-social/bot test      # 60 tests, no WhatsApp needed
pnpm --filter @fisusu-social/bot dev       # needs the variables below and a running WAHA
```

## Telegram

A second channel in the same bot. The platform owner pastes the @BotFather token under Platform > Channels; the bot asks the API for it every minute (`/bot/config`) and long-polls Telegram, so nothing new is exposed to the internet. Telegram does not show a bot anyone's number, so a person first presses "Share my number" (only their own contact is accepted). After that every command works as on WhatsApp, with a button menu. Invite links look like `https://t.me/<bot>?start=JOIN_<code>`. Private chats only for now.

## How it behaves

- **Replies, never starts.** It answers people who message it. Private reminders only go to someone who has written to the bot in the last 30 days.
- **Connect a group:** a WhatsApp group admin adds the bot number and sends `/connect CODE` (the code is on the dashboard). The bot checks the sender really is a group admin.
- **Join:** members reply `YES` in the group. The bot records it and sends one summary later, not a reply to each person.
- **Privacy:** anything about money (`PAID`, `BALANCE`, `STATUS`) is answered in a private chat only. In the group the bot points to a private chat.
- **STOP:** one confirmation, then silence. `YES` brings someone back.
- **Safe sending:** seen, typing, a short pause, then the text. At most 4 messages an hour per person (10 per group). If WhatsApp limits new contacts (WAHA errors 463/475) private reminders pause for 6 hours and an `ALERT` is logged.
- **Safe receiving:** every webhook must carry a valid `X-Webhook-Hmac` (HMAC-SHA512 of the raw body) and a fresh timestamp, and each message id is acted on once.

## Configuration (environment)

| Variable | Meaning |
| --- | --- |
| `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION` | Where WAHA is and how to talk to it |
| `WEBHOOK_HMAC_KEY` | Same value as `WHATSAPP_HOOK_HMAC_KEY` on WAHA |
| `BOT_PHONE` | The bot's own number, digits with country code (used in `wa.me` links) |
| `BOT_DB_PATH` | SQLite file for the bot's memory (default `./data/bot.sqlite`) |
| `BACKEND_GRAPHQL_URL`, `BOT_SERVICE_TOKEN` | The backend connection. Its origin is where `/bot/*` lives; the token (24+ characters) must equal the API's `BOT_SERVICE_TOKEN` |
| `ALLOW_MEMORY_BACKEND=true` | Development only: answer from in-memory demo data |

With the backend connected (`HttpBackend`) the bot calls the API's `/bot/*` endpoints with the service token; the API finds the person by phone number and applies the dashboard's rules (only the receiver confirms; nothing is retried, so a payment is never recorded twice). Without it the bot says it cannot do payment commands yet. It never pretends.

What people can say, privately: `PAID`, `RECEIVED` (or `RECEIVED FROM <name>` when several are waiting), `BALANCE`, `TURN`, `NEXT`, `SCHEDULE`, `HISTORY`, `CIRCLE`, `STATUS`, `WHO PAID ME` (receiver only), `OWING` (names for the admin only), `RULES`, `AGREE`. In the group: `YES` (or `AGREE`) to join. Joining asks the admin for approval; the admin approves in the dashboard; the person then reads `RULES` and sends `AGREE`. `BANK <bank> <10-digit account> <account name>` saves where you want to be paid; `PAY` shows a payer the receiver's account for this round (never in a group, and the number is never echoed back in full). `VERIFY <6 digits>` proves a new phone number: in Settings the admin asks for a code, then sends it to the bot from the new phone (WhatsApp vouches for the sender, and the bot messages nobody first). Someone with no Fisusu account yet gets one made from their WhatsApp number (it cannot sign in until they set a password). WhatsApp can hide a number (`@lid`); then the bot cannot tell who is asking and says so.

## Layout

`src/bot.ts` (what to do with each message), `src/commands.ts` (reading text), `src/sender.ts` and `src/policy.ts` (when and how to send), `src/messaging/waha.ts` (the WAHA client), `src/webhook.ts` (signature and payload reading), `src/store.ts` (SQLite), `src/backend.ts` (the contract the backend must meet).

Uses Node's built-in `node:sqlite` (Node 22.13 or newer), which prints an "experimental" warning.
