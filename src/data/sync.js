/* data/sync: keeping this tab in step when another tab (later: another person) saves.
   A newer copy is never swapped in while a popup is open; it waits until the popup closes. */
import { emit, on } from '../core/events.js';
import { source } from './sources/data-source.js';
import { noteSeen } from './changes.js';
import { replaceState, setBase } from './state.js';
import { saving } from './persistence.js';
import { parseJson } from '../core/safe-json.js';

let pending = false,
  busy = () => false;

/** the screen tells us how to know the person is in the middle of something (a popup is open) */
export function setBusyCheck(fn) {
  busy = fn;
}

const apply = (json) => {
  try {
    const n = parseJson(json);
    if (!n || !Array.isArray(n.items)) return;
    /* (v19.18.32) a save of this window's is still on its way: it merges the other copy in, so wait for it */
    if (saving()) {
      pending = true;
      return;
    }
    setBase(n._rev, n._saved);
    replaceState(n);
    noteSeen(n);
    emit('data-replaced');
  } catch (x) {}
};

/** read the saved copy again and show it (or wait if a popup is open) */
export function syncPull() {
  source.readAll().then((json) => {
    try {
      const n = parseJson(json);
      if (!n || !Array.isArray(n.items)) return;
      if (busy() || saving()) {
        pending = true;
        return;
      }
      pending = false;
      setBase(n._rev, n._saved);
      replaceState(n);
      noteSeen(n);
      emit('data-replaced');
    } catch (x) {}
  });
}

/** called when a popup closes: catch up with any save we held back */
export function syncIfPending() {
  if (pending) setTimeout(syncPull, 0);
}

/* start-up step (run once by main.js) */
export function listenForOtherTabs() {
  /* a copy that arrived while this window was saving is read once the saves are done */
  on('saves-done', () => syncIfPending());
  source.subscribe((json) => {
    if (json != null) return apply(json);
    if (busy()) {
      pending = true;
      return;
    }
    syncPull();
  });
}
