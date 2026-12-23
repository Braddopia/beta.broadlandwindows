# Broadland Windows CRM

Single-file HTML CRM. Edit `src/` (css, js, assets, `src/app/` for the desktop app), then run `npm run build` to write `dist/Broadland-Windows-CRM-<version>.html`, the root `index.html`, and the desktop-app files beside it (`manifest.webmanifest`, `sw.js`, `app-sun-*.png`, `version.json`). Never hand-edit those generated files or `dist/`. Run `npm run check` (lint, unit tests, build, behaviour tests) before pushing; `npm run test:visual` compares screenshots with local baselines (`npm run test:visual:update` to create them).

Code layout (ES modules, bundled by esbuild into the one HTML file; imports only point down the layers, and `npm run lint` enforces it for every layer below features/; ui/shell is the one exception):
- `src/core/` generic helpers (DOM, escaping, `html```, dates, formatting, actions, `events` on/emit) · `src/config/` fixed lists, colours, roles and permissions
- `src/data/` the in-memory `state`, loading, saving (`store()`), cross-tab `sync`, photos, `audit`, `repository` (add/change/remove records with `_meta` stamps), `sources/` (where data lives: IndexedDB today, `api-source.js` stub for the Microsoft 365 backend)
- `src/domain/` business rules with no DOM or storage (unit-tested in `tests/unit`), including `permissions.js` (`can('money')`, `can('manage')`, `canSee(view)`)
- `src/ui/` shared building blocks: popups, forms (`fieldControl()` draws every box), components. `ui/shell/` is the app shell and the one part of `ui/` allowed to import pages.
- `src/features/<area>/` one folder per part of the app · `src/print/` printed documents · `src/start/` start-up migrations and first draw
- `src/main.js` registers every exported function as a button action and runs start-up steps in order. Nothing runs at import time: start-up code goes in an exported function called from `main.js`.
- Lower layers never call the UI: they `emit('notice', text)`, `emit('data-replaced')` or `emit('photos-loaded')`, and `ui/shell/data-events.js` answers.
- Buttons use `onClick('fn', ...args)` / `onEvent('onchange', 'fn', ...)` / `rowClick('fn', ...)`; never inline `onclick=` (the security policy blocks it).
- When a shared ui/ piece needs a page, the page plugs in at start-up (`plugInForms`, `plugInRecordWindow`) instead of ui/ importing it.
- To change another module's variable, call a setter it exports (e.g. `setView`, `replaceState`, `setRoleValue`); imports are read-only.

Rules for code in `src/`:
- Every value put into HTML goes through `esc()`, or is passed to a handler with `onClick()` / `onEvent()`. New or rewritten markup uses the `html`` ` tag (`src/core/html.js`), which escapes every `${value}` itself; use `raw()` only for markup the app built. Older templates move to `html`` ` when they are next touched. Form boxes are drawn only by `fieldControl()` (`src/ui/forms/fields.js`).
- User input is cleaned with `SAFE.*` before it is stored.
- Add, change and remove records through `data/repository.js` (`repos.contracts.add(c)`, `repos.contracts.changed(c)`), then save with `store()` and record the change with `audit()`.
- Check permissions with `can()` (or `need()` to also show a message) inside every action, not only when hiding buttons.
- No personal data in the repo: sample names only.
- Every change to how the app looks, moves or is used follows the 20 UX and animation principles in `docs/UX-PRINCIPLES.md`; shared motion settings live in `src/css/08-motion.css`.

## Before going live

- Turn the tours back on: set `TOURS_AUTO = true` in `src/features/tour/tour.js`. The welcome tour (first ever visit) and each tab's first-visit tour are built and tested but switched off while the site is being designed; the ? button still plays them.
- Set up the live review figures: add the GitHub Actions secrets `GOOGLE_PLACES_KEY` and `GOOGLE_PLACE_ID` (Google Cloud, Places API (New)) and `TRUSTPILOT_API_KEY` (Trustpilot Business), and optionally the variable `TRUSTPILOT_DOMAIN` (GitHub: Settings, Secrets and variables, Actions). Then run the "Daily website figures" workflow by hand and check `reviews.json` appears on `main`. Never ask for keys in chat.
- Turn off "Show the welcome tour every time" in Admin Console, Testing Tools, and change any account PINs still set to 1234.

## Social media review posts (owner's rules)

The posts live on the owner's "Broadland review posts" Claude canvas, not in this repo. 1080 x 1350, one per month.
- Never use the sash window photo (`uploads/2025/05/hard-scaled.webp` on the company website, white sash window in a brick and flint wall) or the white modern house (`uploads/2025/07/Windows-Norfolk1.webp`) or the brick gable window house (`uploads/2025/07/Windows-Norwich.webp`, `uploads/2025/04/win.webp`) anywhere again.
- No door installation photos unless the owner supplies one with the review or approves it. Check crops for doors in the background.
- No illustrations. Navy or brand blue backgrounds, either with subtle lighter/darker diagonal bands of the same blue (no squares, no curves) or with a navy-tinted photo; never a full-colour photo with text below it, a photo cut on a slant or into a corner, or bands over a photo (owner rejected these); yellow only for the stars and the reviewer's name, never as a block or strip.
- White logo, centred, same size and position on every post. Text centred, never crowded into a box.
- Under the stars: "From Trustpilot DD/MM/YY" (or Google, wherever the review was left). Name after a dash. All text in Arial, regular weight, never big and bold. Review text is 33px on every post, however short the review, and every review ends with a full stop; the "- Name" line is always 32px. Posts alternate: colour background, photo, colour background, photo. Never run the same review site in consecutive months: prefer 2026 or newer reviews, alternating Google and Trustpilot; new reviews arrive as notification emails in the owner's Outlook folder "Broadland Reviews" (Trustpilot, with the star rating; Trusted Trader, with no rating or name, so check the rating and sign those "- Customer"; never use a customer name taken from an internal email note); ReferenceLine (newest is 2022) is a stand-in only (ReferenceLine gives no names, so sign those "- Customer, <postcode area>" and use only reviews scored 10/10 throughout). In review text always write "Broadland Windows" with both capitals, and products in lower case (french doors, bifold doors). Boards are named by month only. Use only real review wording, names and dates; the owner allows Google reviews (word for word, with dates, in the Trustindex widget on the company home page).

## Agent skills

### Issue tracker

Issues live in GitHub Issues for Braddopia/beta.broadlandwindows, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
