/* features/stock/phone-mode: On a phone the stock page works like a handheld warehouse scanner (a PDA).
   (v19.18.34, the owner's request) "a really basic PDA for the warehouse": on a phone the CRM opens here, with one
   big box to check stock and four big buttons, one under the other: Scan, Add, Remove, Request. Big text, nothing
   else to get lost in. The side menu (top left) still reaches the rest of the CRM. */
import { onClick, onEvent, rowClick } from '../../core/actions.js';
import { $ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { ICONS, svg } from '../../core/icons.js';
import { SAFE } from '../../data/sanitize.js';
import { state } from '../../data/state.js';
import { canUndo, hasLoc, isLow, isMove, key, products, unitLabel } from '../../domain/stock.js';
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
    .slice(0, 8)
    .map(([, r]) => r);
}
function pdaResults() {
  if (!pq.trim()) return '';
  const R = pdaHits(pq);
  if (!R.length) return String(html`<p class="pda-none">Nothing in stock matches "${pq}"</p>`);
  return R.map((r) => {
    const st = r.stock <= 0 ? 'r' : isLow(r) ? 'y' : 'g';
    return String(
      html`<div class="pda-hit"><div class="pda-hit-t" ${raw(rowClick('viewItem', key(r)))}><span><b>${r.item}</b><small>${r.pid}${r.desc ? ' · ' + r.desc : ''}</small><small>${hasLoc(r) ? r.location : 'No location'}</small></span><span class="pda-n ${st}"><b>${r.stock}</b><small>${unitLabel(r)}</small></span></div><div class="pda-hit-a"><button type="button" class="pda-s g" ${raw(onClick('stockForm', 'add', key(r)))}>+ Add</button><button type="button" class="pda-s r" ${raw(onClick('stockForm', 'remove', key(r)))}>− Remove</button></div></div>`
    );
  }).join('');
}
/** typing in the check-stock box: only the results redraw, so the box keeps the keyboard */
export function pdaFind(v) {
  pq = SAFE.text(v, 60);
  const o = $('#pdaRes');
  if (o) o.innerHTML = pdaResults();
}
export function vPDA() {
  const P = products(),
    low = P.filter((r) => isLow(r) && r.stock > 0),
    out = P.filter((r) => r.stock <= 0),
    mine = state.items.filter((r) => r.user == USER && isMove(r) && !r.undoOf).slice(0, 5);
  const b = (ic, t, s, act, cls) =>
    `<button type="button" class="pda-b ${cls}" ${act}><span class="pda-i">${svg(ic)}</span><span class="pda-t"><b>${t}</b><small>${s}</small></span></button>`;
  return `<div class="pda-w"><div class="pda-head"><h1>Warehouse</h1><span>${P.length} products · ${low.length} low · ${out.length} out</span></div>
  <label class="pda-q">${svg(ICONS.search)}<input id="pdaQ" type="search" inputmode="search" autocomplete="off" maxlength="60" placeholder="Check Stock: code or ID" aria-label="Check stock: type a code, Stock ID or description" value="${String(html`${pq}`)}" ${onEvent('oninput', 'pdaFind', 'this.value')}></label>
  <div class="pda-res" id="pdaRes" aria-live="polite">${pdaResults()}</div>
  <div class="pda">${b(ICONS.scan, 'Scan Barcode', 'Point the camera at a label', onClick('scanFound'), 'y')}${b(ICONS.plus, 'Add Stock', 'Goods in', onClick('stockForm', 'add'), 'g')}${b('M5 12h14', 'Remove Stock', 'Used on a job', onClick('stockForm', 'remove'), 'r')}${b(ICONS.stock, 'Request Stock', 'Ask for an order', onClick('stockForm', 'request'), 'b')}</div>
  ${
    low.length || out.length
      ? `<div class="panel pda-p"><h2>Running Low</h2>${[...out, ...low]
          .slice(0, 8)
          .map((r) =>
            String(
              html`<div class="row clk-r" ${raw(rowClick('viewItem', key(r)))}><span><b>${r.item}</b><br><span class="muted">${hasLoc(r) ? r.location : 'No location'}</span></span><span class="tag ${r.stock <= 0 ? 'r' : 'y'}">${r.stock} left</span></div>`
            )
          )
          .join('')}</div>`
      : ''
  }
  ${
    mine.length
      ? `<div class="panel pda-p"><h2>My Last Moves</h2>${mine
          .map((r) =>
            String(
              html`<div class="row"><span><b>${r.item}</b><br><span class="muted">${r.time || ''}</span></span><span class="acts"><span class="tag ${r.type == 'add' ? 'g' : 'r'}">${r.type == 'add' ? '+' : '-'}${r.qty}</span>${raw(canUndo(r) ? `<button class="mini" ${onClick('moveUndo', r.uid)}>Undo</button>` : '')}</span></div>`
            )
          )
          .join('')}</div>`
      : ''
  }
  <p class="pda-more"><button class="btn ghost" ${onClick('setUI', 'inv.full', 1)}>Show The Full Inventory</button></p></div>`;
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
