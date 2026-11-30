/* features/contracts/delivery-lines: the contract's Deliveries tab laid out like AdminBase (v19.18.23, the owner's
   choice): one line per item ordered for the job, with what was ordered, when it is due, what has come in and what
   is still outstanding. Lines can be ticked to Mark Received or Delete together, and Create From Products makes a
   line for each product on the Details tab. Deliveries booked on the Deliveries calendar for this job show beneath.
   The lines are kept on the contract (`dlines`) and saved with it. */
import { onClick } from '../../core/actions.js';
import { today } from '../../core/dates.js';
import { $, $$ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { initials } from '../../core/format.js';
import { SAFE } from '../../data/sanitize.js';
import { SUPN } from '../suppliers/suppliers.js';
import { readLines } from '../records/products.js';
import { recordWin } from '../records/record-window.js';
import { toast } from '../../ui/toast.js';

/** the columns, as AdminBase has them: [field, heading, kind] */
const COLS = [
  ['type', 'Product Type', 'text'],
  ['desc', 'Description', 'text'],
  ['sup', 'Supplier Name', 'sup'],
  ['ord', 'Date Ordered', 'date'],
  ['qty', 'Qty Ordered', 'num'],
  ['due', 'Delivery Due', 'date'],
  ['rq', "Rec'd Qty", 'num'],
  ['rd', 'Date Received', 'date'],
  ['bal', 'Balance OS', 'calc'],
  ['qc', 'QC Complete', 'tick'],
  ['resp', 'Responsibility', 'text'],
  ['ini', 'Initials', 'text'],
  ['loc', 'Desp Location', 'text'],
];
const NUM = (v) => SAFE.num(v, { min: 0, max: 1e6, dp: 3 }) ?? 0;
/** what is still to come in on a line */
export const dlBalance = (x) => Math.max(0, +((+x.qty || 0) - (+x.rq || 0)).toFixed(3));
const blank = () => ({
  type: '',
  desc: '',
  sup: '',
  ord: today(),
  qty: 1,
  due: '',
  rq: 0,
  rd: '',
  qc: false,
  resp: '',
  ini: initials(USER),
  loc: '',
});

export function dlTab(W, booked) {
  return String(html`<div id="abDel">${dlGrid(W)}</div>${raw(booked || '')}`);
}
function cell(x, i, [f, h, k]) {
  const lab = `${h}, line ${i + 1}`;
  if (k == 'calc') return html`<td class="n"><b>${dlBalance(x)}</b></td>`;
  if (k == 'tick')
    return html`<td class="c"><input class="dl" type="checkbox" data-i="${i}" data-f="${f}" aria-label="${lab}"${x[f] ? raw(' checked') : ''}></td>`;
  if (k == 'sup')
    return html`<td><select class="dl" data-i="${i}" data-f="${f}" aria-label="${lab}">${SUPN(x[f]).map((n) => html`<option value="${n}"${n == x[f] ? raw(' selected') : ''}>${n || '-'}</option>`)}</select></td>`;
  if (k == 'date')
    return html`<td><input class="dl" type="date" data-i="${i}" data-f="${f}" value="${x[f] || ''}" aria-label="${lab}"></td>`;
  if (k == 'num')
    return html`<td><input class="dl n" type="number" min="0" step="any" data-i="${i}" data-f="${f}" value="${x[f] ?? ''}" aria-label="${lab}"></td>`;
  return html`<td><input class="dl" data-i="${i}" data-f="${f}" maxlength="${f == 'desc' ? 120 : 40}" value="${x[f] || ''}" aria-label="${lab}"></td>`;
}
function dlGrid(W) {
  const L = (W.v.dlines = W.v.dlines || []),
    out = L.filter((x) => dlBalance(x) > 0).length;
  return html`<div class="abt" role="toolbar" aria-label="Delivery lines">${raw(btn('dlAdd', '+ New Line'))}${raw(btn('dlFromProducts', 'Create From Products'))}${raw(btn('dlSelectAll', 'Select All', !L.length))}${raw(btn('dlReceived', 'Mark Received', !L.length))}${raw(btn('dlDelete', 'Delete Selected', !L.length))}<span class="abt-n">${L.length ? `${L.length} line${L.length == 1 ? '' : 's'}, ${out ? out + ' still to come in' : 'all received'}` : 'No lines yet'}</span></div>
  <div class="abgrid dlg"><table class="plt"><thead><tr><th class="c"><span class="sr">Select</span></th><th>Line No</th>${COLS.map(([, h, k]) => html`<th class="${k == 'num' || k == 'calc' ? 'n' : k == 'tick' ? 'c' : ''}">${h}</th>`)}</tr></thead><tbody>${
    L.length
      ? L.map(
          (x, i) =>
            html`<tr class="${dlBalance(x) == 0 && +x.qty > 0 ? 'dl-done' : ''}"><td class="c"><input class="dl-sel" type="checkbox" data-i="${i}" aria-label="Select line ${i + 1}"></td><td class="ln">${i + 1}</td>${COLS.map((c) => cell(x, i, c))}</tr>`
        )
      : raw(
          `<tr><td colspan="${COLS.length + 2}" class="empty">Nothing ordered for this job yet. Press New Line, or Create From Products to make a line for each product on Details.</td></tr>`
        )
  }</tbody></table></div>`;
}
const btn = (fn, label, dis) =>
  String(html`<button type="button" class="abt-w" ${raw(onClick(fn))}${dis ? raw(' disabled') : ''}>${label}</button>`);

/** the lines as typed in the grid */
export function readDl() {
  const L = (recordWin.v.dlines || []).map((x) => ({ ...x }));
  $$('#mbox .dl').forEach((e) => {
    const x = L[+e.dataset.i];
    if (!x) return;
    const f = e.dataset.f,
      k = (COLS.find((c) => c[0] == f) || [])[2];
    x[f] =
      k == 'tick'
        ? e.checked
        : k == 'num'
          ? NUM(e.value)
          : k == 'date'
            ? SAFE.date(e.value) || ''
            : SAFE.text(e.value, f == 'desc' ? 120 : 40);
  });
  return L;
}
const picked = () => $$('#mbox .dl-sel:checked').map((e) => +e.dataset.i);
function redraw(keep) {
  const p = $('#abDel');
  if (p) p.innerHTML = String(dlGrid(recordWin));
  (keep || []).forEach((i) => {
    const e = $(`#abDel .dl-sel[data-i="${i}"]`);
    if (e) e.checked = true;
  });
  recordWin.dirty = 1;
}
export function dlAdd() {
  recordWin.v.dlines = readDl();
  recordWin.v.dlines.push(blank());
  redraw();
  const e = $$('#abDel .dl[data-f=type]').pop();
  if (e) e.focus();
}
/** a line for each product on the Details tab that has no line yet (AdminBase's Create from Prods) */
export function dlFromProducts() {
  const L = (recordWin.v.dlines = readDl()),
    P = readLines().filter((x) => x.name || x.code),
    have = new Set(L.map((x) => (x.desc || '').toLowerCase())),
    add = P.filter((x) => !have.has(String(x.name || x.code).toLowerCase()));
  if (!P.length) return toast('Add products on the Details tab first');
  if (!add.length) return toast('Every product already has a line');
  add.forEach((x) => L.push({ ...blank(), type: x.code || '', desc: x.name || x.code, qty: +x.qty || 1 }));
  redraw();
  toast(add.length + ' line' + (add.length == 1 ? '' : 's') + ' added');
}
export function dlSelectAll() {
  const S = $$('#mbox .dl-sel'),
    on = S.some((e) => !e.checked);
  S.forEach((e) => (e.checked = on));
}
/** the ticked lines have all come in today */
export function dlReceived() {
  const I = picked();
  if (!I.length) return toast('Tick the lines that have come in first');
  const L = (recordWin.v.dlines = readDl()),
    td = today();
  I.forEach((i) => {
    const x = L[i];
    if (!x) return;
    x.rq = +x.qty || 0;
    if (!x.rd) x.rd = td;
    if (!x.ini) x.ini = initials(USER);
  });
  redraw();
  toast(I.length + ' line' + (I.length == 1 ? '' : 's') + ' marked received');
}
export function dlDelete() {
  const I = picked();
  if (!I.length) return toast('Tick the lines to delete first');
  const L = readDl(),
    gone = L.filter((_, i) => I.includes(i));
  recordWin.v.dlines = L.filter((_, i) => !I.includes(i));
  redraw();
  toast(I.length + ' line' + (I.length == 1 ? '' : 's') + ' deleted', {
    action: {
      label: 'Undo',
      run: () => {
        recordWin.v.dlines = readDl().concat(gone);
        redraw();
      },
    },
  });
}
/** typing a quantity updates the Balance OS beside it */
export function dlChange(e) {
  const t = e.target;
  if (!(t.classList && t.classList.contains('dl') && (t.dataset.f == 'qty' || t.dataset.f == 'rq'))) return;
  const L = readDl(),
    x = L[+t.dataset.i],
    row = t.closest('tr'),
    b = row && row.querySelector('td.n b');
  if (x && b) b.textContent = String(dlBalance(x));
}
