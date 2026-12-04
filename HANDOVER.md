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

## Added in v19.18.54 (latest)

- **The top of the screen catching up after the page** (iPhone home-screen app; owner's recording, measured frame by
  frame): the start screen fades 3.93-4.37s; the strip behind the clock stayed the start screen's navy (0,36,78) for
  the WHOLE fade and turned to the page colour 4.37-4.47s, when the start screen was fully gone. So iOS colours that
  strip from the layer at the top of the screen, ignores opacity, and changes only when the layer goes. Changing
  `theme-color` (v19.18.51-52) or fixing it (v19.18.53) made no difference.
- Fix: `#tcap` (`src/index.html`, after `#splash`; CSS at the end of `03-shell.css`): fixed, top, `height:var(--safe-t)`
  (0 on a computer), `z-index` above the splash, navy, animating to `var(--pgc)` with the splash's own timing
  (.45s from 2.25s). Page top fades from `--pgc` (`--pgfade`, `05b`/`07-looks.css` as in v19.18.50-52).
- `theme-color`: two metas in `index.html` by system light/dark (`#e4ebf6` / `#0c1422`); `barColour()` in
  `ui/shell/theme.js` changes them only when the CRM's theme differs from the system's. Manifests: `theme_color`
  `#0c1422`, `background_color` `#012b59` (Mac app title bar dark from launch; light-mode Macs switch once on load).
  `apple-mobile-web-app-capable` + `black-translucent` are back (the page must sit under the clock for `#tcap`).
- Not testable on a real iPhone here: if the strip still lags, get another screen recording and measure it the same
  way (ffmpeg frames, sample a pixel in the strip and one below it).
- Kept from v19.18.47: `--safe-t/l/r` padding (`06-responsive.css`, end): zero with an opaque status bar, and keeps
  content clear of a notch if one is reported.
- Kept from v19.18.50-51: Report Damaged Stock ID and new products (`phone-mode.js`); `IE_HIDE`/`ieTrim()` in
  `item-window.js`; solid `.ie-win` product window; colour cards in one KL, SEN, CWD scrolling list
  (`colour-picker.js`, `listenForSwatchScroll()`; positions measured from each range's first card).
- Tests: `tests/e2e/round-191853.spec.js` (bar is navy and never changes), `round-191850`, `round-191851`.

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
