/* data/state: the app data held in memory. Everything else reads it from here; only replaceState swaps it.
   Kept free of other imports so business rules (src/domain) can be tested without a browser. */

export let state;
/* swap in a newer copy of the data (start-up load, another tab saved, or a backup was restored) */
export function replaceState(n) {
  state = n;
}
/* (v19.18.32) the save number (_rev) this window last loaded or saved: a save merges in any copy on disk with a
   higher number (data/persistence). Every save raises the number by one, so it never depends on the clock. */
export let savedBase = 0,
  /* and the save time it carried: an older version does not count saves, but it does stamp the time */
  savedStamp = 0;
export function setBase(rev, at) {
  savedBase = +rev || 0;
  savedStamp = +at || 0;
}
