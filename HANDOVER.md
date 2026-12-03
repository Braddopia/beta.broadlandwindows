# Handover

Read this first, then CLAUDE.md and docs/ARCHITECTURE.md. **Starting a new session? Read docs/handover/NEXT-SESSION.md first**: it has the current state, the tasks in order and the traps.

## Working with the owner

- Not a coder: ask questions when unsure, and show screenshots or the built page rather than code.
- Every round: build, `npm run check` and `npm run test:visual` (make baselines first with
  `npm run test:visual:update` on a fresh container, before changing anything), commit, push, wait for both GitHub
  workflows (Tests, and the GitHub Pages deploy) to pass, then send the dist HTML file and a plain-English summary.
- Always publish: the owner's standing instruction is that every finished round goes live. Push the round to
  `main` (GitHub Pages deploys from `main` only), then wait for the Pages deploy to pass.
- Tours stay switched off until go-live (`TOURS_AUTO = false` in `src/features/tour/tour.js`).
- (v19.18.43, the owner's rule; was 4) This file stays short: only the **latest version** is kept below. When adding a
  new version's section, delete the one before it. Everything older is in git history and in `src/whats-new.json`.

## Added in v19.18.48 and v19.18.49

- **iPhone band behind the clock** (owner's screenshots: the start screen ran under the clock, the site had a flat band):
  iOS stops a `background-attachment:fixed` page background below the status bar. The Soft Glow gradient is now
  `body::before` (fixed, `inset:0`, `z-index:-1`) like Aurora's, and `body` keeps a plain colour that becomes the
  canvas. Never put a background on `html` (it stops `body`'s colour reaching the canvas and puts `body`'s background
  over the `::before` layers). Rules in `05b-records-popups-glass.css` (Soft Glow) and `07-looks.css` (Aurora, Plain).
- v19.18.49: night mode's `body[data-theme=dark]` must set `background` too (an older 05a rule with a fixed gradient
  wins otherwise). `--pgc` on `body` is the page colour (Plain has its own); `syncBar()` in `ui/shell/theme.js` copies it
  to `meta[name=theme-color]` on every theme or background change (`looks.js`). The owner's start-screen screenshot
  proved the page is drawn behind the clock (the strip was the start screen's own navy), so no fade is needed there.
- Note for the owner: GitHub Pages lets a phone reuse a page for up to 10 minutes, so a release can look unchanged
  until then (or until the update card's Restart).
- Tests: `tests/e2e/round-191848.spec.js`.

## Also from v19.18.47 (same fix, first half)

- **Full screen on phones/tablets** (owner, iPhone 18 Pro: "top half goes dark ... fit and fix this for all devices"):
  `apple-mobile-web-app-capable` + `apple-mobile-web-app-status-bar-style: black-translucent` in `src/index.html`, so
  the home-screen app draws under the status bar (the viewport already had `viewport-fit=cover`). Tokens `--safe-t`,
  `--safe-l`, `--safe-r` in `01-tokens.css`; `.app` is padded by them and `.wrap` is `100dvh - --safe-t`; the phone
  side menu, `.nc` and full-screen record windows (`.mb.full`, `.mb.full.ab`) pad the top too (`06-responsive.css`, end).
- **theme-color** follows the theme: `setTh()` sets `#e9eef7` (light) / `#0b0f16` (dark); manifests use `#e9eef7` and a
  navy `background_color` (the launch screen).
- Tests: `tests/e2e/round-191847.spec.js` (sets `--safe-t` to 62px, as a Dynamic Island phone reports).

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- (v19.18.44) Microsoft 365: once the online backend is built, should account types come from Entra (Azure AD) groups,
  e.g. "CRM Administrators" and "CRM Staff", instead of the Approved People list in Admin Console?
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
