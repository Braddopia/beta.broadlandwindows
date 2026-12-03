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

## Added in v19.18.44

- **Inventory, Damaged** (`features/stock/damaged.js`): the 4th Inventory tab (`inv.v == 'damaged'`, count badge
  `.seg2 i.cnt`). Lists `state.damage` with Open / Sorted / All (`uiState.dmg.f`). `dmgDone(id, on)` needs `money`
  and sets `done`/`doneBy`; `dmgDel(id)` needs `manage`. The bell only shows reports that are not `done`.
- **Job Stock Tags**: `linkSame()` copies the tag before (`T.list[k-1]`), label "Same As Tag N"; changing any tag
  passes on down the chain.
- **Stock Lists colours** = the colour sheet: `DEF_COLOURS` built from `CODES` (`finOf()`: `M` Matt, `MST` Matt
  Structured). `colourSheet()` in `start/migrations.js` (flag `state.colSheet44`) swaps an existing list over and
  keeps codes the office added (not on the old or new sheet, `OLD_SHEET_CODES`). `officeCode()` in
  `colour-picker.js`: an office link wins only when its RAL differs from the sheet.
- `domain/stock-lists.js` and `features/stock/damaged.js` are now registered in `main.js`.
- Phone (`06-responsive.css`): Inventory tabs 2x2, `.t-dmg` rows as cards, `.rw-h`/`.rw-hk` wrap in record windows,
  contract `.abd` one column.
- Tests: `tests/e2e/round-191844.spec.js`.

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- (v19.18.44) Microsoft 365: once the online backend is built, should account types come from Entra (Azure AD) groups,
  e.g. "CRM Administrators" and "CRM Staff", instead of the Approved People list in Admin Console?
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
