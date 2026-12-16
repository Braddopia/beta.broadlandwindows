/* data/sources/api-source: the bridge to the future Microsoft 365 backend. Not switched on yet: data-source.js
   switches to it with setSource(apiSource({ baseUrl, getToken })) once the backend exists. Pages and business rules
   do not change (docs/production-backend-plan.md has the whole plan).

   What it expects of the backend:
   - sign-in: Microsoft Entra ID (MSAL already does this in features/sign-in); every request carries the access token,
     and the server takes the account type from Entra app roles and checks the same permission names as
     domain/permissions.js ('money', 'manage')
   - GET  /snapshot                everything this account may see, as one JSON copy (start-up and after a change)
   - PUT  /snapshot                write a restored backup over everything (administrators only)
   - POST /changes  { changes }    only what changed since the last save (data/changes.js): records as
                                   { collection, id, op: 'put'|'delete', data, baseVersion } and settings as
                                   { key, op: 'set', data }. 200 when all were saved; 409 with { conflicts: [...] }
                                   when someone else saved one of the same records first (baseVersion is old)
   - GET  /changes?since=cursor    { cursor, changed }: whether anyone else saved since; polled, see subscribe()
   - photos and files: SharePoint/OneDrive or blob storage behind short-lived links, never public (to do)

   (v19.18.83) Nothing typed is lost to a dropped connection: changes that could not be sent wait in an outbox and go
   with the next save (a newer change to the same record replaces the waiting one), and every failure is reported, so
   the page says "Could not save" instead of carrying on as if it had. */

/** the outbox key of a change: one entry per record or setting, so only its newest change is sent */
const keyOf = (c) => (c.key != null ? 'set:' + c.key : c.collection + ':' + c.id);

/** @returns {import('./data-source.js').DataSource} */
export function apiSource({ baseUrl, getToken, fetchFn = (...a) => fetch(...a), pollMs = 15000 }) {
  const call = async (path, init = {}) => {
    const token = await getToken();
    const r = await fetchFn(baseUrl + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...(init.headers || {}) },
    });
    if (r.status == 409) {
      const body = await r.json().catch(() => ({}));
      const n = (body.conflicts || []).length || 1;
      const e = new Error(
        `Someone else saved ${n == 1 ? 'this record' : n + ' of these records'} first. Reload to see their changes.`
      );
      e.conflicts = body.conflicts || [];
      throw e;
    }
    if (r.status == 401 || r.status == 403)
      throw new Error('Your sign-in has run out or does not allow this. Sign in again.');
    if (!r.ok) throw new Error('The online service said ' + r.status + '. Try again in a moment.');
    return r.status == 204 ? null : r.json();
  };
  const notYet = () => Promise.reject(new Error('The online data service is not connected yet'));
  /** changes that have not reached the server yet, oldest first */
  const outbox = new Map();
  return {
    name: 'Online (Microsoft 365)',
    savedSize: () => 0,
    /** how many changes are still waiting to be sent (shown when the connection is down) */
    waiting: () => outbox.size,
    readAll: () => call('/snapshot').then((x) => (x ? JSON.stringify(x) : null)),
    /* the whole copy is only ever written by a restore; everyday saves go through saveChanges */
    saveAll: (json) => call('/snapshot', { method: 'PUT', body: json }).then(() => {}),
    replaceAll: (json) => call('/snapshot', { method: 'PUT', body: json }).then(() => {}),
    saveChanges(changes) {
      (changes || []).forEach((c) => {
        const k = keyOf(c),
          was = outbox.get(k);
        /* a record changed twice while offline keeps the version it was based on the first time */
        outbox.delete(k);
        outbox.set(k, was && c.baseVersion != null ? { ...c, baseVersion: was.baseVersion } : c);
      });
      if (!outbox.size) return Promise.resolve();
      if (typeof navigator != 'undefined' && navigator.onLine === false)
        return Promise.reject(new Error('No internet: ' + outbox.size + ' change(s) will be saved when it is back.'));
      const sending = [...outbox.entries()];
      return call('/changes', { method: 'POST', body: JSON.stringify({ changes: sending.map(([, c]) => c) }) }).then(
        () => {
          /* only what was sent leaves the outbox: a change made while sending stays for the next save */
          sending.forEach(([k, c]) => outbox.get(k) === c && outbox.delete(k));
        }
      );
    },
    subscribe(onChange) {
      let cursor = '',
        stop = false;
      const tick = () =>
        stop
          ? null
          : call('/changes?since=' + encodeURIComponent(cursor))
              .then((x) => {
                if (!x) return;
                if (x.changed && cursor) onChange(null);
                cursor = x.cursor || cursor;
              })
              .catch(() => {
                /* offline or signed out: try again next time */
              });
      tick();
      const t = setInterval(tick, pollMs);
      return () => {
        stop = true;
        clearInterval(t);
      };
    },
    putPhotos: notYet,
    getPhotos: notYet,
    removePhotosExcept: () => Promise.resolve(0),
  };
}
