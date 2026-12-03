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

## Added in v19.18.46

- **Batch Add** (`invNew`/`invNewRun` in `features/stock/stock.js`), owner's choice: columns Item Code, Qty, Cost,
  Supplier, Description, Unit, Location, Length, Colour In, Colour Out. A line matching a product in Inventory needs
  only code + qty (blank cost/supplier/unit keep the product's). A new product needs cost, supplier, description and a
  unit from `UNITS`, and both colours when the length ends in M; refused lines are named in the toast.
- Inventory tabs: Products, Damaged, Movements, Stock Take.
- `code.sid` (Stock ID under the product window title) uses `var(--body)`; `#f_pid` lost its monospace in v19.18.45.
- **Change Log** (`changeLog()` in `ui/shell/update-card.js`): title, then `h4` "Version x · date" in grey, then the
  notes, like What's New; no `.chl-v` badge.
- **Colour picker** (`cpOpen`): the Window And Door Finishes section and `FINISH`/`FIN_RAL` are gone; `codesH()` lists
  the codes under sticky `.cp-rg` range headings in one `.cp-codes` scroll box. The swatch read-out (`.sws-h`,
  `listenForSwatchHover`) is removed.
- Tests: `tests/e2e/round-191846.spec.js`.

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- (v19.18.44) Microsoft 365: once the online backend is built, should account types come from Entra (Azure AD) groups,
  e.g. "CRM Administrators" and "CRM Staff", instead of the Approved People list in Admin Console?
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
