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
import {
  canUndo,
  isLow,
  whereOf,
  isMove,
  key,
  moveRow,
  normCode,
  products,
  stkId,
  unitLabel,
} from '../../domain/stock.js';
import { UNITS } from '../../config/constants.js';
import { hex } from '../../config/colours.js';
import { listChoices, stockLists } from '../../domain/stock-lists.js';
import { SUPN } from '../suppliers/suppliers.js';
import { canSee } from '../../domain/permissions.js';
import { damage as damageRepo, stockRows } from '../../data/repository.js';
import { shortId } from '../../core/ids.js';
import { nowT } from '../../core/dates.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { fieldErr, form } from '../../ui/forms/form.js';
import { toast } from '../../ui/toast.js';
import { closeModal } from '../../ui/modal.js';
import { scan } from '../scanner/scanner.js';
import { found } from './item-window.js';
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
/** (v19.18.39, the owner's request) Report Damaged Item For Job: which product, its colours, which job, how many and
    what is wrong; the report goes to the office as an alert on the bell until it is dealt with. Nothing is taken off
    stock.
    (v19.18.50, the owner's request) a Stock ID box: typing the ID on the bar label ("0009", or just "9") fills the
    code and colours; typing a code that is one product fills its Stock ID. A code Inventory does not have yet opens
    the boxes a new product needs (description, unit, length, supplier, location), and the product is made in
    Inventory with no stock when the report is sent. */
const pidOf = (v) => {
  const t = SAFE.text(v, 12).trim().toUpperCase();
  return /^\d{1,4}$/.test(t) ? t.padStart(4, '0') : t;
};
const colourMatch = (r, ci, co) => {
  const n = (x) =>
    String(x || '')
      .replace(/\s*\(RAL \d{4}[^)]*\)\s*$/i, '')
      .trim()
      .toLowerCase()
      .replace(/^-$/, '');
  return (!ci || n(r.cInName) == n(ci)) && (!co || n(r.cOutName) == n(co));
};
/** which product the report is about: by Stock ID, or by its code (and colours when the code is several products) */
function dmgProduct(pid, code, ci, co) {
  if (pid) return products().find((r) => String(r.pid).toUpperCase() == pid) || null;
  const S = products().filter((r) => normCode(r.item) == normCode(code));
  if (S.length <= 1) return S[0] || null;
  const C = S.filter((r) => colourMatch(r, ci, co));
  return C.length == 1 ? C[0] : null;
}
const isNewCode = (code) => !!code && !products().some((r) => normCode(r.item) == normCode(code));
const setBox = (k, v) => {
  const e = $('#f_' + k);
  if (!e || e.value == v) return;
  e.value = v;
  e.dispatchEvent(new Event('change', { bubbles: true }));
};
const clean = (v) => (v && v != '-' ? v : '');
/** the boxes follow what is typed: an ID fills the code and colours, a code fills the ID, a new code opens the
    new-product boxes */
function dmgSync(from) {
  const id = $('#f_pid'),
    cd = $('#f_code');
  if (!id || !cd) return;
  const note = $('#dmgNote');
  let msg = '';
  if (from == 'pid') {
    const pid = pidOf(id.value);
    const r = pid ? dmgProduct(pid) : null;
    if (r) {
      setBox('code', r.item);
      setBox('cInName', clean(r.cInName));
      setBox('cOutName', clean(r.cOutName));
      msg = r.item + (r.desc ? ' · ' + r.desc : '');
    } else if (pid) msg = 'No product has Stock ID ' + pid;
  } else if (from == 'code') {
    const code = SAFE.code(cd.value),
      S = products().filter((r) => normCode(r.item) == normCode(code));
    const cur = pidOf(id.value),
      curR = cur && products().find((r) => r.pid == cur);
    if (curR && normCode(curR.item) != normCode(code)) id.value = '';
    if (S.length == 1) {
      id.value = S[0].pid;
      if (!$('#f_cInName').value) setBox('cInName', clean(S[0].cInName));
      if (!$('#f_cOutName').value) setBox('cOutName', clean(S[0].cOutName));
      msg = S[0].item + (S[0].desc ? ' · ' + S[0].desc : '');
    } else if (S.length > 1 && !id.value)
      msg = S.length + ' products have this code: type the Stock ID or pick the colours';
  }
  const fresh = isNewCode(SAFE.code(cd.value)) && !pidOf(id.value);
  document.querySelectorAll('#mbox .ff.dmg-new').forEach((w) => (w.hidden = !fresh));
  if (fresh) msg = 'New product: fill in the boxes below and it is added to Inventory with no stock';
  if (note) {
    note.textContent = msg;
    note.hidden = !msg;
  }
}
export function pdaDamage() {
  if (!canSee('stock')) return toast('Your account cannot report stock');
  const L = stockLists();
  form(
    'Report Damaged Item For Job',
    [
      { k: 'pid', l: 'Stock ID', max: 12, ph: 'e.g. 0009', scan: 1 },
      { k: 'code', l: 'Product code', req: 1, max: 40, combo: 'stockCodes', ph: 'e.g. CYL-4050', scan: 1 },
      { k: 'cInName', l: 'Colour inside (B)', t: 'colour', w: 'full', ph: 'Name, code or RAL' },
      { k: 'cOutName', l: 'Colour outside (A)', t: 'colour', w: 'full', ph: 'Name, code or RAL' },
      {
        k: 'desc',
        l: 'Description',
        max: 160,
        w: 'full dmg-new',
        star: 1,
        ph: 'What it is, e.g. Outer frame 70mm or Window handle, chrome',
      },
      { k: 'unit', l: 'Unit', t: 'select', o: ['', ...UNITS], w: 'dmg-new', star: 1 },
      { k: 'length', l: 'Length', max: 12, w: 'dmg-new', ph: 'e.g. 6.5M, or leave empty' },
      { k: 'supplier', l: 'Supplier', t: 'select', o: SUPN(''), w: 'dmg-new' },
      { k: 'location', l: 'Sub area', t: 'select', o: listChoices(L.locs, ''), w: 'dmg-new' },
      { k: 'job', l: 'Job number', req: 1, max: 30, combo: 'jobs' },
      { k: 'qty', l: 'How many are damaged', t: 'number', req: 1, min: 1, max: 1000, dp: 0 },
      { k: 'why', l: 'What is wrong', t: 'area', req: 1, max: 300, ph: 'e.g. glass cracked, frame scratched' },
    ],
    { qty: 1, photos: [] },
    (o) => {
      if (!canSee('stock')) return false;
      const pid = pidOf(o.pid),
        code = (SAFE.code(o.code) || SAFE.text(o.code, 40)).toUpperCase(),
        qty = Math.max(1, Math.round(+o.qty || 1)),
        job = SAFE.text(o.job, 30),
        why = SAFE.text(o.why, 300),
        cIn = SAFE.text(o.cInName, 40),
        cOut = SAFE.text(o.cOutName, 40);
      let r = dmgProduct(pid, code, cIn, cOut);
      if (pid && !r) {
        fieldErr($('#f_pid'), 'No product has Stock ID ' + pid + ': clear it to report by product code');
        return false;
      }
      if (r && normCode(r.item) != normCode(code)) {
        fieldErr($('#f_code'), 'Stock ID ' + r.pid + ' is ' + r.item + ', not ' + code);
        return false;
      }
      let made = null;
      if (!r && isNewCode(code)) {
        const desc = SAFE.text(o.desc, 160),
          unit = UNITS.includes(o.unit) ? o.unit : '',
          length = SAFE.text(o.length, 12).toUpperCase();
        if (!desc) return (fieldErr($('#f_desc'), 'A new product needs its description'), false);
        if (!unit) return (fieldErr($('#f_unit'), 'A new product needs its unit'), false);
        if (/M$/.test(length) && (!cIn || !cOut))
          return (fieldErr($(cIn ? '#f_cOutName' : '#f_cInName'), 'A length in metres needs both colours'), false);
        made = moveRow(
          {
            pid: stkId(),
            item: code,
            desc,
            unit,
            length: length || '-',
            cInName: cIn || '-',
            cIn: o.cInNameHex || hex(cIn),
            cOutName: cOut || '-',
            cOut: o.cOutNameHex || hex(cOut),
            cost: 0,
            location: SAFE.text(o.location, 60) || '-',
            barcode: '',
            supplier: SAFE.text(o.supplier, 80),
          },
          'add',
          0,
          0
        );
        stockRows.first(made);
        audit('Product created', code, 'From a damage report: ' + desc + ', ' + unit);
        r = made;
      }
      damageRepo.add(
        {
          id: shortId('D'),
          code,
          pid: r ? r.pid : '',
          cIn,
          cOut,
          job,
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
      audit('Damaged item reported', code, qty + ' for job ' + job + ': ' + why);
      store();
      closeModal();
      render();
      toast(
        'Reported: ' +
          qty +
          ' × ' +
          code +
          ' damaged for job ' +
          job +
          '. The office is alerted' +
          (made ? '. ' + code + ' is now in Inventory as Stock ID ' + made.pid : '')
      );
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
  const id = $('#f_pid'),
    cd = $('#f_code');
  if (id) {
    id.setAttribute('inputmode', 'text');
    id.setAttribute('autocomplete', 'off');
    const w = id.closest('.ff');
    if (w) w.insertAdjacentHTML('afterend', '<p class="dmg-note full" id="dmgNote" aria-live="polite" hidden></p>');
    ['input', 'change'].forEach((t) => id.addEventListener(t, () => dmgSync('pid')));
  }
  if (cd) ['input', 'change'].forEach((t) => cd.addEventListener(t, () => dmgSync('code')));
  dmgSync('code');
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
