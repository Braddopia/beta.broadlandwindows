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

## Added in v19.18.51 and v19.18.52

- **v19.18.52, the owner's screen recording** (iPhone, home-screen app, night mode): the strip behind the clock IS the
  theme colour (iOS paints it flat), and it stayed navy about 0.4s after the page faded in, because v19.18.51 switched
  it on a `setTimeout(2250)` counted from when `boot()` ran, not from first paint. `splashBar()` (`start/boot.js`) now
  switches on the start screen's own `spOut` `animationstart` (and removes `#splash` on `animationend`; a 3s fallback).
  `src/index.html` starts `theme-color` on the start screen's navy `#012b59`. Tests: `round-191852.spec.js` (uses
  `reducedMotion: 'no-preference'`, since the test config reduces motion, which hides the start screen).

- **Top strip lagging behind the start screen** (owner: "the main screen transitions in and the top part just appears
  after"): `splashBar()` in `start/boot.js` sets `theme-color` to the start screen's navy (#012b59) while it shows,
  switches it to the page colour (`syncBar()`) as the fade begins (2.25s, `#splash` in `03-shell.css`), and removes
  `#splash` when the fade ends (2.72s) so iOS redraws the strip straight away. Not testable without an iPhone.
- **Colour codes in one scrolling list** (owner: scroll KL into SEN then CWD instead of using the tabs): `colourField()`
  puts a sticky `.sws-rh` heading before each range; no range is hidden any more. `swRange()` scrolls to a range;
  `listenForSwatchScroll()` (start-up, `main.js`) lights the range in view and opens a box holding a SEN/CWD code on
  that range. Positions are measured from each range's first `.sw` card (a sticky heading's `offsetTop` moves).
  `data-g` on `.sws` is still the range shown. CSS at the end of `05f-inventory.css`.
- `.dmg-note` (Report Damaged) has no negative margin, so it sits evenly between Stock ID and Product Code.
- From v19.18.50 (still current): top fade `--pgfade`/`--pgc`; Report Damaged Stock ID and new products
  (`phone-mode.js`); `IE_HIDE`/`ieTrim()` in `item-window.js`; `.ie-win` solid product window; colour cards.
- Tests: `tests/e2e/round-191850.spec.js`, `round-191851.spec.js`.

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
