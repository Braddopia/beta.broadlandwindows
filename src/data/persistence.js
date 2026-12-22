/* data/persistence: saving. store() writes the app data through the data source (data/sources).
   New photos go to the photo store first, so the main save stays small.
   (v19.18.32, the owner's rule) Nothing made in one window may be lost because another window saved: before writing,
   a save looks at the copy on disk, and if another window (another tab, the desktop app, or an older version still
   open) has saved since this window last loaded, the two are merged record by record (domain/merge.js) and this
   window takes in the other's records too. Saves run one after another, and a restart waits for them (whenSaved). */
import { emit } from '../core/events.js';
import { parseJson } from '../core/safe-json.js';
import { takeChanges, noteSeen } from './changes.js';
import { mergeState } from './merge.js';
import { phBack, phOut, phPutMany, photosOff } from './photos.js';
import { source } from './sources/data-source.js';
import { savedBase, savedStamp, setBase, state } from './state.js';

let chain = Promise.resolve(),
  queued = 0,
  held = false,
  /** (optimisation) a save waiting its turn, not started yet. It writes the data as it is when it starts, so a store()
      made while it waits joins it instead of queueing a second, identical write */
  waiting = null;
/** (v19.18.32) a backup is being restored: no more saves from this window until it reloads */
export function holdSaves() {
  held = true;
}

/** when the copy on disk (raw) is newer than the one this window last loaded or saved, merge it in */
function mergeFrom(raw) {
  if (typeof raw != 'string') return;
  /* (optimisation) a copy this window wrote ends with its save time and save number, so most saves can see that nothing
     new is on disk from the last few characters, without reading the whole copy back in */
  const tail = /"_saved":(\d+),"_rev":(\d+)}$/.exec(raw.slice(-80));
  if (tail && +tail[2] <= savedBase && +tail[1] == savedStamp) return;
  let other;
  try {
    other = parseJson(raw);
  } catch (e) {
    return;
  }
  if (!other || !Array.isArray(other.items)) return;
  const at = +other._rev || 0;
  /* nothing new on disk: the same save number and the same save time as this window last saw (an older version does
     not count saves, but it does stamp the time) */
  if (at <= savedBase && +other._saved == savedStamp) return;
  const { data, theirs } = mergeState(other, state);
  /* the lists are swapped in place, so a window still open keeps hold of its own records */
  Object.keys(data).forEach((k) => {
    if (k != '_saved' && k != '_rev') state[k] = data[k];
  });
  state._rev = Math.max(+state._rev || 0, at);
  if (theirs) setTimeout(() => emit('data-replaced'), 0);
}
/** this window's copy, ready to write: the save number raised by one and put last */
function nextCopy() {
  const rev = Math.max(+state._rev || 0, savedBase) + 1;
  delete state._rev;
  state._rev = rev;
  const j = JSON.stringify(state);
  setBase(rev, state._saved);
  return j;
}

/** save everything now (call after every change; record the change with audit() too). store({ replace: true }) writes
    this window's copy as it is, without taking in another window's (starting again with fresh sample data) */
export function store(opt) {
  if (held) return;
  const replace = !!(opt && opt.replace === true);
  try {
    delete state._saved;
    state._saved = Date.now();
    const fresh = phOut();
    if (waiting && waiting.replace === replace) {
      waiting.N.push(...fresh);
      return;
    }
    const me = { replace, N: fresh };
    waiting = me;
    queued++;
    const job = () => {
      if (waiting === me) waiting = null;
      const N = me.N;
      return (
        N.length
          ? phPutMany(N).catch(() => {
              /* new photos could not go to the photo store: they stay inside the record */
              photosOff();
              phBack(N);
            })
          : Promise.resolve()
      )
        .then(() => {
          if (held) return;
          /* read what is on disk, merge it in and write, all in one step where the source can (no other window can
             save in between) */
          /* (v19.18.58) what this window changed since its last save, record by record: records the page changed
             without stamping are stamped, and deletes are noted, before another window's copy is merged in. A
             backend source takes just these changes (saveChanges); the browser database still saves the whole copy */
          const who = { who: typeof USER == 'string' ? USER : 'Unknown' };
          if (source.saveChanges) return source.saveChanges(takeChanges(state, who), state);
          /* all in one go, with nothing able to run in between: this window's changes, then the other window's
             records merged in and taken as seen (they are not this window's changes) */
          const merged = (raw) => {
            takeChanges(state, who);
            if (!replace) mergeFrom(raw);
            noteSeen(state);
            return nextCopy();
          };
          if (source.saveWith) return source.saveWith(merged);
          return source.readAll().then((raw) => source.saveAll(merged(raw)));
        })
        .catch((e) => emit('notice', 'Could not save: ' + (e && e.message)))
        .finally(() => {
          queued--;
          if (!queued) emit('saves-done');
        });
    };
    chain = chain.then(job, job);
  } catch (e) {
    emit('notice', 'Could not save: ' + e.message);
  }
}

/** true while a save is still on its way to the disk */
export const saving = () => queued > 0;
/** resolves once every save started so far has been written (a restart waits for this) */
export const whenSaved = () => chain.then(() => new Promise((ok) => setTimeout(ok, 60)));

/** size of the last save in characters (Admin Console shows it) */
export const savedSize = () => source.savedSize();

/* start-up step (run once by main.js) */
export function askBrowserToKeepData() {
  /* ask the browser to keep the data even when the disk is low */
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist();
  } catch (e) {}
}
