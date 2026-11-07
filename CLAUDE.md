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
- WhatsApp: WAHA (NOWEB engine) behind a `MessagingProvider` interface in `apps/bot` (to build).
- Deploy: one GCP Compute Engine VM, Docker Compose, Caddy.

## Design
Warm paper background `#faf8f3`, ink `#14231f`, brand teal `#0f766e`, amber accent `#f0a85c`, Inter. Real photography from the mobile app's onboarding assets. Mobile-first; no horizontal overflow at 390px.

## Working rules
1. Small commits. Run `pnpm typecheck`, `pnpm test` and `pnpm build` before committing.
2. Update the Status list in `docs/PLAN.md` at the end of each session.
3. If a requirement is ambiguous, pick the safest option, note it in `docs/PLAN.md`, and continue.
