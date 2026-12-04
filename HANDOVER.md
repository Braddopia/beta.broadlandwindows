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

## Added in v19.18.53 (latest)

- **Top of the screen reverted to v19.18.46** (owner, after v19.18.47-52: "something that was right ages ago ... undo
  it"; also the Mac app's title bar "is different and has a delay"). Do not try again to make the page run behind the
  iPhone clock or to change the bar colour at run time: iOS and the Mac app paint the status/title bar in the
  theme colour and repaint it late after any change, so the top visibly caught up after the page (owner's screen
  recording). Now, as up to v19.18.46: `theme-color` `#012b59` in `src/index.html`, manifests `theme_color` `#012b59`
  and `background_color` `#ffffff`, no `apple-mobile-web-app-capable` / `-status-bar-style` metas, nothing in JS
  touches `theme-color` (`syncBar`/`splashBar` removed), page backgrounds as v19.18.46 (`05b`, `07-looks.css`).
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
