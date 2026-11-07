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
Follow the project skill `.claude/skills/frontend-design` (distinctive type, one clear idea, no generic AI look). Brand tokens stay fixed: warm paper `#faf8f3`, ink `#14231f`, teal `#0f766e`, amber `#f0a85c`. Type: Bricolage Grotesque (display) + Hanken Grotesk (body). Signature motif: **the circle**, a ring of dots (from the logo) showing who has paid and who receives this round. Real photography from the mobile app's onboarding assets. Mobile-first; no horizontal overflow at 390px. Layout cues from payd.money: plain hero with an example "payment received" card, in/out lists, a calculator, a safety section.

## Onboarding capture
The landing page collects onboarding itself (`#start`): role, group details, who receives each round's money, name, WhatsApp number, language and an explicit opt-in. Stored by `/api/onboarding` as JSON lines (`ONBOARDING_FILE`); move to the backend database when it exists. Phone numbers are never logged.

## Working rules
1. Small commits. Run `pnpm typecheck`, `pnpm test` and `pnpm build` before committing.
2. Update the Status list in `docs/PLAN.md` at the end of each session.
3. If a requirement is ambiguous, pick the safest option, note it in `docs/PLAN.md`, and continue.
