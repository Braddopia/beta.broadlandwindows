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
- (v19.18.33, the owner's rule) This file stays short: only the **last 4 versions** are kept below. When adding a new
  version's section, delete the oldest so there are never more than 4. Everything older is in git history and in the
  Change Log (`src/whats-new.json`, shown in Settings).

## Added in v19.18.41

- **Damage reports** (the owner's choice: damaged items are usually not in Inventory): `pdaDamage()` asks for a typed
  product code (`f_code`, combo + Scan, not looked up), `cInName` / `cOutName` colour boxes, job, qty, what is wrong and
  photos. Saved with `repos.damage` (`state.damage`, `data/repository.js`), never in `state.items` (every row there is a
  product). Photos go through `phLists()`. The office sees each on the bell (`ncData`, `k: 'Damaged'`, dismiss key
  `dmg:<id>`; managers only).
- **Phone CSS** (`06-responsive.css`, last block): more space on the Warehouse screen, the warning icon lifted 1.5px
  (optical centre), 1.15rem between form boxes, `.sws` colour presets `nowrap` with shrinking swatches.
- **Stock ID as a code**: `#f_pid` monospace and spaced; `code.sid` in the item window's subtitle (`05f-inventory.css`).
- Tests: `round-191839` damage test rewritten.
- Open: should cleared damage reports be kept somewhere to look back on (they only leave the bell now)?

## Added in v19.18.40

- **Optimisers** (the owner's choices): Saw Settings is a button again (`cutSettings`, `barSettings`: `form()` windows,
  audited). The on-page settings panels, the take-from-stock ticks (`cutTake`, `boardStock`, `barBookGo`, `bookPlan`,
  `bookSig`) and the Panel Optimiser's 10-minute / after-print clear (`CUT_IDLE`, `cutIdle`, `cutTouched`) are removed:
  boards are never kept in stock. `cutPrint` / `barPrint` only print.
- **Phone**: `go()` / `draw()` no longer force the Warehouse screen; `HOME()` still opens it on a phone, and the side menu
  lists every page. `vProducts` shows the Warehouse screen unless `uiState.inv.full` (Full List button `.pda-full`;
  Warehouse Screen button goes back). No scrolling: under `body.pda-on` `#main` is a flex column with `overflow:hidden`,
  its `::after` spacer is hidden and `.pda-w` takes `flex:1` (no fixed height sum). Tiles: one even 1px border, colour
  band as `::before` (`--pda-c`); the damage tile an even 2px red border.
- Tests: `round-191838` rewritten for the above; smoke, inv-products, cutting-map, 191813 and 191839 updated.
- Still open: should Report Damaged Item For Job take items out of stock (it does)? Glow skipping optional boxes?
  Stock take: apply counts straight away?

## Added in v19.18.39

- **Phone = Warehouse only** (the owner's choice): `isPhone()` (<= 700px) makes `go()` and `draw()` in `ui/shell/router.js`
  open `stock`, and `vStock` always returns `vPDA()` on a phone. The side menu's page list is hidden under `body.pda-on`.
- **Warehouse screen** (`features/stock/phone-mode.js`): one screen, no scrolling (`06-responsive.css`, `.pda-w` is a
  flex column the height of the screen; `html`/`body` do not scroll). 2x2 tiles plus a full-width `.pda-b.d`; typing adds
  `.pda-finding` (results replace the tiles, best 3); `pdaClear`; `.pda-last` shows the last move with Undo.
- **`pdaDamage()`**: a `form()` (item with Scan, job, qty, what is wrong, photos). Saves a `remove` movement with `flag`,
  `why: 'Damaged for job N'`, `job`, `damaged: true` and any photos; audits 'Damaged item reported'.
- **Phone pop-ups**: every `.mb` is a full-width bottom sheet with 1.25rem padding; `#rpb` hidden on phones.
- Tests: `tests/e2e/round-191839.spec.js`; smoke (phone pages open the Warehouse), 191834, operations, inv-products and
  service-more (now 720px, the smallest non-phone width) updated. The Overview-on-a-phone test was replaced, as a phone no
  longer shows Overview.
- Questions for the owner: should Report Damaged Item For Job take the items out of stock (it does now)? Should admins on
  a phone also be Warehouse only (they are now)?

## Added in v19.18.38

- **Panel Optimiser** (`features/cutting/cutting.js`): toolbar Start Again / Print Plan only; a Cutting Settings panel
  (`cut_opt_kerf`, `cut_opt_trim`, `cut_take`). Boards have ids (`shortId('B')`); pieces have `on` (board id or '' = any),
  drawn as a Cut From select. `planOf` (exported) optimises each board's own pieces on that board, then the rest across all
  boards, and merges the stats. `hue` uses the order of distinct normalised names. Printing (`cutPrint`) takes the boards
  off stock with `cutTake` (board name matched to an Inventory item code by `boardStock`), then `cutClear`; `cutIdle`
  clears after 10 minutes untouched (`CUT_IDLE`, `D.touched`). The printout warns (`.cbwarn`) and labels colour sets
  (`.cbset`, Cut From and Colour set columns) when boards differ in colour. `cutSettings` and `cutToContract` removed.
- **Cutting Optimiser** (`features/bars/bars.js`): toolbar Start Again / Print Cutting List; a Saw Settings panel
  (`bar_set_kerf/trim/keep`, `bar_take`). `barPrint` runs `barBookGo` when ticked; `bookedSig` stops the same list being
  taken twice. More menu, `barSettings`, `barBook` and `barToContract` removed.
- Tests: `tests/e2e/round-191838.spec.js`; cutting-map, inv-movements, 191813, 191830 and top-half updated.

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
