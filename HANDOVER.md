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

## Added in v19.18.36

- **Group invites** (`features/messages/groups.js` `grpAddOne` / `grpAnswer`, `domain/groups.js` `isInvited`,
  `invitesFor`, `answerInvite`): Add puts the person in `g.invites[name] = { by, at }` (button shows Invited, disabled);
  `notifications.js` shows a Group Invites section (`d.inv`, counted on the bell, untouched by Mark/Clear All) with
  Accept / Decline (`ncInvite`). Pending people show in the group panel as Invited. `domain/groups.js` is now in
  `main.js` modules (so tests can reach it).
- **Messages**: `msgNewChat` resets the New Chat select; New Group fields full width; Add People rows have `.mav`
  pictures (`avColour`) and the list runs to the window edges (`scrollbar-gutter: stable both-edges`).
- **Calendar**: `calNewDay` scrolls `.cal-day` into view; `openFpop` gives an id-less button an id so scrolling it away
  closes the pop-over; `holBook(sid, day, own)` with `own` locks the name to `me()` (calendar menu and day panel), also
  checked in `holSave`.
- Tests: `tests/e2e/round-191836.spec.js`; `groups.spec.js` accepts the invites.

## Added in v19.18.35

- **Remove Stock locks** (`features/stock/item-window.js` `rmLock`, run from `ieStats` and at the end of `itemWindow`):
  in Remove mode, while a product is picked (`ieKey`), every box in `.ie-f` but `f_pid` and `f_qty` (and the Stock ID's
  scan button) is made read-only or disabled and marked `data-rmlock`; when nothing is picked they are unlocked.
- **Glow walks every window** (`ui/forms/form.js` `guideNext`): the "every box in turn" order (next empty box below the
  last one used, then any required box) is now the default in every popup; `data-guide="req"` keeps a window to its
  required boxes only. Search boxes never glow.
- **My Details picture** (`features/profile/profile.js`) takes `avColour` like the side menu (`.av2.mav` CSS in `05e`).
- Tests: `tests/e2e/round-191835.spec.js`.

## Added in v19.18.34

- **Warehouse screen on phones** (the owner: "a really basic PDA for the warehouse", iPhone 7 size): on a phone (700px
  or narrower) `features/auth/session.js` `HOME()` opens Stock, and `features/stock/phone-mode.js` `vPDA` draws the
  Warehouse screen: a big Check Stock box (`pdaFind` redraws only `#pdaRes`, so the keyboard stays up; matches Stock ID,
  code, barcode, description, location) with each hit's stock in a big number and + Add / − Remove buttons for it, then
  four full-width buttons (Scan Barcode, Add Stock, Remove Stock, Request Stock), Running Low, My Last Moves and Show The
  Full Inventory. `router.js` sets `body.pda-on` while it shows, and `06-responsive.css` then hides everything in the top
  bar but the menu and bell. Stock Report and Find An Item buttons were dropped from the phone screen.
- Tests: `tests/e2e/round-191834.spec.js`.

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

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
