/* features/cutting/cutting: Panel Optimiser. Enter the boards in stock and the pieces to cut; the plan
   (domain/cutlist.js) shows each board with its pieces drawn to scale, how many boards are needed and
   the waste. Everything updates as you type. The current list is kept, named cut lists can be saved
   and opened, and the plan prints on the company's standard A4 report. */
import { onClick, onEvent } from '../../core/actions.js';
import { fd, today } from '../../core/dates.js';
import { $ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { SAFE } from '../../data/sanitize.js';
import { state } from '../../data/state.js';
import { optimise } from '../../domain/cutlist.js';
import { SIDE } from '../../config/colours.js';
import { jobTitle } from '../../domain/job-title.js';
import { canSee } from '../../domain/permissions.js';
import { moveRow, normCode, prod, products, stockText } from '../../domain/stock.js';
import { view } from '../../ui/shell/router.js';
import { printDoc } from '../../print/print.js';
import { fieldControl } from '../../ui/forms/fields.js';
import { form } from '../../ui/forms/form.js';
import { askIn, closeModal, openModal } from '../../ui/modal.js';
import { render } from '../../ui/shell/router.js';
import { shortId } from '../../core/ids.js';
import { toast } from '../../ui/toast.js';

/* the boards the company buys most, one click to add. Sizes read width x height in mm, as the company gives
   them (a full board is 1,200 wide x 2,400 high). Boards are drawn lying down: L is the long side, across the
   plan (the height), W the short side, up the plan (the width). The names L and W stay so saved lists open. */
export const PRESETS = [
  { label: 'Smarts Aluminium Full', L: 2400, W: 1200 },
  { label: 'Smarts Aluminium Half', L: 1195, W: 1200 },
];
/* the usual saw blade on the panel saw, in millimetres */
export const PANEL_KERF = 5;
const BLANK = () => ({
  name: '',
  kerf: PANEL_KERF,
  trim: 10,
  sheets: [{ ...PRESETS[0], qty: 0, id: shortId('B') }],
  /* (v19.18.38, the owner's choice) printing takes the boards used off stock, unless this is unticked */
  take: true,
  /* (v19.18.29, the owner's choice) one empty piece to start, filled in box by box as the glow moves along */
  parts: [BLANK_PIECE(1)],
});
const BLANK_PIECE = (n) => ({ label: 'Piece ' + n, L: '', W: '', qty: '', turn: true, on: '' });
/** the cut list being worked on (kept with the rest of the data) */
export function cutData() {
  if (!state.cut || !Array.isArray(state.cut.sheets) || !Array.isArray(state.cut.parts))
    state.cut = { ...BLANK(), jobs: (state.cut && state.cut.jobs) || [] };
  state.cut.jobs = state.cut.jobs || [];
  /* v19.5: the panel saw blade is 5mm (lists still on the old 3mm default move to 5) */
  if (!state.cut.v195) {
    [state.cut, ...state.cut.jobs].forEach((L) => {
      if (L.kerf == 3) L.kerf = PANEL_KERF;
    });
    state.cut.v195 = 1;
  }
  if (!state.cut.v19129) {
    const P = state.cut.parts;
    if (
      P.length == 2 &&
      P[0].label == 'Side' &&
      P[0].L == 720 &&
      P[0].W == 560 &&
      P[1].label == 'Shelf' &&
      P[1].L == 764 &&
      P[1].W == 540
    )
      state.cut.parts = [BLANK_PIECE(1)];
    state.cut.v19129 = 1;
  }
  /* (v19.18.38) every board has an id, so a piece can say which board it is cut from */
  state.cut.sheets.forEach((s) => {
    if (!s.id) s.id = shortId('B');
  });
  if (state.cut.take == null) state.cut.take = true;
  return state.cut;
}
const COLS = {
  sheets: [
    ['label', 'Board', 'text'],
    ['W', 'Width', 'number'],
    ['L', 'Height', 'number'],
    ['T', 'Thickness', 'number'],
    ['cIn', 'Colour Inside (B)', 'colour'],
    ['cOut', 'Colour Outside (A)', 'colour'],
    ['qty', 'How Many', 'number'],
  ],
  parts: [
    ['label', 'Name', 'text'],
    ['L', 'Width', 'number'],
    ['W', 'Height', 'number'],
    ['qty', 'How Many', 'number'],
    ['turn', 'Can Turn', 'select'],
    /* (v19.18.38, the owner's request) boards in different colours on one run: each piece says which board */
    ['on', 'Cut From', 'board'],
  ],
};
/* one colour per piece name, so the same piece looks the same on every board */
const HUES = [212, 172, 262, 38, 328, 192, 148, 14, 234, 52];
/* (v19.18.38, the owner's rule) pieces with the same name (whatever the capitals or spaces) share a colour, and the
   names get the colours in the order they are listed, so two different names never look alike (up to ten) */
const nameKey = (s) =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
const hue = (s) => {
  const k = nameKey(s),
    L = [...new Set(((state.cut && state.cut.parts) || []).map((p) => nameKey(p.label)))],
    i = L.indexOf(k);
  return HUES[(i >= 0 ? i : [...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7)) % HUES.length];
};
const mm = (n) => (Math.round(n * 10) / 10).toLocaleString('en-GB');
const m2 = (n) => (n / 1e6).toFixed(2) + ' m²';

/* a placed piece's size as it was typed in, width x height (on the drawing its height runs across, unless turned) */
const pieceSize = (p) => (p.rot ? mm(p.l) + ' × ' + mm(p.w) : mm(p.w) + ' × ' + mm(p.l));
/** one board drawn to scale. On screen: a dark cutting mat with a fine grid and glossy pieces;
    printed (print = true): light, so it uses little ink */
export function boardSvg(b, i, print) {
  const fs = Math.max(14, Math.min(b.L, b.W) / 22),
    id = 'cb' + i + (print ? 'p' : ''),
    hues = [...new Set(b.pieces.map((p) => hue(p.label)))],
    grid = Math.max(50, Math.round(Math.max(b.L, b.W) / 24 / 50) * 50);
  return html`<svg class="cut-b ${print ? 'pr' : ''}" style="--ar:${(b.L / b.W).toFixed(4)}" viewBox="-4 -4 ${b.L + 8} ${b.W + 8}" role="img" aria-label="Board ${i + 1}: ${b.sheet}, ${b.pieces.length} pieces">
    <defs>
      <pattern id="${id}g" width="${grid}" height="${grid}" patternUnits="userSpaceOnUse"><path d="M ${grid} 0 L 0 0 0 ${grid}" class="gl"/></pattern>
      ${hues.map(
        (h) =>
          html`<linearGradient id="${id}h${h}" x1="0" y1="0" x2="0" y2="1">${
            print
              ? html`<stop offset="0" stop-color="hsl(${h} 70% 90%)"/><stop offset="1" stop-color="hsl(${h} 60% 80%)"/>`
              : html`<stop offset="0" stop-color="hsl(${h} 72% 62%)"/><stop offset="1" stop-color="hsl(${h} 62% 42%)"/>`
          }</linearGradient>`
      )}
    </defs>
    <rect class="bd" x="0" y="0" width="${b.L}" height="${b.W}" rx="${print ? 0 : 6}"/>
    <rect x="0" y="0" width="${b.L}" height="${b.W}" fill="url(#${id}g)"/>
    ${b.pieces.map((p) => {
      const small = p.l < fs * 4 || p.w < fs * 1.6,
        r = Math.min(8, Math.min(p.l, p.w) * 0.04);
      return html`<g class="pc"><rect x="${p.x}" y="${p.y}" width="${p.l}" height="${p.w}" rx="${print ? 0 : r}" fill="url(#${id}h${hue(p.label)})" style="stroke:hsl(${hue(p.label)} ${print ? '45% 40%' : '90% 85%'})"/>${
        small
          ? ''
          : html`<text x="${p.x + p.l / 2}" y="${p.y + p.w / 2 - fs * 0.15}" style="font-size:${fs}px">${p.label}</text><text class="sz" x="${p.x + p.l / 2}" y="${p.y + p.w / 2 + fs * 1}" style="font-size:${fs * 0.78}px">${pieceSize(p)}${p.rot ? ' ↻' : ''}</text>`
      }<title>${p.label}: ${pieceSize(p)}mm${p.rot ? ' (turned)' : ''}</title></g>`;
    })}
  </svg>`;
}
/* each board or piece is its own soft row: a dot in its colour on the plan, then its boxes, each with its name above */
function table(kind, rows) {
  const C = COLS[kind];
  return html`<div class="cut-t cut-rows">${rows.map(
    (r, i) =>
      html`<div class="cut-r cut-r-${kind}"><span class="cut-dot" style="--h:${kind == 'parts' ? hue(r.label) : 215}"></span>${C.map(
        ([k, l, t]) => {
          const f =
            t == 'select'
              ? {
                  k: '',
                  t: 'select',
                  o: [
                    ['yes', 'Yes'],
                    ['no', 'No (grain)'],
                  ],
                }
              : t == 'board'
                ? { k: '', t: 'select', o: boardChoices() }
                : t == 'colour'
                  ? { k: '', t: 'text', max: 40, combo: 'colours', ph: k == 'cIn' ? SIDE.B : SIDE.A }
                  : kind == 'sheets' && k == 'label'
                    ? { k: '', t: 'text', max: 60, combo: 'stockCodes', ph: 'Board name or stock code' }
                    : { k: '', t, max: t == 'number' ? 100000 : 60 };
          const v = k == 'turn' ? (r.turn === false ? 'no' : 'yes') : k == 'on' ? r.on || '' : r[k];
          return html`<label class="bar-f cut-f-${k}" for="${'cut_' + kind + '_' + i + '_' + k}"><span>${l}${k == 'L' || k == 'W' || k == 'T' ? raw(' <i class="nocap">(mm)</i>') : ''}</span>${raw(fieldControl(f, v, { id: 'cut_' + kind + '_' + i + '_' + k }))}</label>`;
        }
      )}<button class="cut-x" aria-label="Remove row ${i + 1}" title="Remove" ${raw(onClick('cutDel', kind, i))}>&times;</button></div>`
  )}${rows.length ? '' : html`<p class="muted bar-none">Nothing here yet.</p>`}</div>`;
}
/** a board's thickness and colours on one line, e.g. "28mm Thickness · Inside (B) KL010 · Outside (A) KL005" */
export const boardCols = (s) => boardSpec(s).join(' · ');
/** the printed heading over each board: the title with a dark underline (pieces and % used on the right),
   then the size, thickness and colours on one bold line: "1,200 × 2,400mm  28mm Thickness  Inside (B) KL010 ..." */
function boardStrip(b, i, n, s, set) {
  return html`${set ? html`<p class="cbset">Colour Set ${set}: ${boardCols(s) || 'no colours given'}</p>` : ''}<div class="cbh"><h3>Board ${i + 1} of ${n}: ${b.sheet}</h3><span>${b.pieces.length} piece${b.pieces.length == 1 ? '' : 's'} · ${Math.round((b.used / b.area) * 100)}% used</span></div><p class="cbd">${[mm(b.W) + ' × ' + mm(b.L) + 'mm', ...boardSpec(s)].map((x) => html`<b>${x}</b>`)}</p>`;
}
/** a board's details, one per line on the printed plan: "28mm Thickness", "Inside (B) KL010", "Outside (A) KL005" */
export const boardSpec = (s) =>
  [
    s && s.T ? mm(s.T) + 'mm Thickness' : '',
    s && s.cIn ? 'Inside (B) ' + s.cIn : '',
    s && s.cOut ? 'Outside (A) ' + s.cOut : '',
  ].filter(Boolean);
/* the plan. A piece's Width box is its L and its Height box its W (as it always was), while a board's L is its
   height. The optimiser keeps a piece's L along the board's L, so the piece is handed over height-first: a piece
   that may not turn (grain) then keeps its height along the board's height. */
const flip = (P) => P.map((p) => ({ ...p, L: p.W, W: p.L }));
/* (v19.18.38) pieces set to one board are planned on that board; the rest on any board. The plans are put together */
export const planOf = (D) => {
  const P = D.parts || [],
    S = D.sheets || [],
    on = (p) => (p.on && S.some((s) => s.id == p.on) ? p.on : ''),
    runs = [
      ...S.filter((s) => P.some((p) => on(p) == s.id)).map((s) => ({
        sheets: [s],
        parts: P.filter((p) => on(p) == s.id),
      })),
      ...(P.some((p) => !on(p)) || !P.length ? [{ sheets: S, parts: P.filter((p) => !on(p)) }] : []),
    ];
  const R = runs.map((r) => optimise({ ...D, sheets: r.sheets, parts: flip(r.parts) }));
  if (R.length == 1) return R[0];
  const boards = R.flatMap((r) => r.boards),
    sum = (k) => R.reduce((a, r) => a + r.stats[k], 0),
    byType = [];
  R.forEach((r) =>
    r.stats.byType.forEach((t) => {
      const x = byType.find((y) => y.label == t.label);
      if (x) x.used += t.used;
      else byType.push({ ...t });
    })
  );
  const area = sum('area'),
    used = sum('used');
  return {
    boards,
    unplaced: R.flatMap((r) => r.unplaced),
    stats: {
      boards: boards.length,
      pieces: sum('pieces'),
      unplaced: sum('unplaced'),
      area,
      used,
      waste: area - used,
      efficiency: area ? used / area : 0,
      byType,
    },
  };
};
const sheetOf = (D, name) => D.sheets.find((x) => x.label == name);
/** the board choices for a piece: any board, or one of the boards listed (its name and colours) */
function boardChoices() {
  const S = (state.cut && state.cut.sheets) || [];
  const bCols = (s) => [s.cIn, s.cOut].filter(Boolean).join(' / ');
  return [
    ['', 'Any board'],
    ...S.map((s, i) => [s.id, (s.label || 'Board ' + (i + 1)) + (bCols(s) ? ' · ' + bCols(s) : '')]),
  ];
}
/** the Inventory product a board is, by its name or stock code (the one with its colours when there are several) */
export function boardStock(s) {
  const c = normCode(s && s.label);
  if (!c) return null;
  const L = products().filter((p) => normCode(p.item) == c || normCode(p.pid) == c);
  const col = (a, b) =>
    !b ||
    String(a || '')
      .toLowerCase()
      .startsWith(String(b).toLowerCase());
  return L.find((p) => col(p.cInName, s.cIn) && col(p.cOutName, s.cOut)) || L[0] || null;
}
/** the plan side: totals, warnings and every board. Redrawn on its own as you type */
export function cutResults() {
  const D = cutData(),
    R = planOf(D),
    S = R.stats,
    pct = Math.round(S.efficiency * 100);
  return (
    String(html`
    ${R.unplaced.length ? html`<div class="note bad"><b>${R.unplaced.length} piece${R.unplaced.length == 1 ? '' : 's'} would not fit:</b> ${[...new Set(R.unplaced.map((u) => u.label + ' (' + mm(u.W) + ' × ' + mm(u.L) + ')'))].join(', ')}. Add a bigger board, more boards, or let them turn.</div>` : ''}
    ${R.boards.map(
      (b, i) =>
        html`<div class="panel cut-bp"><h2><span>Board ${i + 1} <span class="muted">of ${R.boards.length}</span> · ${b.sheet}${boardCols(sheetOf(D, b.sheet)) ? html` <span class="cut-col">${boardCols(sheetOf(D, b.sheet))}</span>` : ''}</span><small class="muted nocap">${mm(b.W)} wide × ${mm(b.L)} high (mm) · ${b.pieces.length} pieces · ${Math.round((b.used / b.area) * 100)}% used</small></h2><div class="cut-frame" style="--ar:${(b.L / b.W).toFixed(4)}">${boardSvg(b, i)}</div></div>`
    )}
    ${R.boards.length ? '' : html`<div class="panel"><p class="empty">Add a board and some pieces to see the plan.</p></div>`}
  `) + `<template id="cutK">${kpis(S, pct)}</template>`
  );
}
const kpis = (S, pct) =>
  String(
    html`<div class="kpi"><small>Boards Needed</small><b>${S.boards}</b>${S.byType.length ? html`<span class="ksub">${S.byType.map((t) => t.used + ' × ' + t.label).join(' · ')}</span>` : ''}</div><div class="kpi"><small>Pieces Placed</small><b>${S.pieces}</b>${S.unplaced ? html`<span class="ksub">${S.unplaced} not placed</span>` : ''}</div><div class="kpi ${pct < 60 && S.boards ? 'warn' : ''}"><small>Board Used</small><b>${pct}%</b><span class="cut-meter"><i style="width:${pct}%"></i></span></div><div class="kpi"><small>Waste</small><b>${m2(S.waste)}</b></div>`
  );
/** the contract the job number belongs to, if any */
export const cutContract = (D = cutData()) => {
  const n = String(D.jobNo || '').trim();
  return n ? state.contracts.find((c) => String(c.id) == n) || null : null;
};
/** "1023456 - JOB NAME", or the page name when no job is given */
const cutTitle = (D) => jobTitle(D.jobNo, D.jobName) || 'Panel Optimiser';
export function vCutting() {
  cutIdle();
  cutGuide();
  const D = cutData(),
    S = planOf(D).stats,
    k = cutContract(D);
  return String(html`<div class="head"><div><h1 id="cutTitle">${cutTitle(D)}</h1><span class="muted">${D.jobNo || D.jobName ? 'Panel Optimiser · p' : 'P'}lan how to cut pieces from whole boards with the least waste</span></div>
    <div class="tools"><button class="mini" ${raw(onClick('cutNew'))}>Start Again</button><button class="btn" id="cutGo" ${raw(onClick('cutPrint'))}>Print Plan</button></div></div>
  <div class="cut-in" ${raw(onEvent('oninput', 'cutEdit', 'event'))} ${raw(onEvent('onchange', 'cutEdit', 'event'))}>
    <div class="panel cut-job"><h2><span>Job</span><small class="muted nocap" id="cutJobHint">${k ? 'Contract ' + k.id + ' found' : 'Type the contract number to link the plan to it'}</small></h2><div class="cut-og cut-eq">
      <div class="ff"><label for="cut_job_no">Job Number</label>${raw(fieldControl({ k: '', max: 30, combo: 'jobs' }, D.jobNo || '', { id: 'cut_job_no' }))}</div>
      <div class="ff"><label for="cut_job_name">Job Name</label>${raw(fieldControl({ k: '', max: 80 }, D.jobName || '', { id: 'cut_job_name' }))}</div>
    </div></div>
    <div class="panel cut-job cut-set"><h2><span>Cutting Settings</span><small class="muted nocap">The list clears itself after printing, or after 10 minutes untouched</small></h2><div class="cut-og cut-set-g">
      <div class="ff"><label for="cut_opt_kerf">Saw Blade <i class="nocap">(mm)</i></label>${raw(fieldControl({ k: '', t: 'number', max: 20, ph: 'Lost on every cut' }, D.kerf, { id: 'cut_opt_kerf' }))}</div>
      <div class="ff"><label for="cut_opt_trim">Edge Trim Each Side <i class="nocap">(mm)</i></label>${raw(fieldControl({ k: '', t: 'number', max: 100, ph: 'Off every edge' }, D.trim, { id: 'cut_opt_trim' }))}</div>
      <div class="ff ff-tick cut-take"><input type="checkbox" class="tick" id="cut_take" ${raw(D.take !== false ? 'checked' : '')} ${raw(canSee('stock') ? '' : 'disabled')}><label for="cut_take">Take the boards used off stock when printed</label></div>
    </div></div>
    <div class="panel cut-card"><h2><span>Boards In Stock</span><small class="muted nocap" title="How Many 0 means as many boards as needed">Width × Height · How Many 0 = ∞</small></h2>${table('sheets', D.sheets)}
      <div class="cut-add"><button class="mini" ${raw(onClick('cutAdd', 'sheets'))}>+ Add Board</button>${PRESETS.map(
        (p, i) =>
          html`<button class="mini cut-pre" ${raw(onClick('cutPreset', i))}><b>${p.label}</b> <span class="nocap">${p.W} × ${p.L}mm</span></button>`
      )}</div></div>
    <div class="panel cut-card"><h2><span>Pieces To Cut</span></h2>${table('parts', D.parts)}
      <div class="cut-add"><button class="mini" ${raw(onClick('cutAdd', 'parts'))}>+ Add Piece</button></div></div>
  </div>
  <div class="kpis cut-k" id="cutKpis">${raw(kpis(S, Math.round(S.efficiency * 100)))}</div>
  <div class="cut-out" id="cutOut">${raw(cutResults())}</div>`);
}
/** (v19.18.30, the owner's request) the rainbow glow walks the page one box at a time, top to bottom and left to right
    as the boxes sit on screen: the job, the board (thickness, colours), then each piece (width, height, how many). It
    goes to the next empty box after the last one typed in (one left empty is passed by); a new piece starts it again
    from that piece. */
let cutAt = '';
export function cutGuide() {
  requestAnimationFrame(() => {
    document.querySelectorAll('#main .cut-in .nx-glow').forEach((e) => e.classList.remove('nx-glow'));
    const D = state.cut;
    if (!D || !document.querySelector('#main .cut-in')) return;
    const ids = [...document.querySelectorAll('#main .cut-in input[id], #main .cut-in select[id]')]
      .filter((e) => e.offsetParent && e.type != 'checkbox' && !/_on$/.test(e.id))
      .map((e) => ({ id: e.id, r: e.getBoundingClientRect() }))
      .sort((a, b) => (Math.abs(a.r.top - b.r.top) > 8 ? a.r.top - b.r.top : a.r.left - b.r.left))
      .map((x) => x.id);
    if (!D.parts.length) return;
    const at = ids.indexOf(cutAt),
      next = ids.slice(at + 1).find((id) => {
        const e = document.getElementById(id);
        return e && !String(e.value).trim();
      }),
      e = next && document.getElementById(next);
    const w = e && e.closest('.bar-f, .ff');
    if (w) w.classList.add('nx-glow');
  });
}
/* redraw only the plan and the totals, so the box being typed in keeps its place */
let saveT = 0;
function refresh() {
  const o = $('#cutOut'),
    k = $('#cutKpis');
  if (!o) return render(true);
  o.innerHTML = cutResults();
  const t = $('#cutK');
  if (t && k) {
    k.innerHTML = t.innerHTML;
    t.remove();
  }
  clearTimeout(saveT);
  saveT = setTimeout(store, 400);
}
/* the title, the contract hint and the Save To Contract button follow the job boxes */
function jobBits() {
  const D = cutData(),
    k = cutContract(D),
    t = $('#cutTitle'),
    h = $('#cutJobHint'),
    b = $('#cutToC');
  if (t) t.textContent = cutTitle(D);
  if (h) h.textContent = k ? 'Contract ' + k.id + ' found' : 'Type the contract number to link the plan to it';
  if (b) b.hidden = !(k && canSee('contracts'));
}
/* (v19.18.38, the owner's choice) 10 minutes with nothing typed and the list clears, ready for the next one */
export const CUT_IDLE = 10 * 60 * 1000;
let idleT = 0;
function cutTouched() {
  cutData().touched = Date.now();
  clearTimeout(idleT);
  idleT = setTimeout(cutIdle, CUT_IDLE);
}
/** clear the list if it has sat untouched for 10 minutes (checked by a timer, and when the page opens) */
export function cutIdle() {
  const D = cutData();
  if (!D.touched || Date.now() - D.touched < CUT_IDLE - 1000) return;
  if (
    view == 'cutting' &&
    document.activeElement &&
    document.activeElement.closest &&
    document.activeElement.closest('.cut-in')
  ) {
    cutTouched();
    return;
  }
  cutClear();
  if (view == 'cutting') {
    render();
    toast('The Panel Optimiser was left for 10 minutes, so it has cleared for a new cutting list');
  }
}
/** a fresh list, keeping the saw settings, the take-from-stock choice and the boards' names */
function cutClear() {
  const D = cutData();
  state.cut = { ...BLANK(), kerf: D.kerf, trim: D.trim, take: D.take, jobs: D.jobs, v195: 1, v19129: 1 };
  store();
}
/* a box changed: read it back into the list (ids are cut_<kind>_<row>_<field>) */
export function cutEdit(e) {
  const t = e && e.target,
    m = t && /^cut_(sheets|parts|opt|job)_(\w+?)(?:_(\w+))?$/.exec(t.id);
  if (t && t.id == 'cut_take') {
    cutData().take = !!t.checked;
    store();
    return;
  }
  if (!m) return;
  const D = cutData();
  cutTouched();
  if (m[1] == 'job') {
    if (m[2] == 'no') {
      D.jobNo = SAFE.text(t.value, 30);
      /* a known contract fills the job name in (unless one was typed) */
      const k = cutContract(D),
        nm = $('#cut_job_name');
      if (k && nm && (!D.jobName || D.jobName == D.autoName)) {
        D.jobName = D.autoName = k.name || '';
        nm.value = D.jobName;
      }
    } else D.jobName = SAFE.text(t.value, 80);
    jobBits();
    cutAt = t.id;
  } else if (m[1] == 'opt') D[m[2]] = SAFE.num(t.value, { min: 0, max: m[2] == 'kerf' ? 20 : 100, dp: 1 }) ?? 0;
  else {
    const r = D[m[1]][+m[2]],
      k = m[3];
    if (!r) return;
    if (k == 'label') r.label = SAFE.text(t.value, 60);
    else if (k == 'cIn' || k == 'cOut') r[k] = SAFE.text(t.value, 40);
    else if (k == 'turn') r.turn = t.value != 'no';
    else if (k == 'on') r.on = SAFE.text(t.value, 20);
    else if (!t.value.trim() && (m[1] == 'parts' || k == 'T')) r[k] = '';
    else
      r[k] =
        SAFE.num(t.value, { min: 0, max: k == 'qty' ? 5000 : k == 'T' ? 200 : 100000, dp: k == 'qty' ? 0 : 1 }) ?? 0;
    cutAt = t.id;
  }
  refresh();
  cutGuide();
}
export function cutAdd(kind) {
  const D = cutData();
  cutAt = '';
  if (!D[kind] || D[kind].length >= 200) return;
  D[kind].push(
    kind == 'sheets' ? { label: 'Board', L: 2400, W: 1200, qty: 0, id: shortId('B') } : BLANK_PIECE(D.parts.length + 1)
  );
  store();
  render(true);
}
/* one of the usual boards (if it is already listed, nothing changes) */
export function cutPreset(i) {
  const D = cutData(),
    p = PRESETS[i];
  if (!p) return;
  if (D.sheets.some((s) => s.L == p.L && s.W == p.W && s.label == p.label))
    return toast(p.label + ' is already listed');
  if (D.sheets.length >= 200) return;
  D.sheets.push({ ...p, qty: 0, id: shortId('B') });
  store();
  render(true);
}
export function cutDel(kind, i) {
  const D = cutData();
  if (!D[kind]) return;
  D[kind].splice(i, 1);
  store();
  render(true);
}
export function cutNew() {
  askIn('Start a new cut list?', 'The list on screen is cleared, ready for the next one.', 'Start Again', () => {
    cutClear();
    render();
  });
}
/* save under a name (saving again with the same name replaces it) */
export function cutSave() {
  const D = cutData();
  form(
    'Save Cut List',
    [{ k: 'name', l: 'Name', req: 1, max: 60 }],
    { name: D.name || jobTitle(D.jobNo, D.jobName) },
    (o) => {
      const name = SAFE.text(o.name, 60),
        copy = JSON.parse(
          JSON.stringify({
            name,
            jobNo: D.jobNo,
            jobName: D.jobName,
            kerf: D.kerf,
            trim: D.trim,
            sheets: D.sheets,
            parts: D.parts,
          })
        );
      D.name = name;
      D.jobs = D.jobs.filter((j) => j.name != name);
      D.jobs.unshift({ ...copy, at: today(), by: USER });
      D.jobs = D.jobs.slice(0, 100);
      audit('Cut list saved', name, D.parts.length + ' piece types');
      toast('Saved ' + name);
    }
  );
}
export function cutJobs() {
  const D = cutData();
  openModal(
    String(
      html`<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><h2>Saved Cut Lists</h2><div class="cut-jobs">${
        D.jobs.length
          ? D.jobs.map(
              (j, i) =>
                html`<div class="row"><span><b>${j.name}</b><br><span class="muted">${j.parts.length} piece types · saved ${fd(j.at)} by ${j.by || '-'}</span></span><span class="acts"><button class="mini pri" ${raw(onClick('cutOpen', i))}>Open</button><button class="mini del" ${raw(onClick('cutForget', i))}>Delete</button></span></div>`
            )
          : html`<p class="empty">Nothing saved yet. Use Save on the Panel Optimiser to keep a list.</p>`
      }</div><div class="mact"><button class="btn ghost" data-act="closeModal">Close</button></div>`
    )
  );
}
export function cutOpen(i) {
  const D = cutData(),
    j = D.jobs[i];
  if (!j) return;
  Object.assign(
    D,
    JSON.parse(
      JSON.stringify({
        name: j.name,
        jobNo: j.jobNo || '',
        jobName: j.jobName || '',
        kerf: j.kerf,
        trim: j.trim,
        sheets: j.sheets,
        parts: j.parts,
      })
    )
  );
  store();
  closeModal();
  render();
  toast('Opened ' + j.name);
}
export function cutForget(i) {
  const D = cutData(),
    j = D.jobs[i];
  if (!j) return;
  askIn(
    'Delete ' + j.name + '?',
    'The saved cut list is removed for everyone.',
    'Delete',
    () => {
      D.jobs.splice(i, 1);
      audit('Cut list deleted', j.name, '');
      store();
      cutJobs();
    },
    true
  );
}
/* the plan on the company's standard A4 report: job first, totals, the cut list, then each board.
   asHtml: hand the page back (to keep on the contract) instead of opening it */
function planDoc(asHtml) {
  const D = cutData(),
    R = planOf(D),
    S = R.stats;
  if (!R.boards.length) {
    toast('Add a board and some pieces first');
    return null;
  }
  /* (v19.18.38, the owner's request) boards in more than one colour: each colour set gets a letter, printed in a heavy
     band over every board and in the tables, so nobody cuts a piece from the wrong colour */
  const sets = [...new Set(D.sheets.map((s) => boardCols(s)))],
    setOf = (s) => (sets.length > 1 ? String.fromCharCode(65 + sets.indexOf(boardCols(s || {}))) : ''),
    fromOf = (p) => {
      const s = p.on && D.sheets.find((x) => x.id == p.on);
      return s ? s.label + (setOf(s) ? ' (Set ' + setOf(s) + ')' : '') : 'Any board';
    };
  const boards = R.boards
    .map(
      (b, i) =>
        `<section class="cbp">${boardStrip(b, i, R.boards.length, sheetOf(D, b.sheet), setOf(sheetOf(D, b.sheet)))}${boardSvg(b, i, true)}</section>`
    )
    /* three boards to a printed page, starting on a fresh page */
    .reduce((pages, sec, i) => {
      if (i % 3 == 0) pages.push([]);
      pages[pages.length - 1].push(sec);
      return pages;
    }, [])
    .map((pg) => `<div class="cbpg">${pg.join('')}</div>`)
    .join('');
  const title = jobTitle(D.jobNo, D.jobName);
  return printDoc(
    title || 'Cutting Plan',
    (title ? 'Cutting Plan · ' : '') +
      'Saw Blade ' +
      mm(D.kerf) +
      'mm · Edge Trim ' +
      mm(D.trim) +
      'mm · Sizes Width × Height',
    [],
    [],
    {
      kind: 'Cutting Plan',
      asHtml,
      groups: [
        {
          t: 'Job',
          r: [
            ['Job Number', D.jobNo || '-'],
            ['Job Name', D.jobName ? String(D.jobName).toLocaleUpperCase('en-GB') : '-'],
          ],
        },
      ],
      kpis: [
        ['Boards Needed', String(S.boards), S.byType.map((t) => t.used + ' × ' + t.label).join(', ')],
        ['Pieces', String(S.pieces), S.unplaced ? S.unplaced + ' not placed' : ''],
        ['Board Used', Math.round(S.efficiency * 100) + '%'],
        ['Waste', m2(S.waste)],
      ],
      tables: [
        {
          t: 'Cut List',
          h: ['Name', 'Width (mm)', 'Height (mm)', 'How many', 'Can turn', 'Cut from'],
          align: ['l', 'c', 'c', 'c', 'c', 'l'],
          r: D.parts.map((p) => [
            p.label,
            mm(p.L),
            mm(p.W),
            String(p.qty),
            p.turn === false ? 'No (grain)' : 'Yes',
            fromOf(p),
          ]),
        },
        {
          t: 'Boards',
          h: [
            'Board',
            ...(sets.length > 1 ? ['Colour set'] : []),
            'Width (mm)',
            'Height (mm)',
            'Thickness (mm)',
            'Inside (B)',
            'Outside (A)',
            'Used',
          ],
          align: ['l', ...(sets.length > 1 ? ['c'] : []), 'c', 'c', 'c', 'l', 'l', 'c'],
          r: S.byType.map((t) => {
            const s = sheetOf(D, t.label) || {};
            return [
              t.label,
              ...(sets.length > 1 ? [setOf(s)] : []),
              mm(s.W || 0),
              mm(s.L || 0),
              s.T ? mm(s.T) : '-',
              s.cIn || '-',
              s.cOut || '-',
              String(t.used),
            ];
          }),
        },
        ...(R.unplaced.length
          ? [
              {
                t: 'Not Placed',
                h: ['Name', 'Width (mm)', 'Height (mm)'],
                align: ['l', 'c', 'c'],
                r: R.unplaced.map((u) => [u.label, mm(u.W), mm(u.L)]),
              },
            ]
          : []),
      ],
      pre:
        sets.length > 1
          ? String(
              html`<p class="cbwarn">This plan uses boards in ${sets.length} different colours (Sets ${sets.map((x, i) => String.fromCharCode(65 + i)).join(', ')}). Check the colour set printed over each board before cutting.</p>`
            )
          : '',
      post: `<style>.cbwarn{border:.6mm solid #13233a;background:#fff4cc;padding:2.5mm 3.5mm;font-weight:700;font-size:10pt;margin:0 0 4mm}.cbset{margin:0 0 1.5mm;padding:1.6mm 3mm;background:#13233a;color:#fff;font-weight:800;font-size:10.5pt;letter-spacing:.02em;-webkit-print-color-adjust:exact;print-color-adjust:exact}.cbpg{break-before:page;padding-top:12mm}.cbp{break-inside:avoid;margin:0 0 8mm}.cbp h3{display:flex;justify-content:flex-start;align-items:baseline;gap:4mm}.cbh{display:flex;align-items:baseline;gap:4mm;border-bottom:.5mm solid #012b59;padding-bottom:1.2mm}.cbh h3{margin:0;display:block}.cbh h3::before{content:none}.cbh span{margin-left:auto;font-size:8.6pt;color:#5b6b80;white-space:nowrap}.cbd{display:flex;flex-wrap:wrap;gap:1mm 6mm;margin:1.6mm 0 2.5mm;font-size:9pt;color:#13233a}.cbd b{white-space:nowrap}.cbp .cut-b{width:calc(62mm * var(--ar));max-width:100%;max-height:none;margin:0 auto}.cbp h3 span{margin-left:auto;font-weight:400;color:#5b6b80;font-size:8pt}.cut-b{display:block;width:100%;height:auto;max-height:110mm;border:.3mm solid #13233a;border-radius:1.5mm}.cut-b .bd{fill:#f7f9fc}.cut-b .gl{fill:none;stroke:#e3e8ef;stroke-width:1}.cut-b rect{stroke-width:2}.cut-b text{text-anchor:middle;dominant-baseline:middle;fill:#13233a;font-weight:700;font-family:Arial,sans-serif}.cut-b text.sz{font-weight:400}</style>${boards}`,
    }
  );
}
export function cutPrint() {
  const D = cutData();
  if (!planOf(D).boards.length) return planDoc(false);
  planDoc(false);
  /* (v19.18.38, the owner's choices) the boards used come off stock (when ticked), then the list clears */
  if (D.take !== false) cutTake(D);
  cutClear();
  render();
}
/** take the boards the plan uses off stock: each board that is an Inventory product (by its name or stock code) */
function cutTake(D) {
  if (!canSee('stock')) return;
  const R = planOf(D),
    note = 'Panel Optimiser' + (jobTitle(D.jobNo, D.jobName) ? ' ' + jobTitle(D.jobNo, D.jobName) : ''),
    took = [],
    none = [];
  R.stats.byType.forEach((t) => {
    const s = sheetOf(D, t.label),
      p = s && boardStock(s),
      r = p && prod(p.pid);
    if (!r) return none.push(t.label);
    state.items.unshift(moveRow(r, 'remove', t.used, Math.max(0, (+r.stock || 0) - t.used), { note }));
    took.push(t.used + ' × ' + r.item + ' (' + stockText(prod(r.pid)) + ' left)');
  });
  if (took.length) audit('Boards taken off stock', jobTitle(D.jobNo, D.jobName) || 'Panel Optimiser', took.join(', '));
  toast(
    (took.length ? 'Taken off stock: ' + took.join(', ') + '. ' : '') +
      (none.length ? 'Not in Inventory, so not taken: ' + none.join(', ') : '')
  );
}
