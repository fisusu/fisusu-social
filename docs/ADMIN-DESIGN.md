# Admin design

The admin follows a fixed design spec: black sidebar, near-white canvas, hairline borders, one deep-teal accent, almost no shadow. This file records how it is built here and where we chose differently. All words on screen are Fisusu's own.

## Where things live

| What | Where |
| --- | --- |
| Tokens (colours, radii, shadow, type scale) | `apps/web/src/app/globals.css`, section "Admin design tokens". Scoped to `.admin-ui`, so the public site is untouched |
| Components, one file per family | `apps/web/src/components/ui/` (`surfaces`, `controls`, `data`). Import from `@/components/ui` |
| App shell (banner, sidebar, main, drawer) | `apps/web/src/components/admin/shell.tsx` |
| Pages | `apps/web/src/app/admin/(app)/*`. Every component rendered once: `/admin/ui-kit` |

## Rules

- Colours come from tokens only. Teal means active, on, link or selected. Amber marks demo data and things that need attention.
- Type uses the `type-*` classes (display face for headings, buttons and numbers; body face for copy and nav). One step beyond the spec's list: `type-cell` (14/20) for table cells and dense copy.
- Cards are white with a 1px border and at most `shadow-sm`. Tables have 64px rows, 12px grey headers and hairline dividers. Stat numbers are tabular.
- Every interactive element has a visible focus ring. Switches, segmented controls and tabs carry the right ARIA roles.

## Page templates we use

| Template | Pages |
| --- | --- |
| Overview | Overview (greeting, stat grid, highlight card of things to do, two cards, link cards) |
| Data table | Payments, Members, Schedule, Team |
| Settings with a right rail | Settings, Security |
| Empty / setup | Create circle and Setup (connected mode) |

## Choices that differ from the spec (and why)

- **Fonts:** Bricolage Grotesque (display) and Hanken Grotesk (body), the same as the public site, instead of the spec's commercial faces. Swap `--font-display` and `--font-sans` to change them.
- **Brand colour:** the spec's teal scale is kept as is. Only the `brand-*` tokens would change to re-colour.
- **Dark mode:** the spec is light only. We keep a dark theme because we ship one. Neutrals are remapped; the sidebar stays black; `brand-ink` is the text form of brand-700 (lighter in dark so it stays readable).
- **Environment switch:** there is no test/production switch. The banner and the amber "Demo / Live" pill show only when the admin is on demo data (`DATA_SOURCE` is not `api`). Connected mode shows neither, as production should.
- **Account menu:** the spec's user row at the bottom of the sidebar holds it (appearance, the demo role switch, sign out). Team, Settings and Security are footer links. This replaces the earlier floating bottom-right menu.
- **Amber for warnings:** the spec only uses amber for the test pill. We reuse the same two tokens for "late" and "pay again" badges, so no new colour was added.
- **Receiver dot in the circle:** black (the ink token) so the ring stays inside the token set.
- **Gradient text:** only the greeting's name on the Overview.

## Checked

Typecheck, 44 unit tests, the browser flows for demo mode (sign-in, 2FA, sessions, roles, lockout) and connected mode (real backend), no horizontal overflow at 1512px and 390px in light and dark, and no raw hex colours in components (the QR code's own two colours excepted).


## Survey (sign-up)
Sign-up is a full-screen survey: a thin progress bar on top, one question in `type-question` (32/40 display), answers typed on an underlined line in `type-answer` (25/40), an OK button with "press Enter", and previous/next arrows bottom right. Inside the dashboard (creating a circle) the same `Survey` sits in a card with dots for progress.

## Signed-out pages
Sign in, sign up and new password use `AuthShell`: a panel on the left that follows the theme (warm sand in light, deep green in dark) with the circle as a three-slide slider, and the form on the right with underlined `SurveyInput` fields. Under 1024px the panel is dropped and the logo sits above the form. The logo links out to the landing page.
