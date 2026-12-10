# Plan: Broadland CRM in production on an Azure backend

**Status (v19.18.58):** Phase 1 done (see `docs/adr/0006-azure-backend-and-change-tracking.md`). Phase 2 is the owner's Azure setup.

## Context
The CRM today runs entirely in the browser. Every device keeps its own copy of all the data in IndexedDB, and other people never see it. The PINs, the approved sign-in list and the audit log all live in that same copy, so anyone using a device can change them. The code itself says these checks "are not a security boundary".

The aim is to make the CRM usable for real: one shared database, proper Microsoft 365 sign-in, and permissions enforced by a server. The screens should stay as they are.

**Decisions made:**
- **Backend:** Azure + Azure SQL.
- **Data:** start fresh. There is no device data to import.
- **Offline:** read-only. The last data shows with no signal, but saving needs a connection.

## Survey: what helps and what blocks

**Already in place**
- **Clear layers.** The code is split into core, config, data, domain, ui and features, and lint enforces the split. The business rules in `src/domain/` (23 files, unit-tested) use no page and no storage, so the server can reuse them.
- **One place for data access.** `src/data/sources/data-source.js` is the single storage interface, and `setSource()` swaps it. `api-source.js` is a stub for a backend (ADR 4).
- **Record stamps.** `src/data/repository.js` stamps every record with `_meta` (created/updated by, `version`). That gives the server what it needs for "someone else saved this first" checks.
- **One permission check.** `src/domain/permissions.js` `can()` and `src/config/roles.js` `PERMISSIONS` (`money`, `manage`, `schedule`) are the one rule set. The server can import the same file.
- **Microsoft sign-in code.** It already exists (MSAL, `src/features/sign-in/sign-in.js`), but it only names the user; nothing checks the token.
- **Lower layers report through events.** They `emit('notice' | 'data-replaced')`, so a server error can show without new plumbing.

**Blocking production**
1. **Whole-copy saves.** `store()` (149 calls) writes the entire data set as one JSON text (`persistence.js`). Cross-tab merging (`merge.js`) is last-writer-wins per record, with nothing on a server.
2. **Writes that skip the repository.** About 30 writes go straight to `state` (`state.items.push`, `state.notes`, `state.deliveries`, `state.stockLists = …`, etc.), so they get no `_meta`. There are also settings-like objects (`auth`, `seq`, `brand`, `stockLists`, `covers`, `dash`, …) that are not lists.
3. **Security lives in the shared data.** PIN hashes and the approved-email list are in `state.sec` / `state.auth`. The role comes from a device setting (`data/session.js`). The audit log is written by the client.
4. **Numbers made on the device.** Contract and call numbers come from `state.seq`, so two people could get the same number.
5. **Photos and files stay on the device.** Photos are only in the browser database (`data/photos.js`), and files covers are in state.
6. **Sample data on first run.** The seed data (`data/seed.js`, `sample-stock.js`) and sample-only migrations run when no data is found.
7. **Hosting.** The app is public on GitHub Pages. Its security policy (CSP) only allows `connect-src https:`, which is fine, but there is no API address configured.

## Target design
- **Front end:** the same single-file app, built by `scripts/build.mjs`, hosted on **Azure Static Web Apps**. That gives a custom domain, HTTPS, and staging and production slots.
- **API:** Node (Azure Functions in the same Static Web App, or App Service), in a new `server/` folder in this repo. It imports `src/domain/*`, `src/config/roles.js` and `src/data/sanitize.js` directly, so the same rules run on both sides.
- **Sign-in:** Entra ID only. The SPA app registration plus an API scope, and **app roles** Administrator / Staff / Beta that map to today's `ROLES` keys. The server checks the token on every call.
- **Azure SQL tables:**
  - `Records(collection, id, version, data JSON, updatedAt, updatedBy, deletedAt)`: one row per record. This mirrors today's lists, so no screen changes.
  - `Settings(key, data, version)`: the non-list objects.
  - `Sequences`: numbering.
  - `Audit`: append-only, written only by the server.
  - `Files`: metadata. The files themselves go in Blob storage, reached through short-lived signed (SAS) links.
  - Later, hot collections (contracts, items) can move into proper columns for reports.
- **API endpoints:**
  - `GET /api/bootstrap`: everything the account may see, plus a change cursor. Money fields are removed for accounts without `can('money')`.
  - `POST /api/changes`: a batch of `{collection, id, op, data, expectedVersion}`. It returns the server copies, or a **409** listing conflicts.
  - `GET /api/changes?since=cursor`: other people's changes. The app polls about every 15s and on window focus.
  - `POST /api/files` and `GET /api/files/:id`: signed upload and download links.
  - `POST /api/numbers/:kind`: the next contract or call number.
- **Offline:** the last bootstrap plus changes are kept in IndexedDB as a read-only cache, and the service worker keeps the app itself. While offline, a banner shows and save actions are refused with a message (a `need('online')` guard).

## Phases

**Phase 1: client groundwork.** No backend needed; it can ship now, all tested.
- Route every write through repositories:
  - Replace the ~30 direct `state.*` writes with `repo(...).add/changed/remove`.
  - Add a `settings` repository (`get/set` with version) for the non-list objects.
  - Add a lint rule that forbids `state.<x>.push/unshift/splice` and `state.<x> =` outside `src/data/`.
- **Change tracking:** the repository records `{collection, id, op}` in a dirty set, so `store()` can send only what changed. IndexedDB keeps saving the whole copy until the switch.
- Move numbering behind one async function in `src/domain/numbering.js` (later served by the API).
- Add a build flag `--production` that skips the seed and sample migrations, so production starts empty.

**Phase 2: Azure setup.** These are your steps; I'll provide a guided checklist.
- Azure subscription and resource group (UK South).
- Static Web App, Azure SQL (serverless tier), Storage account, Application Insights.
- Entra app registrations (SPA and API) with the three app roles, assigned to staff.
- Secrets go in GitHub Secrets and the Azure configuration, **never in chat**.

**Phase 3: API MVP** (`server/`)
- Database creation scripts.
- The endpoints above, each starting with token check → role → `can()` → `SAFE.*` validation → version check → write → audit row.
- Server-side numbering and signed file links.
- Tests:
  - unit tests;
  - integration tests against SQL Server in Docker (Azure SQL Edge) and Azurite for blobs, in CI.

**Phase 4: connect the app**
- Implement `apiSource` against the endpoints:
  - `readAll` becomes bootstrap;
  - saves send the dirty batch;
  - `subscribe` polls `/changes`;
  - photos go through signed links.
- `persistence.js` handles a 409 by showing "Someone else changed this record", with Reload / Keep mine (Keep mine resends with the new version).
- Choose the source at start-up: API when an API address is configured, IndexedDB otherwise. The demo and tests keep working unchanged.

**Phase 5: sign-in and roles**
- Microsoft sign-in becomes required in production; the account type comes from the token's app role.
- The production build drops Switch Account / PINs / the approved list / Google sign-in; they stay in the demo build.
- Idle sign-out stays. Cached data is cleared on sign-out.

**Phase 6: hardening and go-live**
- **Backups:** Azure SQL point-in-time restore (7–35 days), plus soft delete on blobs.
- **Monitoring:** Application Insights alerts.
- **CSP:** `connect-src` limited to the API and Microsoft sign-in.
- **API limits:** rate limiting and request size caps.
- **GDPR:** the privacy notice, retention periods, and staff export/delete requests handled on the server.
- **Releases:** staging → production slots, deployed by CI after `npm run check`.
- **CLAUDE.md go-live list:** tours on, review secrets, welcome-tour setting off.
- **Pilot:** a few staff on staging, then everyone.

## Files most affected
- `src/data/sources/api-source.js` (full implementation), `src/data/persistence.js`, `src/data/sync.js`, `src/data/repository.js` (dirty set, settings repo), `src/data/load.js`, `src/data/photos.js`.
- `src/features/sign-in/sign-in.js`, `src/features/auth/*`, `src/data/session.js`.
- `src/domain/numbering.js`; `scripts/build.mjs` (production flag, API address, CSP).
- The ~30 direct-write sites, for example in `src/features/stock/*`, `src/features/messages/*`, `src/features/files/files.js`, `src/integrations/*` and `src/features/deliveries`.
- New: `server/` (API, SQL scripts, tests) and a CI deploy workflow.

## Verification
- `npm run check` and `npm run test:visual` stay green in every phase. The demo build still runs on IndexedDB.
- A new Playwright project runs the e2e suite against a local API (Docker SQL + Azurite) with a test sign-in token. It covers:
  - two browser contexts editing the same record → conflict message;
  - `context.setOffline(true)` → data still shows and saving is refused;
  - a Staff token never receives money fields;
  - API calls without a valid token or role get 401/403.
- Staging smoke test on Azure with real Microsoft accounts before the production switch.

## Still to decide later (not blocking)
- Hosting the front end on Azure Static Web Apps vs keeping GitHub Pages for the demo only (recommend: both, demo on Pages).
- Whether AdminBase data gets imported later; that would be a separate import tool.
