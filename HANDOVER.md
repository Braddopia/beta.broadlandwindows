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

## Added in v19.18.56-57 (latest)

- **Confirmed by the owner on their iPhone (v19.18.56): this is how they want it.** Full screen behind the clock, the
  start screen fading into the page, and the app reaching the bottom. Do not change the top or bottom of the screen
  without being asked. v19.18.57 only tidied comments left from the earlier attempts.

- **What the owner's phone was really doing:** until they deleted and re-added the Home Screen icon after v19.18.55,
  their installed app still had the settings from an older install, without `black-translucent`. So the iPhone
  painted the strip behind the clock itself and ignored the CSS changes in v19.18.47-55. The fresh install picked up
  `apple-mobile-web-app-capable` + `black-translucent`, so the page is now drawn behind the clock for real. iOS only
  reads these settings when the icon is added, so changes to them need the owner to delete and re-add the icon.
- **Bottom of the screen stopped short** after that reinstall: iOS 26 standalone + `viewport-fit=cover` +
  `black-translucent` reports a viewport short by the top inset (WebKit bug 301108; many projects report it). Only
  `100lvh` is the real height there. Fix: `--vh` in `02-base.css` (`100dvh`; `100lvh` under
  `@media(display-mode:standalone)`, where `html,body` are `100lvh` too); every `100dvh` in `src/css` is now
  `var(--vh)`. Full-screen fixed layers (`#splash`, `.ov`, `.scrim`, `#tour`, `#gate`, `#cmdk`, `#saver`, `.updw`,
  `body::before`, ...) get `bottom:auto;height:var(--vh)` in standalone (end of `06-responsive.css`). Chromium cannot
  emulate `display-mode` or this bug, so the test only checks the rules are there; it needs checking on the iPhone.
- **Top:** v19.18.55's `#tcap` strip and the `#splash` top fade (`--sptop`) are removed. With the page really behind
  the clock, the start screen covers the clock area and fades (opacity, which runs smoothly even while the app is
  starting) to show the page, whose top is `--pgc` fading into the glow (`--pgfade`).
- Kept from v19.18.55: `src/early-look.js` (first thing in `<body>`, own CSP hash) sets the theme, Page Background
  and `theme-color` (= `--pgc`) before the first paint; `barColour()` reads `--pgc`; `.sws-rh` shadow so no swatches
  show above the range heading.
- Tests: `tests/e2e/round-191856.spec.js`.

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- (v19.18.50) Is the product window flicker gone on the iPhone and Mac app? If not, which part moves (whole window,
  the boxes, or the colours)?
- (v19.18.44) Microsoft 365: once the online backend is built, should account types come from Entra (Azure AD) groups,
  e.g. "CRM Administrators" and "CRM Staff", instead of the Approved People list in Admin Console?
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
