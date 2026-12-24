/* features/suppliers/supplier-board: (v19.18.113, the owner's request) Suppliers, Contact Board: tick the suppliers and
   print an A3 wall board of who to contact. Everything on it comes from Edit Supplier (People and Contact Board); the
   sharing out over columns and pages is in domain/supplier-board.js. */
import { onClick, onEvent } from '../../core/actions.js';
import { BOARD_FONT_CSS, LOGO_SRC } from '../../core/assets.js';
import { $, $$ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { SAFE } from '../../data/sanitize.js';
import { state } from '../../data/state.js';
import { canSee } from '../../domain/permissions.js';
import { boardColours, boardPages, boardPanel } from '../../domain/supplier-board.js';
import { PRINT_BAR_CSS, printBar, wirePrintBar } from '../../print/print.js';
import { wzGo } from '../../ui/forms/wizard.js';
import { closeModal, openModal } from '../../ui/modal.js';
import { toast } from '../../ui/toast.js';
import { editSup, supCol, supPhone } from './suppliers.js';
import { supPeople } from './supplier-people.js';

/* the suppliers ticked last time, by name, until the app is closed */
let picked = null;

const panelOf = (x) => boardPanel(x, supPeople(x), supPhone(x), supCol(x.name));
const count = (n, one, many) => n + ' ' + (n == 1 ? one : many);

export function supBoard() {
  if (!canSee('suppliers')) return;
  if (!state.suppliers.length) return toast('Add a supplier first');
  const row = (x, i) => {
    const p = panelOf(x),
      n = (p.first ? 1 : 0) + p.cards.length,
      need = [!x.boardLogo && 'Logo', !p.hours && 'Opening Times', !p.phone && 'Main Number'].filter(Boolean),
      on = picked ? picked.includes(x.name) : n > 0;
    return html`<div class="bdp-r" style="--bc:${SAFE.hex(p.colour)}"><label class="chc"><input type="checkbox" value="${i}"${raw(on && n ? ' checked' : '')}${raw(n ? '' : ' disabled')} ${raw(onEvent('onchange', 'supBoardCount'))}><span><b>${x.name}</b><small>${n ? count(n, 'Person', 'People') : 'No People Yet'}${n && need.length ? ' · No ' + need.join(', ') : ''}</small></span></label><button type="button" class="mini" aria-label="Edit ${x.name}" ${raw(onClick('supBoardEdit', x.name, n ? 4 : 3))}>Edit</button></div>`;
  };
  openModal(
    String(html`<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><h2>Supplier Contact Board</h2>
    <p class="muted">Tick the suppliers to put on the A3 board. What it shows comes from each supplier's People and Contact Board steps.</p>
    <div class="bdp-t"><b id="bdpN" aria-live="polite"></b><button type="button" class="mini" id="bdpA" data-act="supBoardAll"></button></div>
    <div class="bdp" id="bdp">${state.suppliers.map(row)}</div>
    <div class="mact"><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn" id="bdpGo" data-act="supBoardRun">Make Board</button></div>`),
    'md'
  );
  supBoardCount();
}
const boxes = () => $$('#bdp input:not(:disabled)');
const ticked = () =>
  boxes()
    .filter((e) => e.checked)
    .map((e) => state.suppliers[+e.value])
    .filter(Boolean);
/** the count over the list, Select All or Clear All, and how many pages it makes */
export function supBoardCount() {
  const L = ticked(),
    pages = boardPages(L.map(panelOf)).length;
  if (!$('#bdpN')) return;
  $('#bdpN').textContent = L.length
    ? count(L.length, 'Supplier', 'Suppliers') + ' · ' + count(pages, 'A3 Page', 'A3 Pages')
    : 'No Suppliers Ticked';
  $('#bdpA').textContent = L.length && L.length == boxes().length ? 'Clear All' : 'Select All';
  $('#bdpGo').disabled = !L.length;
}
export function supBoardAll() {
  const B = boxes(),
    on = !B.every((e) => e.checked);
  B.forEach((e) => (e.checked = on));
  supBoardCount();
}
/** open a supplier at the step that fills the board in */
export function supBoardEdit(name, step) {
  if (!canSee('suppliers')) return;
  picked = ticked().map((x) => x.name);
  const i = state.suppliers.findIndex((s) => s.name == name);
  if (i < 0) return;
  closeModal();
  editSup(i);
  wzGo(step);
}

/* the owner's poster: a coloured panel per supplier, Contact First on a pale tint, then a card each. The three parts of
   the panels line up across the page (subgrid), and every card is the same height. */
const BOARD_CSS = `@page{size:420mm 297mm;margin:0}*{box-sizing:border-box;margin:0}
body{font-family:"Broadland Board",Figtree,"Segoe UI",Arial,sans-serif;color:#13233a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bd{position:relative;width:420mm;height:297mm;padding:10mm;overflow:hidden;break-after:page;background:#fff}.bd:last-child{break-after:auto}
.bd header{position:relative;flex:none;text-align:center;color:#012b59}.bd header img{position:absolute;left:0;top:50%;transform:translateY(-50%);height:19mm}
.bd h1{font-size:38pt;line-height:1.05;letter-spacing:-.015em}.bd header p{font-size:14pt;color:#4a5870;margin-top:1mm}
/* (v19.18.115, the owner's report) the panels fill the room between the title and the foot of the page: shelves of panels, the spare
   height shared out by how many cards each shelf has down */
.bd main{position:absolute;left:10mm;right:10mm;top:41mm;bottom:13mm;display:flex}
.in{zoom:var(--q);flex:1;min-width:0;display:flex;flex-direction:column;gap:5mm}
.sh{flex:none;display:grid;grid-template-rows:auto auto minmax(0,1fr);gap:0 5mm}.in.fill .sh{flex:var(--r) 0 auto}
.bd article{grid-row:1/4;min-width:0;display:grid;grid-template-rows:subgrid;border:.6mm solid var(--c);border-radius:5mm;overflow:hidden}
.cap{display:flex;align-items:center;justify-content:space-between;gap:4mm;min-height:20.5mm;background:var(--c);color:var(--i);padding:2.4mm 5mm 2.8mm 6mm;margin:-.2mm}.cap>div{min-width:0;flex:1}
.cap h2{font-size:25pt;line-height:1.1}.cap p{font-size:14pt}
.lg{flex:none;display:flex;align-items:center;justify-content:center}.lg img{display:block;max-width:34mm;max-height:13.4mm}.lg.w{background:#fff;border-radius:2mm;padding:1.4mm 2.2mm}.lg.w img{max-height:11mm;max-width:32mm}
.first{background:var(--k);padding:2.4mm 6mm;line-height:1.22;font-size:13.5pt;display:grid;grid-template-columns:repeat(var(--w),minmax(0,1fr));gap:3mm}.first>div{min-width:0}
.first em,.cd em{font-style:normal;font-weight:700;color:var(--d)}.first u{text-decoration:none;font-size:12pt;font-weight:600;color:#4a5870;margin-left:2mm}
.first b{display:block;font-size:23pt}.first strong{display:block;font-size:27pt;line-height:1.15;color:#012b59}.first .x strong{font-size:23pt;line-height:1.22}
.first .t{margin-top:.8mm;font-size:13pt;white-space:pre}.t em{margin-right:1.5mm}.x .t em{display:block}
.cds{display:grid;grid-auto-flow:column;grid-template-columns:repeat(var(--h),minmax(0,1fr));grid-template-rows:repeat(var(--r),minmax(var(--ch),1fr));gap:1.7mm 3mm;padding:3mm 3.5mm}.cds:empty{padding:0}
.cd{min-width:0;min-height:0;display:flex;flex-direction:column;justify-content:center;border:.35mm solid #cbd5e2;border-top:1.2mm solid var(--c);border-radius:2mm;padding:0 3mm;font-size:13pt;line-height:1.22;overflow:hidden}
.cd.s{background:var(--k)}.cd h3{font-size:12pt;font-weight:600;color:#4a5870}.cd b{font-size:16pt}.cd strong{flex:none;font-size:13pt;color:#012b59}
.cd>div{display:flex;justify-content:space-between;align-items:baseline;gap:2mm}.cd>div>:first-child{min-width:0;flex:1}
.f{white-space:nowrap;overflow:hidden}
.bd footer{position:absolute;left:10mm;right:10mm;bottom:5.5mm;display:flex;justify-content:space-between;line-height:1;font-size:10.5pt;color:#4a5870}
@media screen{body{background:#dde4ee}.bd{zoom:var(--z,1);margin:8mm auto;box-shadow:0 2mm 8mm rgba(1,30,70,.14)}}
@media print{.tb{display:none}}`;

function cardH(p) {
  const top = p.tel || p.note,
    low = p.tel && p.note;
  return html`<div class="${p.second ? 'cd s' : 'cd'}">${
    p.job || p.second || top
      ? html`<div><h3 class="f">${p.second ? html`<em>Contact Second</em> ` : ''}${p.job}</h3>${top ? html`<strong>${top}</strong>` : ''}</div>`
      : ''
  }<div><b class="f">${p.name || p.email}</b>${low ? html`<strong>${p.note}</strong>` : ''}</div>${p.name && p.email ? html`<p class="f">${p.email}</p>` : ''}</div>`;
}
function panelH(p) {
  const c = SAFE.hex(p.colour),
    k = boardColours(c),
    logo = SAFE.img(p.logo),
    f = p.first || {},
    /* a wide panel has room for the main number and opening times beside the first person */
    wide = p.cols > 1,
    own = f.tel && p.phone && f.tel != p.phone,
    hours = p.hours ? html`<p class="t f"><em>Opening Times</em>${p.hours}</p>` : '';
  return html`<article style="--c:${c};--i:${k.ink};--k:${k.tint};--d:${k.dark};--w:${wide ? 2 : 1};--h:${p.across}"><div class="cap"><div><h2 class="f">${p.name}</h2><p class="f">${p.sub}</p></div>${
    logo ? html`<span class="${p.plate ? 'lg w' : 'lg'}"><img src="${logo}" alt=""></span>` : ''
  }</div><div class="first"><div><p class="f"><em>Contact First</em>${f.job || f.note ? html`<u>${[f.job, f.note].filter(Boolean).join(' · ')}</u>` : ''}</p><b class="f">${f.name || f.email}</b>${f.tel || p.phone ? html`<strong class="f">${f.tel || p.phone}</strong>` : ''}${f.name && f.email ? html`<p class="f">${f.email}</p>` : ''}${
    wide ? '' : html`${own ? html`<p class="t f"><em>Main Number</em>${p.phone}</p>` : ''}${hours}`
  }</div>${wide && (own || p.hours) ? html`<div class="x">${own ? html`<em>Main Number</em><strong class="f">${p.phone}</strong>` : ''}${hours}</div>` : ''}</div><div class="cds">${p.cards.map(cardH)}</div></article>`;
}
const shelfH = (g) =>
  html`<div class="sh" style="--r:${g.rows};grid-template-columns:${g.panels.map((p) => `minmax(0,${p.cols}fr)`).join(' ')}">${g.panels.map(panelH)}</div>`;
export function supBoardRun() {
  if (!canSee('suppliers')) return;
  const L = ticked();
  if (!L.length) return toast('Tick at least one supplier');
  picked = L.map((x) => x.name);
  const w = window.open('', '_blank');
  if (!w) return toast('Allow pop-ups to open the Contact Board');
  closeModal();
  const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    pages = boardPages(L.map(panelOf)),
    body = pages.map(
      (g, i) =>
        html`<div class="bd"><header><img src="${LOGO_SRC.emblem}" alt=""><h1>Supplier Contacts</h1><p>Contact The Top Person First. If They Are Away, Try The Second Contact Or The Main Number.</p></header><main><div class="${g.fill ? 'in fill' : 'in'}" style="--q:${g.zoom};--ch:${g.card.toFixed(1)}mm">${g.shelves.map(shelfH)}</div></main><footer><span>Last Updated ${day}</span>${pages.length > 1 ? html`<span>Page ${i + 1} Of ${pages.length}</span>` : ''}</footer></div>`
    );
  w.document.write(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Supplier Contacts</title><style>${BOARD_FONT_CSS}${BOARD_CSS}
${PRINT_BAR_CSS}</style></head><body>${printBar('Supplier Contacts (A3 Landscape)', 'Print')}${html`${body}`}</body></html>`
  );
  w.document.close();
  wirePrintBar(w);
  boardFit(w);
}
/** long names, numbers and emails are made smaller until they fit their line; on screen the page fits the window */
function boardFit(w) {
  const d = w.document,
    fit = () =>
      d.querySelectorAll('.f').forEach((e) => {
        e.style.fontSize = '';
        let s = parseFloat(w.getComputedStyle(e).fontSize);
        const small = s * 0.5;
        while (e.scrollWidth > e.clientWidth && s > small) e.style.fontSize = (s -= 0.5) + 'px';
      }),
    zoom = () => d.body.style.setProperty('--z', Math.min(1, (w.innerWidth - 40) / 1588).toFixed(3));
  try {
    fit();
    zoom();
    w.addEventListener('resize', zoom);
    /* the board's font is ready a moment later and is a different width */
    if (d.fonts) d.fonts.ready.then(fit).catch(() => {});
    w.addEventListener('load', fit);
  } catch (e) {}
}
