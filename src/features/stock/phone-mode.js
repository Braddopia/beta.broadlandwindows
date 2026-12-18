/* features/stock/phone-mode: On a phone the stock page works like a handheld warehouse scanner (a PDA).
   (v19.18.34, the owner's request) "a really basic PDA for the warehouse": on a phone the CRM opens here, with one
   big box to check stock and four big buttons, one under the other: Scan, Add, Remove, Request. Big text, nothing
   else to get lost in.
   (v19.18.39, the owner's choices) a phone opens here (v19.18.40: the side menu still reaches every page), the page
   fits the screen with no scrolling (four big buttons and a full-width Report Damaged Item For Job), and the check-stock
   results take the buttons' place while something is typed. */
import { onClick, onEvent, rowClick } from '../../core/actions.js';
import { $ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { ICONS, svg } from '../../core/icons.js';
import { SAFE } from '../../data/sanitize.js';
import { state } from '../../data/state.js';
import { canUndo, isLow, whereOf, isMove, key, products, unitLabel } from '../../domain/stock.js';
import { canSee } from '../../domain/permissions.js';
import { damage as damageRepo } from '../../data/repository.js';
import { shortId } from '../../core/ids.js';
import { nowT } from '../../core/dates.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { form } from '../../ui/forms/form.js';
import { toast } from '../../ui/toast.js';
import { closeModal } from '../../ui/modal.js';
import { scan } from '../scanner/scanner.js';
import { found } from './item-window.js';
import { nextComplaintNo } from './damaged.js';
import { render, view } from '../../ui/shell/router.js';

/* on a phone the stock page works like a handheld scanner: big buttons for the everyday jobs */
export const isPhone = () => matchMedia('(max-width:700px)').matches;

let pq = '';
/** what the check-stock box finds: Stock ID, item code, description, barcode or location; the best matches first */
function pdaHits(q) {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  const score = (r) => {
    const id = String(r.pid || '').toLowerCase(),
      it = String(r.item || '').toLowerCase();
    if (id == s || it == s || String(r.barcode || '').toLowerCase() == s) return 0;
    if (id.startsWith(s) || it.startsWith(s)) return 1;
    return [r.pid, r.item, r.desc, r.barcode, r.location, r.supplier].join(' ').toLowerCase().includes(s) ? 2 : -1;
  };
  return products()
    .map((r) => [score(r), r])
    .filter(([n]) => n >= 0)
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map(([, r]) => r);
}
function pdaResults() {
  if (!pq.trim()) return '';
  const R = pdaHits(pq);
  if (!R.length) return String(html`<p class="pda-none">Nothing in stock matches "${pq}"</p>`);
  const more =
    pdaHits(pq).length >= 3 ? String(html`<p class="pda-tip">The best 3 matches: type more to narrow it down</p>`) : '';
  return (
    R.map((r) => {
      const st = r.stock <= 0 ? 'r' : isLow(r) ? 'y' : 'g';
      return String(
        html`<div class="pda-hit"><div class="pda-hit-t" ${raw(rowClick('viewItem', key(r)))}><span><b>${r.item}</b><small>${r.pid}${r.desc ? ' · ' + r.desc : ''}</small><small>${whereOf(r) || 'No location'}</small></span><span class="pda-n ${st}"><b>${r.stock}</b><small>${unitLabel(r)}</small></span></div><div class="pda-hit-a"><button type="button" class="pda-s g" ${raw(onClick('stockForm', 'add', key(r)))}>+ Add</button><button type="button" class="pda-s r" ${raw(onClick('stockForm', 'remove', key(r)))}>− Remove</button></div></div>`
      );
    }).join('') + more
  );
}
/** typing in the check-stock box: only the results redraw, so the box keeps the keyboard */
export function pdaFind(v) {
  pq = SAFE.text(v, 60);
  const o = $('#pdaRes'),
    w = $('#main .pda-w');
  if (o) o.innerHTML = pdaResults();
  if (w) w.classList.toggle('pda-finding', !!pq.trim());
}
/** clear the check-stock box: the big buttons come back */
export function pdaClear() {
  const q = $('#pdaQ');
  if (q) q.value = '';
  pdaFind('');
}
export function vPDA() {
  const P = products(),
    low = P.filter((r) => isLow(r) && r.stock > 0),
    out = P.filter((r) => r.stock <= 0),
    last = state.items.find((r) => r.user == USER && isMove(r) && !r.undoOf);
  const b = (ic, t, s, act, cls) =>
    `<button type="button" class="pda-b ${cls}" ${act}>${ic ? `<span class="pda-i">${svg(ic)}</span>` : ''}<span class="pda-t"><b>${t}</b><small>${s}</small></span></button>`;
  return `<div class="pda-w ${pq.trim() ? 'pda-finding' : ''}"><div class="pda-head"><h1>Warehouse</h1><span><b class="${low.length ? 'y' : ''}">${low.length} low</b> · <b class="${out.length ? 'r' : ''}">${out.length} out</b></span><button type="button" class="mini pda-full" ${onClick('setUI', 'inv.full', 1)}>Full List</button></div>
  <div class="pda-q">${svg(ICONS.search)}<input id="pdaQ" type="search" inputmode="search" autocomplete="off" maxlength="60" placeholder="Check Stock: code or ID" aria-label="Check stock: type a code, Stock ID or description" value="${String(html`${pq}`)}" ${onEvent('oninput', 'pdaFind', 'this.value')}><button type="button" class="pda-x" aria-label="Clear" ${onClick('pdaClear')}>&times;</button></div>
  <div class="pda-res" id="pdaRes" aria-live="polite">${pdaResults()}</div>
  <div class="pda">${b(ICONS.scan, 'Scan', 'Read a barcode', onClick('scanFound'), 'y')}${b(ICONS.plus, 'Add', 'Goods in', onClick('stockForm', 'add'), 'g')}${b('M5 12h14', 'Remove', 'Used on a job', onClick('stockForm', 'remove'), 'r')}${b(ICONS.stock, 'Request', 'Ask for an order', onClick('stockForm', 'request'), 'b')}${b('', 'Report Damaged Item For Job', 'Broken or faulty: the office is told', onClick('pdaDamage'), 'd')}</div>
  ${
    last
      ? String(
          html`<div class="pda-last"><span>Last: <b class="${last.type == 'add' ? 'g' : 'r'}">${last.type == 'add' ? '+' : '−'}${last.qty}</b> ${last.item}</span>${raw(canUndo(last) ? `<button class="mini" ${onClick('moveUndo', last.uid)}>Undo</button>` : '')}</div>`
        )
      : ''
  }</div>`;
}
/** (v19.18.39, the owner's request) Report Damaged Item For Job: what is damaged, its colours, which job, how many and
    what is wrong; the report goes to the office as an alert on the bell until it is dealt with.
    (v19.18.89, the owner's request) a report is not about stock: the item may be one we never stock and simply need
    a replacement for. So nothing is looked up in, taken off or added to Inventory; the product code is free text.
    Each report gets a Report Number (v19.18.91: was Complaint Number) (R-0001, R-0002, ...) automatically, shown as the Stock ID is, and needs the
    Job Name as well as the Job Number. */
export function pdaDamage() {
  if (!canSee('stock')) return toast('Your account cannot report damage');
  const no = nextComplaintNo();
  form(
    'Report Damaged Item For Job',
    [
      { k: 'no', l: 'Report Number', ro: 1, max: 12 },
      { k: 'jobName', l: 'Job Name', req: 1, max: 60, ph: 'e.g. Sample Customer, 12 Sample Road' },
      { k: 'job', l: 'Job Number', req: 1, max: 30, combo: 'jobs' },
      { k: 'code', l: 'Product Code', req: 1, max: 40, ph: 'e.g. CYL-4050, or what it is', scan: 1 },
      { k: 'cInName', l: 'Colour inside (B)', t: 'colour', w: 'full', ph: 'Name, code or RAL' },
      { k: 'cOutName', l: 'Colour outside (A)', t: 'colour', w: 'full', ph: 'Name, code or RAL' },
      { k: 'qty', l: 'How many are damaged', t: 'number', req: 1, min: 1, max: 1000, dp: 0 },
      { k: 'why', l: 'What is wrong', t: 'area', req: 1, max: 300, ph: 'e.g. glass cracked, frame scratched' },
    ],
    { no, qty: 1, photos: [] },
    (o) => {
      if (!canSee('stock')) return false;
      const n = nextComplaintNo(),
        code = SAFE.text(o.code, 40).toUpperCase(),
        qty = Math.max(1, Math.round(+o.qty || 1)),
        job = SAFE.text(o.job, 30),
        jobName = SAFE.text(o.jobName, 60),
        why = SAFE.text(o.why, 300);
      damageRepo.add(
        {
          id: shortId('D'),
          no: n,
          code,
          cIn: SAFE.text(o.cInName, 40),
          cOut: SAFE.text(o.cOutName, 40),
          job,
          jobName,
          qty,
          why,
          by: USER,
          at: Date.now(),
          time: nowT(),
          photos: o.photos && o.photos.length ? o.photos : [],
          done: false,
        },
        { first: true }
      );
      audit('Damaged item reported', n, qty + ' × ' + code + ' for ' + jobName + ' (job ' + job + '): ' + why);
      store();
      closeModal();
      render();
      toast('Report ' + n + ' sent: ' + qty + ' × ' + code + ' for ' + jobName + '. The office is alerted');
    },
    'A photo of the damage helps the office'
  );
  const sb = $('#saveBtn');
  if (sb) {
    sb.textContent = 'Report Damage';
    sb.classList.add('red');
  }
  const m = $('#mbox');
  if (m) m.classList.add('dmg-f');
}
export let pdaWas = null;
export function scanFound() {
  scan(found);
}

/* start-up step (run once by main.js) */
export function watchPhoneSize() {
  addEventListener('resize', () => {
    const p = isPhone();
    if (pdaWas !== null && p !== pdaWas && typeof view != 'undefined' && view == 'stock') render();
    pdaWas = p;
  });
}
