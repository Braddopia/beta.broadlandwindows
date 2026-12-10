/* data/changes: (v19.18.58, step 1 of the production plan, docs/production-backend-plan.md) works out what changed in
   the app data since it was last saved, record by record, so a backend can be sent only those records.

   It compares each record (an object with an id or uid, in a list of them: leads, contracts, items...) and each other
   value (settings such as stockLists, dash, seq) with the copy seen at the last save. It catches every change, whether
   or not the page called repository changed(), so nothing has to remember to report itself:
   - a changed record that was not stamped by the repository is stamped here (_meta updated by whom, when, version + 1),
     so merging two windows (data/merge.js) always knows which copy is newer;
   - a record missing from its list since the last save is a delete, and goes into _deleted (as repository remove()
     does), so a merge never brings it back;
   - a new record without _meta gets one.

   takeChanges() returns the changes as { collection, id, op: 'put' | 'delete', data, baseVersion } for records and
   { key, op: 'set', data } for other values. baseVersion is the version the change was made on, which a backend checks
   so two people saving the same record get a clear message. Nothing is tracked until startTracking() (after the
   start-up migrations), and noteSeen() takes a whole new copy as seen (start-up, another window's copy, a restore). */
import { idOf, isRecords } from './merge.js';
import { state } from './state.js';

/* bookkeeping, not data: never sent as changes */
const SKIP = new Set(['_saved', '_rev', '_deleted']);

let tracking = false,
  /** key -> { rows: Map(id -> { j, v }) } for a list of records, or { j } for any other value */
  seen = new Map();

const verOf = (r) => (r && r._meta ? +r._meta.version || 0 : 0);

/** take this copy of the data as the starting point: nothing in it counts as a change */
export function noteSeen(data) {
  seen = new Map();
  if (!data || typeof data != 'object') return;
  Object.keys(data).forEach((k) => {
    if (SKIP.has(k)) return;
    const v = data[k];
    if (Array.isArray(v) && v.length && isRecords(v))
      seen.set(k, { rows: new Map(v.map((r) => [String(idOf(r)), { j: JSON.stringify(r), v: verOf(r) }])) });
    else seen.set(k, { j: JSON.stringify(v) });
  });
}

/** start tracking from this copy (main.js calls it once the start-up migrations have run) */
export function startTracking(data) {
  noteSeen(data);
  tracking = true;
}
/* start-up step (run once by main.js, after the start-up migrations) */
export function startTrackingNow() {
  startTracking(state);
}
/** stop tracking (tests, and while a backup is being restored) */
export function stopTracking() {
  tracking = false;
  seen = new Map();
}

function stamp(r, isNew, who, now) {
  const m = r._meta && typeof r._meta == 'object' ? r._meta : {};
  if (isNew && !m.createdAt) {
    m.createdAt = now;
    m.createdBy = who;
  }
  m.updatedAt = now;
  m.updatedBy = who;
  m.version = (+m.version || 0) + 1;
  r._meta = m;
}

/** what changed since the last call (or startTracking / noteSeen). Stamps changed records the page did not stamp and
    records deletes in data._deleted. Returns [] while not tracking. */
export function takeChanges(data, { who = 'Unknown', now = Date.now() } = {}) {
  if (!tracking || !data || typeof data != 'object') return [];
  const out = [],
    next = new Map();
  Object.keys(data).forEach((k) => {
    if (SKIP.has(k)) return;
    const v = data[k],
      before = seen.get(k);
    if (Array.isArray(v) && (v.length || (before && before.rows)) && isRecords(v)) {
      const old = (before && before.rows) || new Map(),
        rows = new Map();
      v.forEach((r) => {
        const id = String(idOf(r)),
          was = old.get(id);
        let j = JSON.stringify(r);
        if (!was || was.j != j) {
          /* a record put back after being deleted (Undo) is no longer deleted, and counts as changed now */
          const G = !was && data._deleted && data._deleted[k],
            revived = !!(G && id in G);
          if (revived) delete G[id];
          /* the page changed it without the repository stamping it: stamp it here */
          if (revived || (!was ? !r._meta : verOf(r) == was.v)) {
            stamp(r, !was, who, now);
            j = JSON.stringify(r);
          }
          out.push({ collection: k, id, op: 'put', data: r, baseVersion: was ? was.v : 0 });
        }
        rows.set(id, { j, v: verOf(r) });
      });
      old.forEach((was, id) => {
        if (rows.has(id)) return;
        const G = (data._deleted = data._deleted || {}),
          L = (G[k] = G[k] || {});
        if (!(id in L)) L[id] = now;
        out.push({ collection: k, id, op: 'delete', baseVersion: was.v });
      });
      next.set(k, { rows });
    } else {
      const j = JSON.stringify(v);
      if (!before || before.j != j) out.push({ key: k, op: 'set', data: v });
      next.set(k, { j });
    }
  });
  /* a value removed altogether */
  seen.forEach((_, k) => {
    if (!next.has(k) && !(k in data)) out.push({ key: k, op: 'set', data: undefined });
  });
  seen = next;
  return out;
}
