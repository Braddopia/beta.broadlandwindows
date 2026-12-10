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

## Added in v19.18.58 (latest): production backend, phase 1

- **The plan:** `docs/production-backend-plan.md`, approved by the owner. It covers Azure Static Web Apps, an Azure SQL
  API in `server/`, Entra ID sign-in with app roles, and read-only offline use, starting with no data. The decisions
  are in `docs/adr/0006-azure-backend-and-change-tracking.md`.
- **Phase 1 (this version, client only, nothing visible):**
  - `src/data/changes.js` works out what changed at save time, by comparing each record with the copy last
    saved/loaded/synced. `noteSeen()` is called in `load()`, after each sync `replaceState()`, and inside the save's
    `merged()` step. Keep that step synchronous: an await between `takeChanges` and `noteSeen` loses edits made during
    the save. It stamps `_meta` when the repository did not, records deletes in `_deleted`, and gives a source with
    `saveChanges()` a list of changes. IndexedDB has no `saveChanges` and still saves the whole copy.
  - Lists change only through `data/repository.js`. `add()` now takes `{first, at, keepMeta}`, gives a `uid` to a
    record with neither `id` nor `uid`, and clears its `_deleted` entry; there are also `first()` and `trimTo(n)`.
    Lint (`no-restricted-syntax` in `eslint.config.js`) blocks `state.<list>.push/unshift/splice` outside
    `src/data/` and `src/start/`.
  - Stock rows all have a `uid` (`itemUids()` start-up step), so they now merge row by row between windows.
  - A record changed after its deletion beats the deletion in `merge.js`, so Undo is not lost.
  - Lead, contract and call numbers come only from `numNext()` in `domain/numbering.js`.
  - `npm run build:production` writes `dist/production/` (git-ignored) with `APP_SAMPLE=false`, which means no seed
    data and no sample suppliers or sales figures. The normal build and the demo are unchanged.
  - Not yet ids: suppliers (`state.suppliers`) and review quotes (`state.brand.quotes`). They are saved whole, as
    settings.
  - Tests: `tests/unit/changes.test.mjs`, `tests/e2e/round-191858.spec.js`.
- **Next: phase 2 is the owner's job.** Give them a step-by-step checklist:
  - an Azure subscription, with a resource group in UK South;
  - a Static Web App, Azure SQL (serverless), a Storage account and Application Insights;
  - two Entra app registrations (SPA and API), with app roles Administrator, Staff and Beta assigned to people.
  - Keys and connection strings go into GitHub Secrets or Azure configuration, never in chat.
- **Then phases 3 to 6:** the API in `server/`, connecting `apiSource` with a 409 conflict message, Entra sign-in in
  the production build, then hardening and go-live.
- **Still true from v19.18.56:** the owner confirmed the iPhone top and bottom of the screen are right. Do not change
  them without being asked. iOS only reads the Home Screen settings when the icon is added.

## Questions to ask the owner later (they asked: "remember and ask me at a later date")
- (v19.18.50) Is the product window flicker gone on the iPhone and Mac app? If not, which part moves (whole window,
  the boxes, or the colours)?
- (v19.18.44, now planned as Entra app roles in phase 5) Microsoft 365: should account types come from Entra (Azure
  AD) roles such as "CRM Administrators" and "CRM Staff", instead of the Approved People list in Admin Console?
- (v19.18.58) Production: which web address should the live CRM use (for example crm.broadlandwindows.co.uk), and who
  needs which account type on day one?
- Contract Reports still marked "Coming Soon": which contract printouts do they use in AdminBase (job sheet, fitting sheet, invoice…)?
- Should AdminBase's other finance columns be added: Week / Month / Year No, Report Date, S/L Acc Ref, Cust Ref, Excl From Inv & Reps, Exported, Clear?
- Should a customer's contacts also go into the Contact Book?
- Still open from earlier rounds: side-menu highlight while a record is open; admin pages; go-live items (TOURS_AUTO, review secrets, PINs, welcome tour); Units On Shelf card and "Other length" option.
- Known small issues to raise: search with a shared code (or once offcuts exist) opens the first / newest match; money below zero shows "£-67.26"; Movements on a phone hides the Item column; Book Into Stock with too few bars records more than it takes; the Alerts tile only counts sample data.
