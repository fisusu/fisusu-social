# Fisusu (fisusu.social): Product & Build Plan

Status: original draft below; the **Decisions** section at the end overrides it.

## 1. What we are building

A platform that lets an Esusu/Ajo/Adashe **group admin** (the organiser, "alaga") run a savings group
without notebooks and chasing people on WhatsApp. Members mostly live in **WhatsApp**; the admin gets
a **web dashboard** and can also run day-to-day tasks from WhatsApp. **AI** reads messy human messages
and proposes actions; **deterministic code** moves and records money.

Group types to support (one engine, different rules):

| Type | How it works |
|---|---|
| Rotating (classic Esusu/Ajo) | N members each pay X per cycle; each cycle one member receives the pot. |
| Contribution / thrift | Members pay in; admin pays out on a date or on request (e.g. end of year). |
| Target savings | Group or member saves toward a goal (Detty December, a trip, school fees). |
| Daily/weekly collector (Ajo agent) | One agent collects small amounts from many people, keeps a ledger. |

Start with **rotating** and **contribution**; they share ~90% of the model.

## 2. Principles (carried over from the travel product)

- **Never lose a record.** The ledger is append-only and double-entry; balances are derived, never edited.
- **Trust is the product.** Every member can ask "what's my balance / who has collected / when is my turn" and get the same answer the admin sees.
- **The model never touches money.** AI turns text/photos into a *proposed action*; code validates it; an admin (or the member, for their own data) confirms. Same pattern as `POST /v1/ai/trip-search`.
- **Money is decimal strings** (`packages/contracts/src/decimal.ts`), never floats.
- **Webhooks are triggers**, always re-verify with the payment provider. Idempotency keys on every payout.
- **Calm, no dark patterns.** Reminders are polite and capped; members can mute.

## 3. The big decision: who holds the money?

Pooling other people's cash is a **regulated activity** in Nigeria (CBN rules on deposit-taking / payment
service providers; other markets differ). We must not accidentally become an unlicensed bank. Options:

1. **Ledger-only (recommended for MVP).** Money moves bank-to-bank as it does today; we record, remind and
   reconcile. Admin marks payments received (or uploads transfer receipts that AI reads). Lowest risk, fastest to launch.
2. **Licensed partner holds the money (recommended for v1).** Each group gets a dedicated/virtual account at a
   licensed partner (Paystack/Flutterwave virtual accounts, or a wallet/BaaS partner). We never touch funds; we
   orchestrate and reconcile via webhooks, and payouts go to the recipient's verified bank account.
3. **We hold funds (not recommended).** Needs our own licence. Out of scope.

**Action:** get a Nigerian fintech lawyer's opinion before any phase that collects money (M2). Also NDPR/NDPC
registration for member data.

## 4. Roles

- **Platform staff** — existing `/admin` (OWNER, OPS, FINANCE, SUPPORT). Add permissions: `esusu.groups.read`, `esusu.payouts.approve`, `esusu.disputes`, etc.
- **Group admin** — creates/runs groups; may have **co-admins** (treasurer). Signs in with the existing email-code / Google auth, or a WhatsApp one-time code.
- **Member** — identified by **phone number** (WhatsApp). Account is created on first contact; no password.

## 5. WhatsApp bot

- **Channel:** WhatsApp Business **Cloud API** (Meta) or a BSP (Termii, 360dialog, Twilio) behind a `MessagingProvider` interface in `packages/providers`, like `EmailProvider`. Inbound webhook → raw payload stored → BullMQ job → handler. Signature verified on raw body.
- **Rules to design around:**
  - Outbound messages outside the 24-hour customer window must be **pre-approved templates** (contribution reminder, payment received, payout scheduled, turn announcement). Budget for per-message fees.
  - **Explicit opt-in** per member, recorded (`consents` table) with an easy "STOP".
  - Assume **1:1 chats**, not WhatsApp group chats (Cloud API group support is limited; verify before relying on it). The "group" lives in our system; the admin can still paste group announcements, and we send each member their own message.
  - Use interactive buttons/lists ("Paid ✅ / Need more time") to minimise typing.
- **Member commands (buttons or free text, AI-understood):** balance, my turn, who has paid, payment details, "I have paid ₦20,000" (+ receipt photo), request swap, leave group.
- **Admin commands (WhatsApp or dashboard):** add/remove member, set amount/date, "who hasn't paid", send reminder, mark paid, approve payout, post announcement. Every write replies with a **confirm** button showing exactly what will change.
- **Languages:** English, Pidgin first; Yoruba, Igbo, Hausa later. Templates per language.

## 6. AI (assistive only)

| Job | Output | Guard |
|---|---|---|
| Understand intent in a message | `EsusuIntent` (Zod, in contracts) | Validated like a form; unknown → ask or hand to admin |
| Read transfer receipt / screenshot | amount, date, bank, reference, payer name | Matched to an open contribution; **admin confirms** unless provider webhook already proves it |
| Natural-language admin commands | Proposed structured action | Always confirm before writing |
| Summaries ("this month in Ajo Lagos") | Text from ledger numbers we supply | Numbers injected by code, never generated |
| Tone/translation of reminders | Template variants | Pre-approved templates only |

Reuse `packages/providers/anthropic-trips` / `openai-compatible-trips` pattern, daily cap, Redis budget, per-sender throttle.

## 7. Data model (new Prisma models)

- `esusu_groups` — name, type, currency, contribution amount, frequency, start date, rules (late fee, grace days, payout order mode), status, owner `userId`.
- `esusu_group_admins` — co-admin roles.
- `esusu_people` — phone (E.164, unique), name, language, WhatsApp opt-in; optional link to `users`.
- `esusu_memberships` — person ↔ group, join date, status (INVITED, ACTIVE, PAUSED, LEFT, DEFAULTED), payout position, guarantor.
- `esusu_cycles` — group, index, due date, recipient membership, status (UPCOMING, COLLECTING, PAYOUT_DUE, PAID_OUT, CLOSED).
- `esusu_contributions` — expected amount per member per cycle; state `DUE → PARTIAL → PAID | LATE | WAIVED | DEFAULTED`.
- `esusu_payments` — money actually received (source: provider webhook / manual / receipt), provider reference, verified flag.
- `esusu_payouts` — cycle payout to recipient bank account: `SCHEDULED → APPROVED → SENT → CONFIRMED | FAILED`, idempotency key.
- `esusu_ledger_entries` — append-only double-entry (member, group pool, fees, penalties); balances derived.
- `esusu_events` — audit trail like `booking_events`; plus existing `audit_log` for staff.
- `esusu_messages`, `esusu_conversations` — inbound/outbound log (PII-minimised) and bot state.
- `esusu_consents`, `esusu_bank_accounts` (BVN/NIN never stored in clear; account number encrypted via the vault pattern).

Retention: keep ledger and group history; delete identity data on request subject to record-keeping rules.

## 8. Where it lives in the repo

- `packages/contracts/src/esusu.ts` — schemas, intents, DTOs.
- `packages/providers/src/whatsapp-cloud/` (+ `MessagingProvider` interface), reuse `paystack-payments` / `flutterwave-payments`, add virtual-account + payout/transfer capability to `PaymentProvider`, reuse `zeptomail-email`.
- `apps/api/src/esusu/` — modules: groups, members, cycles, contributions, ledger, payouts, whatsapp (webhook + bot), reminders (BullMQ repeatable jobs), ai.
- `apps/web/src/app/esusu/` — admin dashboard (reuse design system). Public subdomain later (e.g. `ajo.fisusu.com`).
- `apps/api/src/admin/` — new permissions and screens for staff oversight.
- Brand: customer-facing name stays **Fisusu**. Decide whether Esusu is a section of the same site or its own subdomain (§11).
- Cross-sell later: "save for your trip" groups that feed into travel bookings.

## 9. Phases

| # | Phase | Delivers | Money risk |
|---|---|---|---|
| M0 | Decisions | Legal opinion, WhatsApp number + Meta business verification started, template drafts, pricing model | none |
| M1 | **Ledger MVP** | Group + member CRUD, CSV import, cycles/schedule, manual "mark paid", ledger, dashboard, WhatsApp reminders and member balance/turn queries | none (we don't touch money) |
| M2 | **Collection** | Per-group virtual accounts or payment links, webhook reconcile, auto receipts, late fees, dispute flow | partner holds funds |
| M3 | **AI** | Intent parsing, receipt reading, natural-language admin commands, Pidgin | low (confirm-gated) |
| M4 | **Payouts + trust** | Verified recipient accounts (name match / KYC via Didit or Paystack Identity), approved payouts, guarantors, reliability score, swaps | high — dual approval, limits |
| M5 | Scale | Staff admin screens, reports/exports, multi-group members, other markets, savings goals → travel | — |

Each phase ships behind a flag per group so we can pilot with 3–5 real groups before opening up.

## 10. Safety & trust features

- Payout needs **two approvals** (admin + staff or co-admin) above a threshold; daily limits per group.
- Recipient bank account name must match the verified member name before the first payout.
- Every balance question is answerable from the ledger by any member; admin edits leave a visible trail.
- Rate limits and sender verification on the bot; refuse to act on instructions from unknown numbers.
- Alerts: `ALERT` log lines for failed payouts, unreconciled payments, template rejections.

## 11. Open questions for you

1. **Money handling:** start ledger-only (M1) and add partner-held accounts in M2? Or is collection a day-one must?
2. **Markets:** Nigeria only at launch (NGN), or Ghana/Kenya too?
3. **Brand/placement:** Esusu inside the Fisusu site (e.g. `travel.fisusu.com` stays travel, new `ajo.fisusu.com`) or a separate app/brand?
4. **Business model:** free for admins and charge per payout? Subscription per group? Percentage on contributions? (Affects virtual-account and WhatsApp costs.)
5. **Who is the first user:** do you already have an Ajo group/admin to pilot with? Typical size and contribution amount?
6. **WhatsApp:** do you have a Meta Business account and a dedicated number, or should we start on a BSP (faster onboarding)?
7. **Group chats:** do admins expect the bot *inside* their existing WhatsApp group? (Limited today; the 1:1 design avoids it.)
8. **Co-admin/treasurer** and **guarantor** features needed at launch?

## 12. Suggested next step

Answer §11 (defaults assumed: ledger-only first, Nigeria, subdomain, 1:1 WhatsApp), then M1 starts with
`contracts/esusu.ts`, the Prisma migration for groups/members/cycles/contributions/ledger, and the group
CRUD + CSV import API, with the dashboard following.

---

## Decisions (2026-11-07), these override the sections above

- **Money (M1):** ledger-only. Fisusu records, reminds and reconciles; it does not hold funds. The wallet in `fisusu/backend` is switched off for M1 (`WALLET_ENABLED=false`).
- **Crypto:** M1 records USDT/USDC contributions (tx hash + rate) confirmed by the admin. Flutterwave stablecoin wallets (Polygon; USDT/USDC/RLUSD) can receive and send but no hosted crypto checkout was found; revisit in M2 after reading the docs in full and testing an account.
- **Markets:** Nigeria first.
- **Domain/brand:** `fisusu.social`; customer-facing name is **Fisusu**.
- **Business model:** monthly subscription per group (free during the pilot, no cut of contributions). Tiers to be decided.
- **Architecture (option 2):** keep `fisusu/backend` (Laravel + GraphQL: groups, members, contributions, payouts, disputes, chat, KYC) as the core API. This repo holds the **landing page**, the **admin web dashboard** and the **WhatsApp bot service (WAHA)**. The Flutter app (`fisusu/mobile_app`) is parked.
- **WhatsApp:** WAHA (NOWEB engine) on a dedicated Fisusu number, added to the admin's existing group (`/connect`). Unofficial API: ban risk, so low volume and opt-in only; interface-wrapped so the official Cloud API can replace it for 1:1 reminders.
- **Deployment:** one GCP Compute Engine VM, Docker Compose, Caddy for TLS. Replace the Cloud Run workflow in `backend`; new database for the backend (no data to migrate).
- **Co-admin/treasurer:** in M1. Guarantors: later (M4).
- **Pilot:** no group lined up yet; build against seeded data and recruit 3 to 5 groups before launch.

- **Who receives contributions (set per group at setup):**
  - `DIRECT_TO_RECIPIENT` (default): members pay the person whose turn it is, straight to that person's verified bank account. The admin never receives the money.
  - `VIA_COLLECTOR`: members pay one named collector who passes the pot on. Opt-in, shown to every member before they join, and the platform super admin can disable it globally.
  - In direct mode the **recipient** confirms receipt (WhatsApp reply or dashboard), not the admin. An admin override is allowed but always audited and notified to the recipient.
  - Each member's payout bank account is verified (account-name match) before their turn.

## Status

- [x] Landing page (`apps/web`): simplified to five short sections (hero, how it works, trust, FAQ, onboarding). Calculator, currencies, chat and dashboard mockups removed on request; onboarding capture stored via `/api/onboarding`
- [x] Group admin dashboard, demo data (`/admin`): Overview (ring, needs attention, activity), Payments (receiver confirms; admin override is logged and the receiver told), Members (invite, opt-in status, masked numbers), Schedule, Settings (payout mode). Logic in `lib/admin/model.ts` (pure, 9 tests).
- [x] Admin security (demo, client-side): phone + WhatsApp code sign-in, authenticator-app 2FA (RFC 6238 TOTP, verified against the RFC test vectors and an independent implementation), 10 single-use backup codes (hashed), active sessions with revoke, idle sign-out (5/15/30/60 min), lockout after 5 wrong codes (15 min), roles (owner, treasurer, secretary, view only) with a permission table, fresh-code step-up for sensitive actions (valid 5 min), security activity log. Rules in `lib/auth/*` (pure, 12 tests).
- [x] Dark mode (landing and admin, system + manual), admin account menu at bottom right (Settings, Team, Security, appearance, view-as, sign out), summary tiles, avatars, ambient glow
- [x] Admin connected to `fisusu/backend` (`DATA_SOURCE=api`): password sign-in via HttpOnly-cookie BFF, circle overview, payments (receiver confirms, admin override), reminders, invites, approvals, activation, create circle. Verified end to end against the real backend as admin, receiver and member.
- [x] Backend (branch `feat/receiver-confirms-and-wallet-flag`, not merged, not deployed): `WALLET_ENABLED` off by default, `receive_mode`, receiver-confirms rule with flagged admin override, ledger guards, activation bug fix, 8 feature tests
- [ ] Merge the backend branch, deploy to the VM with a new database, point `BACKEND_GRAPHQL_URL` at it
- [ ] Admin: platform staff view (onboarding sign-ups, all groups, switch collector mode off)
- [x] Deployment kit for one GCP VM (`deploy/`): Caddy, web, Laravel, Postgres, WAHA, bot, scheduler; provisioning, bootstrap, update with automatic rollback, backups, runbook. **Written and checked piece by piece, not yet run on a real VM.**
- [x] Backend merged to `main` (flag, receive mode, receiver confirms, ledger guards); old Cloud Run deploy made manual-only. Migrations and the full seed flow verified on Postgres 16.
- [x] WAHA bot service (`apps/bot`): signed webhooks, group connect with admin check, YES/STOP opt-in with one summary per group, private PAID/RECEIVED/BALANCE/TURN/STATUS, safe sending (rate limits, pause on WhatsApp limits, replies only), 60 tests against a fake WAHA
- [ ] Bot to backend connection: a service identity for the bot and endpoints that act for a person by phone number (connect, join, report paid, receiver confirms, summaries)
- [x] Images built for real in Google Cloud Build (web, bot, backend) and the full chain tested on Postgres with `deploy/smoke.sh`: 23 checks pass (2026-11-07)
- [ ] **Blocked on GCP permissions:** the `projectx-deployer` key can build and push images but cannot create VMs, disks or firewall rules, enable APIs, or edit DNS. See the 'GCP access' note below.
- [ ] First real run: create the VM, deploy, pair a WhatsApp number, connect one real group and check the payload shapes noted below
- [ ] Admin web dashboard

## Admin notes

- **Sign-in (assumed, not yet confirmed):** phone number plus a one-time code sent on WhatsApp (matches the product; no passwords). Email code as fallback. The backend already has OTP codes, refresh tokens and Sanctum.
- **Receiver confirms:** in direct mode a payment counts when the receiver confirms on WhatsApp. The admin can override; every override is written to the activity log and the receiver is told.
- **Reminders:** only members who have replied YES are messaged; capped at 3 per round; English or Pidgin preview before sending.
- **Next:** map `AdminState` to the backend schema (groups, group_members, contributions, payout_slots, disputes), then replace `reducer` calls with GraphQL mutations (`MarkContributionPaid`, `ConfirmContribution`, `RejectContribution`, `SendContributionReminder`, `InviteMembers`). The backend currently lets the admin confirm contributions; it needs a receiver-confirms rule and a `receive_mode` field.

### Security notes (admin)

- **The demo enforces nothing for real.** Sign-in, 2FA, lockout and roles run in the browser and keep state in `sessionStorage`, so they show the flows and are covered by tests, but they must be re-implemented as server checks. `lib/auth/security.ts` and `lib/auth/totp.ts` are written to move into the backend unchanged in spirit (Laravel: Sanctum sessions, a `two_factor` table with the secret encrypted at rest, hashed backup codes, a `sessions` table, rate limits per phone and IP, a role policy per GraphQL mutation).
- **WhatsApp code in the demo is shown on screen.** In production it is sent on WhatsApp only and never returned to the page. Codes expire in 10 minutes and are single use.
- **TOTP secret** is shown once at setup (QR + manual key). Store it encrypted server-side; never log it.
- **Step-up** (fresh code, valid 5 minutes) is required for: overriding a payment, changing the payout mode, changing the team, and changing security settings.
- **Not built yet:** trusted-device "remember me", new-device sign-in alerts on WhatsApp, WebAuthn/passkeys, an admin-visible audit log with actor and IP, real session lists from the server, idle sign-out tested end to end (the rule is unit-tested).

## Connected mode: findings and open questions (2026-11-07)

- **The backend lock file needs PHP 8.4** (Symfony 8). Dockerfile already uses 8.4. Locally on 8.3 I resolved dependencies without committing the lock.
- **The ledger is append-only** and mutations returned the original row, so the UI could not tell a payment had changed. Now they return the new row and all checks use the newest row (a confirmed payment can no longer be marked paid again).
- **Activation crashed** if a payout order was set first (duplicate slots). Fixed.
- **Receiver's own share:** the backend counts the receiver as a payer too (pot = amount x members), so "Confirmed" never reaches all members until the receiver marks and confirms their own share. Decide: auto-confirm the receiver's own contribution in the backend, or exclude it from the count.
- **Roles:** the backend only knows group `admin` and `member`. Co-admin roles (treasurer, secretary), 2FA, sessions and step-up are still demo-only; Security and Team say so.
- **Members are joined by the backend in three steps** (accept invite, admin approves, member accepts rules). The WhatsApp flow should do all three from one "YES" where the admin has pre-approved.
- **Invites by phone** are stored without a name; the dashboard shows the number until they join.
- **Amounts** are shown in whole units (naira); kobo are rounded. Revisit if a group needs decimals.
- **Dashboard queries** fetch the current cycle only; the schedule uses the payout slots.
- **Not wired yet:** removing members, payout confirmation (`MarkPayoutSent`, `ConfirmPayoutReceived`), disputes, resending invites, switching between several circles in the UI.

## WAHA, deployment and bot: findings and open items (2026-11-07)

- **Correction:** I earlier said WAHA's free Core allows one session and Plus is paid. Since version 2026.6.1 all former Plus features (unlimited sessions, media, storages, security) are in Core, and there is a single image `devlikeapro/waha`. Pin `WAHA_TAG` to 2026.6.1 or newer.
- **Phone numbers may be hidden.** WAHA participant ids can be `@lid`, and the docs do not promise phone numbers. The bot identifies people by WhatsApp id and keeps the phone only when WAHA shows one. Linking a person to a backend account needs the phone, so a way to ask for it (or to read it from WAHA's contacts endpoint, which I did not read) is still needed.
- **Group message payload unverified.** The docs show no group example. The bot looks for the sender in `participant`, then `_data.author`, then `_data.key.participant`. Confirm with the first real group.
- **Ban risk is real.** WAHA is unofficial. Policy implemented: reply to people, do not message first, 4 messages an hour per person, no names in the group, private reminders only to people who wrote in the last 30 days, pause on WhatsApp errors 463/475.
- **Merging to the backend's `main` would have redeployed the old Cloud Run service** (with wallets off). Its workflow is now manual-only. If a live Cloud Run service exists and still matters, review before running it.
- **Backend uploads** use a Google Cloud Storage bucket; the VM has no bucket or credentials set up.
- **API not published.** Only the web app reaches the backend, over the internal network. Publish `api.` with rate limiting before the mobile app needs it.
- **Bot memory** is SQLite on the VM (Node's built-in `node:sqlite`, experimental). Fine for one VM; move to Postgres if the bot ever runs in several places.

## GCP access (2026-11-07)

- The key in the session (`projectx-deployer@projectx-513108`) is a Cloud Run style deployer. It **can**: Cloud Build, push/pull Artifact Registry, Secret Manager, Cloud Storage, create networks, subnets and addresses, Cloud Run, Cloud SQL. It **cannot**: create VMs or disks, create or change firewall rules, enable APIs (so IAP is off), edit DNS, read or set IAM.
- Left behind in `projectx-513108` (free apart from nothing running): network `fisusu-net`, subnet `fisusu-subnet`; images `fisusu-web`, `fisusu-bot`, `fisusu-api` in Artifact Registry repo `projectx` (europe-west1); smoke-test logs in the `projectx-513108_cloudbuild` bucket under `smoke/`. The reserved IP was released again.
- To finish the VM deployment either (A) grant that account `roles/compute.instanceAdmin.v1` and `roles/compute.securityAdmin` (and enable `iap.googleapis.com` with `roles/iap.tunnelResourceAccessor` for SSH), or (B) have a project owner run `deploy/provision-gcp.sh` and open ports 80 and 443 on `fisusu-net`.
- The VM would live in the travel product's GCP project (`projectx`). A separate project would keep billing and blast radius apart. Decide before launch.
- Cloud Run was possible with this key but is a poor fit for WAHA (it needs an always-on process and a disk for the WhatsApp session), so the single VM stays the plan.

## Note: the test number is a real phone (2026-11-08)
The bot's test number is the owner's own WhatsApp, linked as a second device. It is in many personal groups, and messages typed from that phone are "from me", so they never reach the bot: test with a second phone. The bot now ignores (and stores nothing about) groups it is not connected to, and resolves WhatsApp's hidden `@lid` ids to phone numbers through the group member list or WAHA's `/lids/{lid}`. A dedicated SIM is still needed before real users.
