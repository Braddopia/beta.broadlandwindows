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

## Added in v19.18.43

- **Colour codes** (`config/colours.js`): `CODES` holds the owner's colour sheet as `[code, short name, colour name, RAL as
  on the sheet, swatch]` in three `RANGES` (KL, SEN, CWD). `codeIn()` finds a code in any text (also `BL`/`WP`),
  `codeLabel()` is what goes in the box (`KL005 (RAL 7016M)`, `SEN002 (Beige)`), `codeTip()` the read-out. `PRE` (the
  old Black/Grey/White presets) is kept only so colours saved by name still get their dot. A code the office linked
  to a RAL in Stock Lists wins over the built-in one (`nameHex`, `colCodeIn`, `cpRalIn`).
- **Colour box tray** (`ui/forms/colour-picker.js`): `.sws` with `.sws-t` (No Colour, `.sgt` range buttons via
  `swRange`, `.sws-h` read-out) and `.sws-r` (swatches, `data-g` hides the other ranges). The read-out is filled by
  `listenForSwatchHover()` (start-up step in `main.js`). On a phone `.sws-r` slides sideways and `.sws-h` keeps its
  line so a tap never moves the swatches.
- **Job Stock Tags**: `t.same` with `linkSame()` in `tags.js`; tag 1 never has it.
- **Item window**: Unit `['', ...UNITS]`, required on Add/Edit; `#f_netCost.calc` is not focusable; `rmLock()` now
  covers Remove and Request before a pick (only Stock ID and item code open); `removePick()` sets the barcode from
  the product and the different-barcode tick.
- **Updates**: `checkVersion` every 15s and on the first touch/key/mouse after a minute idle (`desktop-app.js`).
- **Change Log** (Settings) shows `APP_NOTES[0]` only; this file keeps the latest version only (owner's rule).
- Phone: `.tsun` in the top bar's flow after `#mnb`; `.mact` a grid of equal buttons (two a row from three).
- Tests: `tests/e2e/round-191843.spec.js`.

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- (v19.18.43) The colour sheet was cut off on the right: is KL009 (WP) just "SA018E", and what do "MST" (KL14ST, KL15ST) and the cut-off words after KL008, KL012 and KL013 say? Taken as Matt Structured, Black and Metallic for now.
- (v19.18.43) Should Stock Lists' colour codes (used for typing in a code) be replaced by the same KL/SEN/CWD sheet?
- Damage reports cleared from the bell can't be looked back at: want a Damaged list (e.g. a tab in Inventory)?
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
