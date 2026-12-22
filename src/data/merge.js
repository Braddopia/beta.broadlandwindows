/* data/merge: (v19.18.32, the owner's rule: nothing made on one copy of the CRM may be lost because another copy
   saved) when this window saves but another window (another tab, the desktop app, or an older version still open)
   has saved since this window last loaded, the two copies are merged record by record instead of this window's copy
   simply replacing the other.

   For each list of records (objects with an id or uid):
   - in both copies: the one changed last wins (record._meta.updatedAt; a tie keeps this window's);
   - in one copy only: kept, unless the other copy's deletion list (_deleted, written by repository remove() and
     data/changes.js) says it was deleted there after its last change. When in doubt, keep.
   Anything that is not a list of records (settings, counters) keeps this window's value, as a save always did; keys
   only in the saved copy are kept. The two deletion lists are joined. */

import { safeKey } from '../core/safe-json.js';

export const idOf = (r) => (r && typeof r == 'object' ? (r.id ?? r.uid ?? null) : null);
const hasKey = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const changedAt = (r) => (r && r._meta ? +r._meta.updatedAt || +r._meta.createdAt || 0 : 0);

/** a list whose items are all records with an id */
export const isRecords = (L) => Array.isArray(L) && L.every((r) => idOf(r) != null);

/** merge one list: `saved` is the copy on disk, `mine` this window's; `goneSaved` / `goneMine` the ids each copy
    deleted from this list */
export function mergeList(saved, mine, goneSaved = {}, goneMine = {}) {
  const S = new Map(saved.map((r) => [String(idOf(r)), r])),
    M = new Map(mine.map((r) => [String(idOf(r)), r])),
    out = [];
  /* the saved order first (with this window's newer copies in place), then records only this window has */
  saved.forEach((a) => {
    const k = String(idOf(a)),
      b = M.get(k);
    if (b) out.push(changedAt(a) > changedAt(b) ? a : b);
    /* (v19.18.58) a record changed after it was deleted (put back with Undo) is kept */ else if (
      !(k in goneMine) ||
      changedAt(a) > +goneMine[k]
    )
      out.push(a);
  });
  mine.forEach((b, i) => {
    const k = String(idOf(b));
    if (S.has(k) || (k in goneSaved && changedAt(b) <= +goneSaved[k])) return;
    /* newest-first lists put a new record at the top; keep it there */
    if (i == 0) out.unshift(b);
    else out.push(b);
  });
  return out;
}

/** join two deletion lists ({ list: { id: when } }), dropping entries over 60 days old */
export function mergeGone(a = {}, b = {}, now = Date.now()) {
  const out = {},
    old = now - 60 * 864e5;
  /* the lists come from saved data: a key such as "__proto__" would otherwise write onto Object.prototype */
  [a, b].forEach((G) =>
    Object.entries(G && typeof G == 'object' ? G : {}).forEach(([list, ids]) => {
      if (!safeKey(list)) return;
      Object.entries(ids && typeof ids == 'object' ? ids : {}).forEach(([id, at]) => {
        if (+at < old || !safeKey(id)) return;
        const L = hasKey(out, list) ? out[list] : (out[list] = {});
        L[id] = Math.max(+at || 0, (hasKey(L, id) && L[id]) || 0);
      });
    })
  );
  return out;
}

/** merge this window's data (`mine`) into the copy saved by another window (`saved`). Returns the merged data and
    how many records came from the other copy. */
export function mergeState(saved, mine) {
  const out = Object.fromEntries(Object.entries(saved).filter(([k]) => safeKey(k))),
    gS = saved._deleted || {},
    gM = mine._deleted || {};
  let theirs = 0;
  Object.keys(mine).forEach((k) => {
    if (k == '_deleted' || !safeKey(k)) return;
    const a = saved[k],
      b = mine[k];
    if (Array.isArray(a) && Array.isArray(b) && (a.length || b.length) && isRecords(a) && isRecords(b)) {
      const m = mergeList(a, b, gS[k], gM[k]),
        own = new Set(b);
      theirs += m.filter((r) => !own.has(r)).length;
      out[k] = m;
    } else out[k] = b;
  });
  out._deleted = mergeGone(gS, gM);
  return { data: out, theirs };
}
