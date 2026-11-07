# Fisusu (fisusu.social)

Run an Esusu / Ajo / Adashe savings group on WhatsApp, with an admin dashboard. Customer-facing name: **Fisusu**.

See `CLAUDE.md` for project rules and `docs/PLAN.md` for the plan and decisions.

## Local development

```bash
pnpm install
cp .env.example .env
pnpm dev        # landing page on http://localhost:3002
pnpm typecheck && pnpm test && pnpm build
```

## Layout

- `apps/web`: Next.js (App Router) + Tailwind v4. Landing page and, later, the admin dashboard.
- `docs/`: plan and decisions.
- The core API lives in `fisusu/backend` (Laravel + GraphQL). The WAHA bot service will live here under `apps/bot`.
