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

## Added in v19.18.50

- **Top of the screen** (owner: still a harsh break on iPhone 18 Pro and the Mac app): the status bar (iPhone) and the
  web-app title bar (Mac) are painted by the OS in one flat colour (`theme-color`), not the page. So the page's top edge
  is exactly that colour, `--pgc` on `body`, and fades into the glow over 6rem below the safe area (`--pgfade`, used
  first in every `body::before` layer). `syncBar()` (`ui/shell/theme.js`) copies `--pgc` into `theme-color` on every
  theme or background change. Never put a background on `html`. Rules: `05b-records-popups-glass.css`, `07-looks.css`.
- **Report Damaged Item For Job** (`features/stock/phone-mode.js`): Stock ID box (`0009` or `9`) fills code and colours;
  a code that is one product fills the ID; a code not in Inventory shows the `.dmg-new` boxes (description and unit
  required, both colours for a length in metres) and makes the product with no stock (`moveRow(..., 'add', 0, 0)`,
  audit "Product created"). The report keeps `pid`. Warehouse tile "Read A Barcode"; the damage tile has no icon.
- **Add/Remove/Request only show what applies**: `IE_HIDE` + `ieTrim()` in `item-window.js` hide boxes (kept in the
  page, so length, colours and area still match the product) and empty sections; Remove/Request hide colour swatches.
- **Flicker**: the product window gets `.ie-win`: solid background (no backdrop blur), no fieldset slide-in, and the
  next-box glow only changes the outline colour. Not reproducible in Chromium; ask the owner if it is gone on Safari.
- **Colour swatches** are cards (colour block, code, name) in a scrolling grid (`colour-picker.js`, CSS in `05f`).
- Inventory button sweep: `scratchpad/sweep-inv.js`-style click-through of every tab, desktop and phone, staff and beta:
  no errors. Tests: `tests/e2e/round-191850.spec.js`.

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
