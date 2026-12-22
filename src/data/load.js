/* data/load: reads the saved copy of the app data at start-up (or demo data when there is none). */
import { KEY } from '../config/constants.js';
import { blank, seed } from './seed.js';
import { replaceState, setBase, state } from './state.js';
import { emit } from '../core/events.js';
import { noteSeen } from './changes.js';
import { parseJson } from '../core/safe-json.js';

export function load() {
  /* two copies may exist (browser database and localStorage): use the most recently saved one */
  let raw = typeof window.__BOOT == 'string' ? window.__BOOT : null,
    ls = null;
  try {
    ls = localStorage.getItem(KEY);
  } catch (e) {}
  window.__BOOT = null;
  const at = (j) => {
    const m = /"_saved":(\d+)/.exec(j ? j.slice(-60) : '');
    return m ? +m[1] : 0;
  };
  if (!raw || (ls && at(ls) > at(raw))) raw = ls || raw;
  if (raw) {
    try {
      replaceState(parseJson(raw));
    } catch (e) {
      /* never silently throw data away: keep the unreadable copy */
      try {
        localStorage.setItem(KEY + '_unreadable_' + Date.now(), raw);
      } catch (x) {}
      setTimeout(() => emit('notice', 'Saved data could not be read. A copy was kept and demo data loaded.'), 1800);
    }
  }
  /* nothing saved yet: the sample records (demo build), or nothing at all (production build, data/seed.js blank) */
  if (!state || typeof state != 'object' || !Array.isArray(state.items))
    replaceState(typeof APP_SAMPLE == 'undefined' || APP_SAMPLE ? seed() : blank());
  window.__BOOT_AT = +state._saved || 0;
  setBase(state._rev, state._saved);
  noteSeen(state);
}
/* start-up step (run once by main.js) */
export function defineCurrentUser() {
  /* ---- the signed-in person ---- */
  Object.defineProperty(window, 'USER', {
    get: () => (window.SSO && SSO.name) || (state.profile && state.profile.name) || 'Unknown',
  });
}
