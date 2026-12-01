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

## Added in v19.18.33

- **Calendar: click a day to add** (`features/calendar/calendar.js` `calNew`): a menu where the day was clicked with
  Holiday (`holBook`), Delivery (`editDel` with the due date), Service Visit (`callWizard('', null, { visit })`, new
  third argument), Appointment (a small form: open lead, type, date, time, with; pushed to `lead.appts`), Fitting
  (managers: pick a contract and fitter, sets `fit`) and See The Day (`cal.sd`). Each only shows when the person may.
- **iPhone 7 / Safari 15** (the oldest browser the CRM supports; iOS 15.8 is the newest an iPhone 7 runs):
  - `integrations/hallmark.js`: the Load Date pattern no longer uses a look-behind `(?<!...)`. Safari before 16.4
    cannot parse one, and a single one stops the whole bundle loading. Never use look-behind in `src/`.
  - `scripts/build.mjs`: JS and CSS are built for `BROWSERS` (Safari 15, Chrome / Edge / Firefox 100) so syntax is
    lowered and -webkit- prefixes added; before each `color-mix()` declaration the build adds a plain colour (the
    larger share) and before each `dvh` value a `vh` one, for Safari that lacks them. CSS is now whitespace-minified.
  - `tags.js` `tagFit` sizes the tag preview's lettering where container units (cqw) are missing.
  - `06-responsive.css`: boxes are 16px on iPhone Safari (no zoom on tap), no grey tap flash, a Files list fallback
    without subgrid.
  - Checked at 375 x 667: no page is wider than the screen.
- Tests: `tests/e2e/round-191833.spec.js`.

## Added in v19.18.32

- **No data lost between copies** (the owner's "major one"): `data/persistence.js` `store()` now queues saves one after
  another; each save reads the copy on disk, merges it in if another window (another tab, the desktop app, an older
  version still open) saved since this window last loaded, and writes, in one IndexedDB transaction
  (`indexeddb-source.js` `saveWith`). The merge (`data/merge.js`, unit-tested in `tests/unit/merge.test.mjs`) works
  record by record: in both copies the later `_meta.updatedAt` wins (a tie keeps this window's); in one copy only it is
  kept unless the other copy's `_deleted` list says it was deleted there (`repository.remove()` now records deletions,
  kept 60 days). Settings keep this window's value. `state._rev` counts saves (last key), and `state.js` `savedBase` /
  `savedStamp` remember what this window last saw (an older version does not count saves but does stamp `_saved`, so
  either changing means another window saved). `sync.js` does not swap in another copy while a save is on its way.
  `whenSaved()` resolves once saves are on disk; `holdSaves()` stops saves (backup restore); `store({ replace: true })`
  writes without merging (Start Again With Fresh Sample Data). Restart (`updRestart`) waits for saves and refuses while
  a window with boxes is open. Tests: `tests/e2e/round-191832.spec.js` (two windows; an older version's save).
- **Change Log** (`changeLog`, CSS in `09-consistency.css`): version badge + date, sticky headings, list to the window's
  edge. `data-events.js` redraws Settings only once per new version (it redrew every 30s, replaying the entrance).
- **Notes inside boxes**: `ui/forms/form.js` `inField` turns a field's `hint` into its placeholder for text, number,
  email, tel and textarea boxes that are not read-only (both `form()` and `fieldH`); selects, dates and read-only boxes
  keep the note underneath. `fields.js` textareas take a placeholder. `.in-note` puts a short note at the right inside a
  box (Job Stock Tags colours). Cutting Optimiser colours use `SIDE.B` / `SIDE.A` as placeholders.
- **Sample stock colours with RAL**: `config/colours.js` `withRal`; new samples use it, `sampleRal` migration updates
  sample rows nobody changed.
- **Side-menu picture** takes the Messages colour (`avColour`) for the signed-in name.
- **Tags magnet**: 150px reach, smoothstep easing.

## Added in v19.18.31

- **Service call Visit step** (`features/service/service.js`): no hint on the second engineer; `engReveal` also hides
  (and disables) a name in each engineer box that another box already has; the fields run Visit date | Visit time,
  Arrived | Left, then Status.
- **No Colour** looks chosen with a soft blue outline (`.sws .mini.on`), not a solid fill.
- **Zeros**: the product window starts Reorder level, Reorder quantity and Supplier discount at 0 (`UNTOUCHED` knows
  reorderQty 0 so filling from a matching product still works); a new supplier's three discounts start at 0.
- **Creatable drop-downs** (`ui/components/pickers.js`): the "Search first; if it is not here you can create it" note
  and "Nothing matches" (when + Create shows) are gone; Enter in the search box creates when nothing matches.
- **Metres need colours** (`item-window.js` `needCols`, `colStars`): adding or editing with unit Meters (M) and a
  length above 0, both colour labels get the required star (so the glow asks for them) and Save refuses until each
  has a colour or No Colour.
- **Job Stock Tags magnet** (`plugTagsIn`): measured from the preview's own edge, with a 70px pull on every side,
  stronger the closer the pointer.
- Tests: `tests/e2e/round-191831.spec.js`.

## Added in v19.18.30

- **Request / Remove pick** (`features/stock/item-window.js`): the Stock ID box follows every change. No match (or an
  empty box) calls `pickClear(true)`, which clears the last product's code, description, size, colours, area,
  location, barcode and supplier, and `ieKey`; the note under the title says "No product has Stock ID ...". A code
  that stops matching on Remove / Request clears the rest too (`pickClear(false)` in `sync`). `removePick` auto-picks
  whenever a different code is typed (`iePick.dataset.auto` holds the code; it used to be a one-off flag).
- **No Colour** (`ui/forms/colour-picker.js` `pickC(k, n, h, none)`): the No Colour button passes `none`, which sets
  `data-none`, the placeholder "No Colour" and an `.on` button, and fires `guide-used` so `guideNext` (which treats
  `data-none` as filled) moves on.
- **Optimisers**: Panel Optimiser `cutGuide` takes every box in `.cut-in` in screen order (job, board, pieces). Save and
  Saved Lists are gone from both optimisers (the functions are kept, nothing calls them from the page).
- **Job Stock Tags**: the preview leans towards the pointer (`plugTagsIn`, `.jt-pv.mag`); still with reduced motion.
- **Calendar**: `calScreenFit` (router `after`, and `watchCalSize` on resize) sets `--calrow` so the month's weeks
  reach the bottom of the side menu on screens 900px and wider.
- **Lead / contract tabs**: `.rcols`, `.fin`, `.rw-todo`, `.now` inside a record window are full width (they stopped
  at 56rem).
- Tests: `tests/e2e/round-191830.spec.js`.

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
