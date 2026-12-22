/* features/admin/backup: Downloading and restoring a full backup. */
import { KEY } from '../../config/constants.js';
import { today } from '../../core/dates.js';
import { download } from '../../ui/download.js';
import { audit } from '../../data/audit.js';
import { holdSaves, store, whenSaved } from '../../data/persistence.js';
import { source } from '../../data/sources/data-source.js';
import { PHC, phIsRef, phLoad, phRefs } from '../../data/photos.js';
import { state } from '../../data/state.js';
import { need } from '../auth/session.js';
import { askIn } from '../../ui/modal.js';
import { toast } from '../../ui/toast.js';
import { parseJson, safeKey } from '../../core/safe-json.js';

/* the backup leaves out the PIN hashes (state.sec): a restore never takes PINs from a file, and a copied
   backup then gives nothing to guess PINs against */
export function backupDl() {
  if (!need('manage', 'Backups')) return;
  audit('Backup downloaded', 'All data', '');
  store();
  toast('Getting the backup ready');
  phLoad(phRefs()).then(() => {
    const copy = { ...state, sec: undefined },
      json = JSON.stringify(copy, (k, v) => (typeof v == 'string' && phIsRef(v) ? PHC.get(v.slice(3)) || v : v));
    download('broadland-crm-backup-' + today() + '.json', new Blob([json], { type: 'application/json' }));
    toast('Backup downloaded. Keep it somewhere safe: it contains customer and staff details.');
  });
}
/* record ids are used as keys of plain objects (holiday charts, photos by stock id, deletion lists), so a file whose
   records are called "__proto__" or "constructor" is not a backup this app made */
const backupIdsOk = (n) =>
  Object.values(n).every(
    (L) =>
      !Array.isArray(L) ||
      L.every((r) => !r || typeof r != 'object' || ['id', 'uid', 'pid'].every((k) => r[k] == null || safeKey(r[k])))
  );
export function backupLoad(inp) {
  if (!need('manage', 'Restoring backups')) return;
  const f = inp.files[0];
  inp.value = '';
  if (!f) return;
  if (f.size > 20e6) {
    toast('That file is too large');
    return;
  }
  f.text().then((t) => {
    let n;
    try {
      /* a backup file comes from outside: "__proto__" / "constructor" keys are dropped at every depth */
      n = parseJson(t);
    } catch (e) {
      toast('That is not a valid backup file');
      return;
    }
    const ok =
      n &&
      typeof n == 'object' &&
      ['items', 'leads', 'contracts', 'calls', 'staff'].every((k) => Array.isArray(n[k])) &&
      backupIdsOk(n);
    if (!ok) {
      toast('That file is not a Broadland CRM backup');
      return;
    }
    askIn(
      'Replace all data with this backup?',
      'Your current data is kept as a safety copy in this browser.',
      'Replace',
      () => backupApply(n),
      true
    );
  });
}
export function backupApply(n) {
  if (!need('manage', 'Restoring backups')) return;
  {
    try {
      localStorage.setItem(KEY + '_before_restore', JSON.stringify(state));
    } catch (e) {}
    /* a backup never brings its own PINs */
    n.sec = state.sec;
    n.auth = state.auth; /* nor its own sign-in list: who may sign in, and as what, stays as set here */
    try {
      const j = JSON.stringify(n);
      /* (v19.18.32) saves still on their way land first, then no more from this window: none can overwrite the backup */
      whenSaved()
        .then(() => {
          holdSaves();
          return source.replaceAll(j);
        })
        .then(() => location.reload())
        .catch(() => toast('Could not restore here'));
    } catch (e) {
      toast('Could not restore here');
    }
  }
}
