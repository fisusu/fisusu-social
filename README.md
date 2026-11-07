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

## Connected mode (the admin on the real backend)

By default `/admin` shows demo data. To use the real backend (`fisusu/backend`, Laravel + GraphQL):

```bash
# 1. Backend (branch feat/receiver-confirms-and-wallet-flag until it is merged). Needs PHP 8.4.
cd ../backend && composer install && cp .env.example .env && php artisan key:generate
touch database/database.sqlite && php artisan migrate && php artisan serve --port=4000

# 2. A realistic circle to look at (safe to run twice)
cd ../fisusu-social && node scripts/seed-demo.mjs

# 3. The web app
DATA_SOURCE=api BACKEND_GRAPHQL_URL=http://127.0.0.1:4000/graphql pnpm dev
```

Sign in at `/admin` as `ada@example.com` (admin), `folake@example.com` (receives round 1) or
`amaka@example.com` (member), all with `password123`.

How it is wired: the browser only talks to this app. `/api/auth/*` signs in against the backend and keeps the
tokens in HttpOnly cookies; `/api/gql` runs a fixed list of named operations (`src/lib/api/operations.ts`) as the
signed-in person, so the browser can never send an arbitrary query. `src/lib/api/adapt.ts` turns the backend's
append-only contribution rows into the dashboard's model (the newest row per member and cycle is the truth).
