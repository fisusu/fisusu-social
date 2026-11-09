# Fisusu Social (fisusu.social): Project Guide

Everything customers see says **Fisusu**. Esusu/Ajo/Adashe savings-group platform: members live in WhatsApp, admins get a web dashboard. Read `docs/PLAN.md` (plan and decisions) first.

## Principles
- **Ledger-only for M1:** we record and remind; we never hold members' money. Payments are confirmed by an admin.
- **AI proposes, admins confirm.** The model never records a payment, sends a message or changes money on its own; it returns structured proposals that code validates.
- **Honest copy:** no fake testimonials, stats, scarcity or urgency. Example data on the site is labelled as an example.
- **Members opt in** before being added or messaged; balances are sent privately, never in the group chat.
- Money is decimal strings/BigInt, never floats. Secrets only via env vars; never log phone numbers in bulk, tokens or payment details.

## Stack
- `apps/web`: Next.js 15 (App Router), React 19, Tailwind v4, Zod, Vitest. TypeScript strict.
- Core API: `fisusu/backend` (Laravel + Lighthouse GraphQL), separate repo.
- WhatsApp: `apps/bot` (Node, plain `http`, `node:sqlite`) talks to WAHA (NOWEB engine) behind a `MessagingProvider` interface. It replies, it does not message first; money talk is private only; see `apps/bot/README.md`. The backend contract is `src/backend.ts`: `HttpBackend` calls the API's token-protected `/bot/*` endpoints (`BOT_SERVICE_TOKEN`), which find the person by phone number and reuse the dashboard's rules; without the token the bot answers honestly that it cannot do payment commands.
- Deploy: one GCP Compute Engine VM, Docker Compose, Caddy (`deploy/`, runbook in `deploy/README.md`). Only 80/443 are public; WAHA and the backend are internal.

## Design
The public site follows the project skill `.claude/skills/frontend-design` (distinctive type, one clear idea, no generic AI look). Light and dark themes both ship: colours are tokens (`--c-*` in `globals.css`, exposed as Tailwind `paper/sand/line/ink/card/teal/brand/amber/danger/night/snow`); never hard-code hex or `bg-white` in components. `brand` is the filled-button teal (white text), `teal` is the accent for text, dots and borders (it brightens in dark mode), `night`/`snow` stay dark/light in both themes. Theme follows the system, with a manual override stored on the device (`data-theme` on `<html>`, set before paint). Brand light palette: warm paper `#faf8f3`, ink `#14231f`, teal `#0f766e`, amber `#f0a85c`. Type: Bricolage Grotesque (display) + Hanken Grotesk (body). Signature motif: **the circle**, a ring of dots (from the logo) showing who has paid and who receives this round. Real photography from the mobile app's onboarding assets. Mobile-first; no horizontal overflow at 390px. **The landing page is deliberately short** (modelled on getrensa.com): one headline, one photo, three short cards for how it works, three for trust, four FAQs, then the onboarding form. Add nothing without removing something. It has no calculator, chat mockups or pricing section; the old versions are in git history if one is ever wanted.

## Admin layout
The admin follows a fixed design spec (`docs/ADMIN-DESIGN.md`): tokens in `globals.css` under `.admin-ui`, components in `src/components/ui` (every one rendered at `/admin/ui-kit`), shell in `components/admin/shell.tsx`. Use the `type-*` classes and spec tokens only; no raw hex, no one-off font sizes. Sidebar is black with Overview, a collapsible Circle group (Payments, Members, Schedule), then Team, Settings and Security; the user row at the bottom holds appearance, the demo role switch and sign out. The "Demo / Live" pill and the banner show only on demo data. Pages use the Overview, Data table or Settings-with-rail templates. Teal means active, on, link or selected only. The dashboard is served at `app.fisusu.social` (Caddy sends `/admin` there); a member has a details page at `/admin/member?id=…` (no `[id]` folder: its chunk path 404s behind our proxy). Circle edits follow the backend: everything until the circle starts, then the money terms, schedule and size are locked (rule amendments are not built).

## Platform admin (started)
`/admin/platform` is for the platform owner only: bot status, pause/resume, restart, re-pair (QR), recent ALERT lines. Who may see it is `PLATFORM_ADMIN_EMAILS` on the API (not a user-grantable role). The browser never talks to the bot or WAHA: web → API (`PlatformBotStatus`, `PlatformBotAction`, `PlatformBotQr`, all checked server-side) → bot's `/internal/*` (service token, internal network) → WAHA. Only the last 4 digits of the paired number are shown. The Circles tab lists every circle (names and counts only, never contact details or payments). The Accounts tab masks email and phone and shows nothing about money; the Health tab runs cheap checks (API, database, bot, WhatsApp session, queue, scheduler, disk). The Activity tab is the audit log (`audit_log`, append-only; record new sensitive actions with `App\Support\AuditLog::record`, with small non-sensitive meta only). The Switches tab holds the owner's on/off switches (`App\Support\Switches`, table `platform_switches`; a missing row means on): check one with `Switches::on('key')` / `Switches::require('key', 'message')` where something new would start, add it to `Switches::DEFS`, and never let a switch cut off something already running. Still to build: TOTP second step, own subdomain. A group admin can message one member (`MessageMember`) only if that person wrote to the bot in the last 30 days and has not said STOP.

## Connected mode
`DATA_SOURCE=api` makes `/admin` read and write the real backend (`fisusu/backend`); otherwise it shows seeded demo data. The browser never calls the backend: `/api/auth/*` and `/api/gql` (server) hold the tokens in HttpOnly cookies and run only named operations from `src/lib/api/operations.ts`. The backend ledger is append-only (every change adds a row that points at the original), so always derive state with `lib/api/adapt.ts`; mutations take the **original** contribution id. In connected mode the demo's fake sign-in, 2FA, roles and step-up prompts are replaced by the backend session; Security and Team say plainly they are not connected yet. Seed a local backend with `scripts/seed-demo.mjs`.

## Onboarding capture
The landing page collects onboarding itself (`#start`): role, group details, who receives each round's money, name, WhatsApp number, language and an explicit opt-in. Stored by `/api/onboarding` as JSON lines (`ONBOARDING_FILE`); move to the backend database when it exists. Phone numbers are never logged.

## Working rules
1. Small commits. Run `pnpm typecheck`, `pnpm test` and `pnpm build` before committing.
2. Update the Status list in `docs/PLAN.md` at the end of each session.
3. If a requirement is ambiguous, pick the safest option, note it in `docs/PLAN.md`, and continue.
