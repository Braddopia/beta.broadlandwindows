# 6. Azure backend, and saves as a list of changes

**Status:** accepted (v19.18.58). Phase 1 of `docs/production-backend-plan.md` is done; phases 2-6 are to come.

**Context.** The CRM is going into real use, with one shared database, Microsoft 365 sign-in and permissions checked by a server. The owner chose:
- Azure with Azure SQL;
- starting with no data (nothing on devices is imported);
- read-only use when there is no signal.

**Decision.**
- **What changed is worked out at save time.** `data/changes.js` compares each record with the copy last saved, loaded or synced, instead of every page marking what it changed.
  - It catches every in-place edit without touching each page.
  - It stamps `_meta` when the repository did not.
  - It returns `{collection, id, op, data, baseVersion}` for records and `{key, op:'set', data}` for settings.
  - A source with `saveChanges(changes, state)` (the API, later) gets that list. IndexedDB still saves the whole copy.
- **Lists are only changed through `data/repository.js`.** Lint stops `state.<list>.push/unshift/splice` outside `src/data/` and `src/start/`.
  - Stock rows now always have an id (`uid`), so they merge one row at a time like every other record.
- **Contract, lead and call numbers come only from `numNext()`** (`domain/numbering.js`), so the server can hand them out later.
- **`npm run build:production`** writes `dist/production/` with `APP_SAMPLE=false`: no sample data and no sample-only migrations.
- **Merging:** a record changed after it was deleted (for example by Undo) is kept.

**Consequences.**
- The API (phase 3) can take a batch of changes with version checks, and return 409 for conflicts.
- Pages do not change when the app switches from IndexedDB to the API.
- Suppliers and review quotes still have no ids, so they are saved whole as settings.
