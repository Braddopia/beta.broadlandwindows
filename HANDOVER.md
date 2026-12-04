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

## Added in v19.18.55 (latest)

- **The strip behind the iPhone's clock lagging the page** (owner's second recording, measured frame by frame): the
  strip (rows 0-186 px at 3x = exactly `--safe-t`, 62pt) stayed `#00244e` - v19.18.54's `#tcap` START colour - for
  the whole start-screen fade (3.57-3.97s) and switched to the page colour only at 4.0-4.13s. So iOS paints that strip
  itself in a colour copied from the top layer and does NOT follow the layer while a CSS animation runs; it re-reads it
  only on a real change (the splash ending). Opacity fades (v19.18.53) and colour animations (v19.18.54) both lag.
- Fix: `#tcap` (end of `03-shell.css`) is now a plain, never-animated `var(--pgc)` - the page colour from the first
  frame, above the start screen too. The start screen's top fades out of it (`#splash{--sptop}`, `--safe-t` long, so
  nothing on a computer). For the first frame to be right, the theme and Page Background are now set before the first
  paint by **`src/early-look.js`**: a tiny script placed first in `<body>` by `scripts/build.mjs` (marker
  `<!-- @@EARLY@@ -->` in `src/index.html`, allowed by its own CSP hash, ES5, linted like `boot-loader.js`). It also
  sets the `theme-color` metas to `--pgc`, so the Mac app's title bar is the page colour from launch.
  (Before, the theme was only set once IndexedDB had loaded, after the 1.7 MB app text was parsed, so a first paint
  could be light then turn dark.)
- `barColour()` (`ui/shell/theme.js`) now takes no argument and reads `--pgc` from the body, and `setLook('bg')` calls
  it too, so Plain background (`#eef2f8` / `#0d1117`) also matches the title bar.
- **Colours slipping through a gap** in the scrolling colour cards: the sticky range heading (`.sws-rh`,
  `05f-inventory.css`) has a 6px solid shadow upwards in its own background, covering the strip above it.
- If the strip still lags on a real iPhone: get another recording and measure it the same way (ffmpeg frames at 30fps,
  sample (300,40) in the strip and (300,200) just below it on the 1206 px wide frames).
- Tests: `tests/e2e/round-191855.spec.js` (strip and title bar are one colour from the first frame to the end of the
  start screen, for system dark/light, a CRM choice that differs, and Plain; swatches never show above the heading).

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- (v19.18.55) On the iPhone home-screen app and Mac app: is the strip behind the clock / title bar now the page
  colour from the very start, with no change after the start screen? (Delete and re-add the Home Screen icon first.)
- (v19.18.50) Is the product window flicker gone on the iPhone and Mac app? If not, which part moves (whole window,
  the boxes, or the colours)?
- (v19.18.44) Microsoft 365: once the online backend is built, should account types come from Entra (Azure AD) groups,
  e.g. "CRM Administrators" and "CRM Staff", instead of the Approved People list in Admin Console?
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
