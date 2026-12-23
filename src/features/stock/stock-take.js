/* features/stock/stock-take: the Stock Take tab in Inventory.

   1. Import the stock sheet (the office Excel file: one sheet per area) or a CSV.
   2. Print count sheets by area, in the same layout, or export them back to Excel.
   3. Type the counts in (by area). Standard users count blind; managers can show system quantities.
   4. Check the differences, then a manager applies the counts to stock.
   Every stock take is kept, so next year's can be compared and its sheets printed straight away. */
import { onClick, onEvent } from '../../core/actions.js';
import { fd, nowT, today } from '../../core/dates.js';
import { $, $$, esc } from '../../core/dom.js';
import { money, sum } from '../../core/format.js';
import { ICONS, svg } from '../../core/icons.js';
import { uuid } from '../../core/ids.js';
import { readXlsx, sheetName, xlsxBlob } from '../../core/xlsx.js';
import { hex } from '../../config/colours.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { SAFE } from '../../data/sanitize.js';
import { state } from '../../data/state.js';
import { can } from '../../domain/permissions.js';
import {
  areaOf,
  COL_KEY,
  colTxt,
  moveRow,
  prodRows,
  products,
  sizeNote,
  stkId,
  stockParts,
  unitLabel,
} from '../../domain/stock.js';
import {
  SHEET_COLS,
  SHEET_WIDTHS,
  areaLines,
  areaList,
  planImport,
  sheetArea,
  sheetColours,
  sheetDesc,
  sheetLines,
  appliedStock,
  variance,
  varianceTotals,
} from '../../domain/stock-take.js';
import { srchMatch, srchText } from '../search/search.js';
import { need } from '../auth/session.js';
import { pagerH, paginate } from '../../ui/components/table.js';
import { download } from '../../ui/download.js';
import { form } from '../../ui/forms/form.js';
import { askYes, closeModal, openModal } from '../../ui/modal.js';
import { fitPage, printDoc, PRINT_BAR_CSS, printBar } from '../../print/print.js';
import { LOGO_SRC } from '../../core/assets.js';
import { html, raw } from '../../core/html.js';
import { company } from '../../data/company.js';
import { render } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';
import { uiState } from '../../ui/ui-state.js';
import { celebrate } from '../../ui/success.js';
import * as repos from '../../data/repository.js';

const UPLOAD = 'M12 16V4M6 10l6-6 6 6M4 20h16',
  PRINT = 'M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z';
/* ---- data ---- */
const takes = () => (state.stakes = Array.isArray(state.stakes) ? state.stakes : []);
/** the stock take being counted now, if any */
export const openTake = () => takes().find((t) => t.status == 'open') || null;
const areasNow = () => areaList(products(), state.stockAreas);

/* ---------------- the tab ---------------- */
/** tog: the Inventory tab bar, already drawn */
export function vTake(tog) {
  const T = openTake(),
    Ad = can('money'),
    Own = can('manage');
  const tools = `<button class="btn ghost sm" data-act="takeImport">${svg(UPLOAD)}Import Stock Sheet</button><button class="btn ghost sm" data-act="takePrint">${svg(PRINT)}Count Sheets</button><button class="btn ghost sm" data-act="takeExport">Export To Excel</button>`;
  const head = `<div class="head"><div><h1>Inventory</h1><span class="muted">${T ? esc(T.name) + ' · started ' + fd(T.date) + ' by ' + esc(T.by) : 'Stock take'}</span></div><div class="tools">${tools}</div></div>${tog}`;
  const past = takes().filter((t) => t.status == 'done');
  const pastH = past.length
    ? `<div class="panel" style="margin-top:1rem"><h2>Previous Stock Takes</h2><div class="tw"><table class="ptb fx t-inv tk-past"><thead><tr><th class="i-item">Stock Take</th><th class="m-when">Date</th><th class="tk-sys">Lines Counted</th>${Ad ? '<th class="tk-m">Value Before</th><th class="tk-m">Value After</th><th class="tk-m">Difference</th>' : ''}<th class="m-by">Applied By</th><th class="i-gap"></th><th class="ac"><span class="sr">Actions</span></th></tr></thead><tbody>${past
        .slice()
        .reverse()
        .map(
          (t) =>
            `<tr><td class="i-item"><b>${esc(t.name)}</b></td><td class="m-when">${fd(t.date)}</td><td class="tk-sys">${t.result ? t.result.counted : Object.keys(t.counts).length}</td>${Ad ? `<td class="tk-m">${t.result ? money(t.result.sysValue) : '-'}</td><td class="tk-m">${t.result ? money(t.result.sysValue + t.result.diffValue) : '-'}</td><td class="tk-m ${t.result && t.result.diffValue > 0 ? 'tk-up' : t.result && t.result.diffValue < 0 ? 'tk-dn' : ''}">${t.result ? (t.result.diffValue > 0 ? '+' : t.result.diffValue < 0 ? '−' : '') + money(Math.abs(t.result.diffValue)) : '-'}</td>` : ''}<td class="m-by">${esc(t.appliedBy || '-')}${t.appliedAt ? ' · ' + fd(new Date(t.appliedAt).toISOString().slice(0, 10)) : ''}</td><td class="i-gap"></td><td class="ac"><div class="acts r"><button class="mini" ${onClick('takeReport', t.id)}>Report</button><button class="mini" ${onClick('takeExportRun', 'counts', t.id)}>Excel</button></div></td></tr>`
        )
        .join('')}</tbody></table></div></div>`
    : '';
  if (!T) {
    const P = products(),
      A = areasNow(),
      last = past[past.length - 1],
      per = Object.fromEntries(A.map((a) => [a, areaLines(P, a).length])),
      step = (n, t, d, btn) =>
        `<div class="tk-step"><span class="tk-n">${n}</span><b>${t}</b><p>${d}</p>${btn || ''}</div>`;
    return `${head}<div class="take-home">
    <div class="panel tk-hero"><div><h2>Stock Take</h2><p class="muted">Count everything area by area, check the differences, then put the counts into stock in one go.</p></div>
      <dl class="tk-facts"><div><dt>Products</dt><dd>${P.length}</dd></div><div><dt>Locations</dt><dd>${A.length}</dd></div>${Ad ? `<div><dt>Stock Value</dt><dd>${money(P.reduce((s2, r) => s2 + (+r.stock || 0) * (+r.cost || 0), 0))}</dd></div>` : ''}<div><dt>Last Stock Take</dt><dd>${last ? esc(fd(last.date)) : 'None yet'}</dd></div></dl></div>
    <div class="tk-steps">
      ${step(1, 'Import The Stock Sheet', 'The office Excel file, one sheet per area. Or add products as usual.', '<button class="btn ghost sm" data-act="takeImport">Import Stock Sheet</button>')}
      ${step(2, 'Print Count Sheets', 'One sheet per area for the team to fill in by hand, or count on a tablet.', '<button class="btn ghost sm" data-act="takePrint">Print Count Sheets</button>')}
      ${step(3, 'Count', 'Type in the counts area by area. Standard users count blind, without the system figure.', Own ? '<button class="btn sm" data-act="takeStart">Start Stock Take</button>' : '<span class="muted">An Administrator starts the stock take</span>')}
      ${step(4, 'Check And Apply', 'Look over the differences, then a manager applies the counts to stock.', '')}
    </div>
    <div class="panel tk-areas-home"><h2><span>Locations To Count</span><small class="muted nocap">${P.length} lines</small></h2>${
      A.length
        ? `<div class="tk-ag">${A.map((a) => `<div class="tk-ac"><b>${esc(a)}</b><span>${per[a]} line${per[a] == 1 ? '' : 's'}</span></div>`).join('')}</div>`
        : '<p class="empty">No products yet. Import the stock sheet to begin.</p>'
    }</div>
    ${pastH}</div>`;
  }
  const U = uiState.take,
    P = products(),
    A = areaList(P, state.stockAreas),
    V = variance(T, P),
    tot = varianceTotals(V),
    byArea = Object.fromEntries(A.map((a) => [a, { n: 0, c: 0 }]));
  V.forEach((v) => {
    const b = byArea[areaOf(v.r)];
    if (b) {
      b.n++;
      if (v.counted != null) b.c++;
    }
  });
  if (U.area && !byArea[U.area]) U.area = '';
  /* only a manager has the Differences filter (it would show a blind counter which counts are off) */
  if (U.f == 'diff' && !Own) U.f = 'all';
  /* (v19.18.25, the owner's choice) a manager sees the system quantities unless they hide them */
  const show = !U.hideSys && Own;
  const qq = (U.q || '').trim().toLowerCase();
  const order = areaLines(P, U.area),
    vm = new Map(V.map((v) => [v.r.pid, v])),
    L = order
      .map((r) => vm.get(r.pid))
      .filter(
        (v) =>
          (!qq || srchMatch(srchText(v.r), qq)) &&
          (U.f == 'all' || (U.f == 'todo' ? v.counted == null : U.f == 'diff' ? v.diff : v.counted != null))
      ),
    pg = paginate(U, L);
  const K = [
    ['Lines', tot.lines],
    ['Counted', tot.counted, tot.left ? '' : 'good'],
    ['Still To Count', tot.left, tot.left ? 'warn' : ''],
    /* over and under would tell a blind counter how their count compares with the system */
    ...(Own
      ? [
          ['Over', tot.over],
          ['Under', tot.under, tot.under ? 'bad' : ''],
        ]
      : []),
    ...(Ad ? [['Difference', money(tot.diffValue), tot.diffValue < 0 ? 'bad' : '']] : []),
  ];
  const pct = tot.lines ? Math.round((tot.counted / tot.lines) * 100) : 0;
  const chip = (a, t, b) =>
    `<button class="tk-card ${U.area == a ? 'on' : ''} ${b && b.n && b.c == b.n ? 'done' : ''}" ${onClick('takeArea', a)}><b>${esc(t)}</b><small>${b ? b.c + ' of ' + b.n + (b.n && b.c == b.n ? ' · done' : '') : ''}</small><i style="width:${b && b.n ? Math.round((b.c / b.n) * 100) : 0}%"></i></button>`;
  const fch = (v, t) => `<button class="chip ${U.f == v ? 'on' : ''}" ${onClick('setUI', 'take.f', v)}>${t}</button>`;
  /* (v19.18.26, the owner's choice) laid out like the Inventory list. Each line: Stock ID, the item, where it is kept,
     colours and the unit it is counted in; managers also see what the system has In Stock and the difference, and
     administrators the cost and value before and after the count (the difference green or red). Who counted it sits
     just before the count, and the count box is at the far right, like a button. */
  const vd = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + money(Math.abs(n));
  const rows = pg.rows
    .map((v) => {
      const r = v.r,
        loc = r.location && r.location != '-' ? r.location : '',
        cols = colTxt(r),
        unit = stockParts(r)[1].replace(/^× /, ''),
        sz = sizeNote(r),
        before = v.sys * v.cost,
        after = v.counted == null ? null : v.counted * v.cost;
      return `<tr class="${v.counted != null ? 'tk-done' : ''}"><td class="i-id"><code>${esc(r.pid)}</code></td><td class="i-item" title="${esc([r.item, r.desc].filter(Boolean).join(' · '))}"><b>${esc(r.nocode ? r.desc || r.item : r.item)}</b>${!r.nocode && r.desc ? `<small>${esc(r.desc)}${sz ? ' · ' + esc(sz) : ''}</small>` : ''}${loc ? `<small class="tk-loc">${esc(loc)}</small>` : ''}</td><td class="i-loc c-sm"><span>${loc ? esc(loc) : '<span class="muted">Not set</span>'}</span>${U.area ? '' : `<small>${esc(areaOf(r))}</small>`}</td><td class="i-col c-md"><span>${esc(cols)}</span></td><td class="tk-unit">${esc(unit)}</td>${show ? `<td class="tk-sys"><b>${esc(String(v.sys))}</b></td><td class="i-diff ${v.diff > 0 ? 'tk-up' : v.diff < 0 ? 'tk-dn' : ''}">${v.diff == null ? '' : (v.diff > 0 ? '+' : '') + v.diff}</td>` : ''}${show && Ad ? `<td class="tk-m c-md">${money(v.cost)}</td><td class="tk-m c-md">${money(before)}</td><td class="tk-m c-md">${after == null ? '<span class="muted">-</span>' : money(after)}</td><td class="tk-m ${after == null || after == before ? '' : after > before ? 'tk-up' : 'tk-dn'}">${after == null ? '' : vd(after - before)}</td>` : ''}<td class="i-gap"></td><td class="c-sm muted tk-by">${esc(v.by || '')}</td><td class="tk-in"><span class="cnt-w"><input class="cnt" type="number" inputmode="decimal" min="0" step="any" aria-label="Count for ${esc(r.item)}" value="${v.counted ?? ''}" data-pid="${esc(r.pid)}" ${onEvent('onchange', 'takeSet', r.pid, 'this.value')} ${onEvent('onkeydown', 'takeKey', 'event')} ${onEvent('oninput', 'takeNum', 'this')}><span class="cnt-st"><button type="button" tabindex="-1" aria-label="One more" ${onClick('takeStep', r.pid, 1)}>&#9650;</button><button type="button" tabindex="-1" aria-label="One less" ${onClick('takeStep', r.pid, -1)}>&#9660;</button></span></span></td></tr>`;
    })
    .join('');
  return `${head}
  <div class="kpis">${K.map((k) => `<div class="kpi ${k[2] || ''}"><small>${k[0]}</small><b>${k[1]}</b></div>`).join('')}</div>
  <div class="tk-prog"><i style="width:${pct}%"></i><span>${pct}% counted</span></div>
  <div class="tk-areas tk-cards">${chip('', 'All Locations', { n: tot.lines, c: tot.counted })}${A.map((a) => chip(a, a, byArea[a])).join('')}</div>
  <div class="invbar"><label class="invq">${svg(ICONS.search)}<input type="search" autocomplete="off" maxlength="80" placeholder="Find a line: code, description, location" aria-label="Find a line" value="${esc(U.q || '')}" ${onEvent('oninput', 'takeSearch', 'this.value')}></label>${fch('all', 'All')}${fch('todo', 'To Count')}${fch('done', 'Counted')}${Own ? fch('diff', 'Differences') : ''}</div>
  <div class="tw"><table class="ptb fx t-inv tk-t"><thead><tr><th class="i-id">ID</th><th class="i-item">Item</th><th class="i-loc c-sm">Sub Area</th><th class="i-col c-md">Colours</th><th class="tk-unit">Unit</th>${show ? '<th class="tk-sys" title="What the system says is there">In Stock</th><th class="i-diff">Diff</th>' : ''}${show && Ad ? '<th class="tk-m c-md">Cost Each</th><th class="tk-m c-md">Value Before</th><th class="tk-m c-md">Value After</th><th class="tk-m">Value Diff</th>' : ''}<th class="i-gap"></th><th class="c-sm tk-by">Counted By</th><th class="tk-in">Counted</th></tr></thead><tbody>${rows || '<tr><td colspan="14" class="empty">No lines here.</td></tr>'}</tbody></table></div>
  ${pagerH('take', pg, 'lines')}
  <div class="acts tk-foot">${Own ? `<button class="btn ghost" data-act="takeShow">${show ? 'Hide' : 'Show'} System Quantities</button>` : ''}${Own ? `<button class="btn ghost" ${onClick('takeReport', T.id)}>Difference Report</button>` : ''}${Own ? `<button class="btn ghost" style="color:var(--red)" data-act="takeCancel">Cancel Stock Take</button><button class="btn green" data-act="takeApply">Finish And Apply Counts</button>` : ''}</div>
  ${pastH}`;
}
export function takeArea(a) {
  uiState.take.area = a;
  uiState.take.page = 1;
  render();
}
export function takeSearch(v) {
  uiState.take.q = SAFE.text(v, 80);
  uiState.take.page = 1;
  /* (optimisation) redrawn once typing pauses, not on every key (as the top search does) */
  clearTimeout(takeSearch.t);
  takeSearch.t = setTimeout(() => render(true), 120);
}
export function takeShow() {
  if (!need('manage', 'Showing system quantities')) return;
  uiState.take.hideSys = !uiState.take.hideSys;
  render();
}

/* ---------------- start, count, apply ---------------- */
export function takeStart() {
  if (!need('manage', 'Starting a stock take')) return;
  if (openTake()) return toast('A stock take is already running');
  const d = new Date();
  form(
    'Start Stock Take',
    [
      { k: 'name', l: 'Name', req: 1, max: 60, w: 'full' },
      { k: 'date', l: 'Count date', t: 'date', req: 1 },
    ],
    { name: 'Stock Take ' + d.toLocaleString('en-GB', { month: 'long', year: 'numeric' }), date: today() },
    (o) => {
      const snap = {};
      products().forEach((r) => (snap[r.pid] = { q: +r.stock || 0, c: +r.cost || 0 }));
      takes().push({
        id: 'ST-' + uuid().slice(0, 8),
        name: SAFE.text(o.name, 60),
        date: SAFE.date(o.date) || today(),
        by: USER,
        status: 'open',
        counts: {},
        snap,
      });
      uiState.take = { ...uiState.take, area: '', f: 'all', page: 1, q: '' };
      audit('Stock take started', SAFE.text(o.name, 60), products().length + ' lines');
      celebrate('Stock Take Started', SAFE.text(o.name, 60) + ' · ' + products().length + ' lines to count');
    }
  );
}
/** a count typed in (blank removes it) */
export function takeSet(pid, v) {
  const T = openTake();
  if (!T) return;
  const s = String(v ?? '').trim();
  if (s === '') delete T.counts[pid];
  else {
    const q = SAFE.num(s, { min: 0, max: 1e7, dp: 3 });
    /* a typo such as -3 is refused, not stored as 0; the box goes back to what was counted before */
    if (q == null || parseFloat(s) < 0) {
      const box = $$('#main input.cnt').find((i) => i.dataset.pid == pid);
      if (box) box.value = T.counts[pid] ? T.counts[pid].q : '';
      return toast(q == null ? 'Type a number' : 'A count cannot be less than 0');
    }
    const r = products().find((x) => x.pid == pid);
    /* the system figure at the moment it was counted: applying adds only the difference found */
    T.counts[pid] = { q, by: USER, at: Date.now(), sys: r ? +r.stock || 0 : undefined };
  }
  store();
  render(true);
}
/** Enter moves to the next count box */
export function takeKey(e) {
  /* numbers only: no e, +, - or letters */
  if (e.key && e.key.length == 1 && !/[\d.]/.test(e.key) && !e.ctrlKey && !e.metaKey) return e.preventDefault();
  if (e.key == 'ArrowUp' || e.key == 'ArrowDown') {
    e.preventDefault();
    return takeStep(e.target.dataset.pid, e.key == 'ArrowUp' ? 1 : -1);
  }
  if (e.key != 'Enter') return;
  e.preventDefault();
  const all = $$('#main input.cnt'),
    i = all.indexOf(e.target);
  e.target.blur();
  setTimeout(() => {
    const n = $$('#main input.cnt')[i + 1];
    if (n) {
      n.focus();
      n.select();
    }
  }, 30);
}
export function takeCancel() {
  if (!need('manage', 'Cancelling a stock take')) return;
  const T = openTake();
  if (!T) return;
  askYes(
    'Cancel ' + T.name + '?',
    Object.keys(T.counts).length + ' counts typed so far are thrown away. Stock is not changed.',
    'Cancel stock take',
    () => {
      state.stakes = takes().filter((t) => t !== T);
      audit('Stock take cancelled', T.name, Object.keys(T.counts).length + ' counts');
      store();
      render();
    },
    true
  );
}
export function takeApply() {
  if (!need('manage', 'Applying a stock take')) return;
  const T = openTake();
  if (!T) return;
  const P = products(),
    tot = varianceTotals(variance(T, P)),
    to = (r) => appliedStock(T.counts[r.pid], r.stock, T.snap && T.snap[r.pid] ? T.snap[r.pid].q : null),
    change = P.filter((r) => T.counts[r.pid] && to(r) != r.stock).length;
  /* (v19.18.26) nothing to apply yet: say so rather than asking to apply 0 counts */
  if (!tot.counted) return toast('Nothing has been counted yet: type a count on at least one line first');
  askYes(
    'Apply ' + tot.counted + ' counts?',
    `${change} product${change == 1 ? ' changes' : 's change'} stock level. ${tot.left == 1 ? '1 line was not counted and stays as it is. ' : tot.left ? tot.left + ' lines were not counted and stay as they are. ' : ''}This finishes ${T.name}.`,
    'Apply counts',
    () => {
      const now = Date.now(),
        td = today();
      P.forEach((r) => {
        const c = T.counts[r.pid];
        if (!c) return;
        const was = +r.stock || 0,
          q = to(r);
        prodRows(r.pid).forEach((x) => Object.assign(x, { lastCount: c.q, countedAt: td, countedBy: c.by }));
        if (q != was)
          repos.stockRows.first(
            moveRow(prodRows(r.pid)[0], q > was ? 'add' : 'remove', +Math.abs(q - was).toFixed(3), q, {
              note:
                T.name +
                (q == c.q
                  ? ' (counted ' + c.q + ', was ' + was + ')'
                  : ' (counted ' + c.q + ', ' + (q > c.q ? 'plus ' : 'less ') + Math.abs(q - c.q) + ' moved since)'),
              stake: T.id,
            })
          );
      });
      Object.assign(T, { status: 'done', appliedBy: USER, appliedAt: now, result: tot });
      audit(
        'Stock take applied',
        T.name,
        tot.counted + ' counted, ' + change + ' changed, difference ' + money(tot.diffValue)
      );
      store();
      render();
      toast(T.name + ' applied');
    }
  );
}

/* ---------------- import ---------------- */
let pending = null;
export function takeImport() {
  /* (v19.18.26, the owner's question) what to do, step by step: the office's own Excel file is read as it is */
  const st = (n, t, d) => `<li class="imp-s"><span class="tk-n">${n}</span><div><b>${t}</b><p>${d}</p></div></li>`;
  openModal(
    `<h2>Import Your Stock Sheet</h2><p class="muted">Bring your own Excel stock sheet into Inventory. Nothing is changed until you check it and press Import.</p>
    <ol class="imp-steps">${st(1, 'Choose your Excel file', 'Use the stock sheet you already have: one sheet (tab) per area, such as Warehouse or Van Stock. A CSV works too, with an Area column.')}${st(2, 'Check what was found', 'You will see how many lines are new products and how many update ones already here, before anything is saved.')}${st(3, 'Press Import', 'New products are added with a Stock ID each; existing ones get their location, notes and quantities updated.')}</ol>
    <details class="imp-cols"><summary>Which columns are read?</summary><p class="muted">Stock Code, Description, Quantity In Stock, Location and Notes, plus Colour Outside (A), Colour Inside (B), Supplier, Cost and Unit when they are there. Headings can be in any order.</p></details>
    <div class="ff"><label class="btn">${svg(UPLOAD)}Choose Excel File<input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden ${onEvent('onchange', 'takeFile', 'this')}></label></div><p class="muted" id="tkMsg"></p>
    <p class="muted imp-next">After importing: <b>Count Sheets</b> prints a sheet per area with the Stock ID, code, description, colours, unit and location for the team to fill in.</p><div class="mact"><button class="btn ghost" data-act="closeModal">Cancel</button></div>`,
    'md'
  );
}
/* CSV: quoted fields, commas or tabs */
function parseCsv(text) {
  const rows = [];
  let row = [],
    cell = '',
    q = false;
  const sep =
    (text.split('\n')[0].match(/\t/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? '\t' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch == '"' && text[i + 1] == '"') {
        cell += '"';
        i++;
      } else if (ch == '"') q = false;
      else cell += ch;
    } else if (ch == '"') q = true;
    else if (ch == sep) {
      row.push(cell);
      cell = '';
    } else if (ch == '\n' || ch == '\r') {
      if (ch == '\r' && text[i + 1] == '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
export async function takeFile(inp) {
  const f = inp.files && inp.files[0],
    msg = $('#tkMsg');
  if (!f) return;
  if (f.size > 15e6) return toast('That file is too big (15 MB at most)');
  if (msg) msg.textContent = 'Reading ' + f.name + '…';
  try {
    const sheets = /\.csv$/i.test(f.name)
      ? [{ name: f.name.replace(/\.[^.]+$/, ''), rows: parseCsv((await f.text()).replace(/^\uFEFF/, '')) }]
      : await readXlsx(f);
    /* a sheet we exported is named after its area, cut to Excel's sheet-name rules: read it as that area again */
    const known = [...new Set([...(state.stockAreas || []), ...products().map(areaOf)])];
    sheets.forEach((s) => (s.name = sheetArea(s.name, known)));
    const { lines, dups } = sheetLines(sheets);
    /* cleaned before matching, the same way as when they are stored, so importing the file again finds the same
       products instead of adding them twice */
    lines.forEach((l) => {
      const code = SAFE.code(l.code);
      Object.assign(l, {
        code,
        desc: SAFE.text(l.desc, 160) || (l.code && !code ? SAFE.text(l.code, 160) : ''),
        area: SAFE.text(l.area, 40),
        cOut: SAFE.text(l.cOut, 30),
        cIn: SAFE.text(l.cIn, 30),
      });
    });
    if (!lines.length) {
      if (msg) msg.textContent = 'No stock lines found. Check the sheets have a Stock Code or Description heading.';
      return;
    }
    if (lines.length > 20000) return toast('That is more than 20,000 lines: split the file');
    const plan = planImport(lines, products()),
      T = openTake(),
      areas = [...new Set(lines.map((l) => l.area))];
    pending = { lines, plan, areas, file: f.name };
    const qtyOpt = plan.withQty
      ? T
        ? `<label class="cbl"><input type="checkbox" id="tkQ" checked> Record the ${plan.withQty} quantities as counts in <b>${esc(T.name)}</b></label>`
        : can('manage')
          ? `<label class="cbl"><input type="checkbox" id="tkQ"> Set stock levels to the ${plan.withQty} quantities in the file now</label>`
          : `<p class="muted">${plan.withQty} quantities in the file are ignored: start a stock take to record them as counts.</p>`
      : '';
    openModal(
      `<h2>Import ${esc(f.name)}</h2><div class="kpis"><div class="kpi"><small>Lines</small><b>${lines.length}</b></div><div class="kpi"><small>New Products</small><b>${plan.create.length}</b></div><div class="kpi"><small>Updated</small><b>${plan.update.length}</b></div><div class="kpi"><small>Locations</small><b>${areas.length}</b></div></div>${
        plan.unsure.length
          ? `<div class="warn tk-uns"><b>${plan.unsure.length} line${plan.unsure.length == 1 ? '' : 's'} could be more than one product</b> (same code, different length or colours, and the file has no colours): ${plan.unsure
              .slice(0, 6)
              .map((u) => esc(u.line.code) + ' (' + u.n + ' products)')
              .join(
                ', '
              )}${plan.unsure.length > 6 ? '...' : ''}. They are left out so nothing is doubled up. Add colour columns to the file, or count them on screen.<label class="cbl"><input type="checkbox" id="tkN"> Add them as new products anyway</label></div>`
          : ''
      }<p class="muted">Locations: ${areas.map(esc).join(', ')}.${dups ? ' ' + dups + ' repeated lines in the same location were merged.' : ''}</p><div class="ff"><label class="cbl"><input type="checkbox" id="tkU" checked> Update descriptions and locations of existing products from the file</label>${qtyOpt}</div><div class="mact"><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn" data-act="takeImportRun">Import ${lines.length} Lines</button></div>`,
      'md'
    );
  } catch (e) {
    if (msg) msg.textContent = 'Could not read that file: ' + e.message;
    else toast('Could not read that file: ' + e.message);
  }
}
export function takeImportRun() {
  if (!pending) return;
  const { plan, areas, file } = pending,
    upd = $('#tkU') && $('#tkU').checked,
    addUnsure = $('#tkN') && $('#tkN').checked,
    useQty = $('#tkQ') && $('#tkQ').checked,
    T = openTake(),
    setNow = useQty && !T && can('manage');
  pending = null;
  const order = (state.stockAreas = Array.isArray(state.stockAreas) ? state.stockAreas : []);
  areas.forEach((a) => !order.includes(a) && order.push(a));
  const t = nowT(),
    now = Date.now();
  let counts = 0,
    changed = 0;
  const count = (r, q) => {
    if (q == null) return;
    if (T && useQty) {
      T.counts[r.pid] = { q, by: USER, at: now, from: file, sys: +r.stock || 0 };
      if (!T.snap[r.pid]) T.snap[r.pid] = { q: +r.stock || 0, c: +r.cost || 0 };
      counts++;
    } else if (setNow && q != r.stock) {
      repos.stockRows.first(
        moveRow(r, q > r.stock ? 'add' : 'remove', Math.abs(q - r.stock), q, { note: 'Set from ' + file })
      );
      changed++;
    }
  };
  plan.update.forEach(({ line: l, r }) => {
    const patch = { area: l.area, seq: l.seq };
    if (upd) {
      if (l.desc) patch.desc = SAFE.text(l.desc, 160);
      if (l.loc) patch.location = SAFE.text(l.loc, 60);
      if (l.supplier) patch.supplier = SAFE.text(l.supplier, 80);
      if (l.unit) patch.unit = SAFE.text(l.unit, 20);
      if (l.notes && !r.notes) patch.notes = SAFE.text(l.notes, 500);
      if (l.cost != null && can('money')) patch.cost = SAFE.num(l.cost, { max: 1e6 }) || 0;
    }
    prodRows(r.pid).forEach((x) => Object.assign(x, patch));
    count(prodRows(r.pid)[0], l.qty);
  });
  const fresh = [],
    toMake = addUnsure ? [...plan.create, ...plan.unsure] : plan.create;
  toMake.forEach(({ line: l }) => {
    const code = SAFE.code(l.code),
      row = {
        at: now,
        time: t,
        type: 'import',
        flag: false,
        uid: uuid(),
        pid: stkId(),
        user: USER,
        qty: 0,
        unit: SAFE.text(l.unit, 20) || 'Each',
        item: code || SAFE.text(l.desc, 64),
        nocode: !code || undefined,
        desc: SAFE.text(l.desc, 160),
        area: SAFE.text(l.area, 40),
        seq: l.seq,
        length: '-',
        cInName: SAFE.text(l.cIn, 30) || '-',
        cIn: l.cIn ? hex(l.cIn) : '',
        cOutName: SAFE.text(l.cOut, 30) || '-',
        cOut: l.cOut ? hex(l.cOut) : '',
        stock: 0,
        cost: can('money') && l.cost != null ? SAFE.num(l.cost, { max: 1e6 }) || 0 : 0,
        location: SAFE.text(l.loc, 60) || '-',
        barcode: code,
        supplier: SAFE.text(l.supplier, 80),
        reorder: 0,
        notes: SAFE.text(l.notes, 500),
      };
    repos.stockRows.first(row);
    fresh.push([row, l.qty]);
  });
  fresh.forEach(([r, q]) => count(r, q));
  audit(
    'Stock sheet imported',
    file,
    `${toMake.length} new, ${plan.update.length} updated${counts ? ', ' + counts + ' counts' : ''}${changed ? ', ' + changed + ' stock levels set' : ''}${plan.unsure.length && !addUnsure ? ', ' + plan.unsure.length + ' unclear lines left out' : ''}`
  );
  store();
  closeModal();
  render();
  toast(
    `Imported: ${toMake.length} new and ${plan.update.length} updated${counts ? ', ' + counts + ' counts recorded' : ''}${plan.unsure.length && !addUnsure ? '. ' + plan.unsure.length + ' unclear line' + (plan.unsure.length == 1 ? ' was' : 's were') + ' left out' : ''}`
  );
}

/* ---------------- count sheets: print ---------------- */
export function takePrint() {
  const A = areasNow(),
    T = openTake();
  if (!products().length) return toast('No products to print yet');
  const opt = (id, t, sub, on = true, tick = false) =>
    html`<label class="chc"><input type="checkbox" id="${id}"${raw((on ? '' : ' disabled') + (tick ? ' checked' : ''))}><span><b>${t}</b><small>${sub}</small></span></label>`;
  openModal(
    String(html`<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><h2>Print Count Sheets</h2>
    <p class="muted">One sheet per area in the stock-take layout, ready for the team to fill in.</p>
    <div class="grid">
      <div class="ff full"><label for="tkA">Location</label><select id="tkA"><option value="">All locations (${A.length})</option>${A.map((a) => html`<option value="${a}"${raw(uiState.take.area == a ? ' selected' : '')}>${a}</option>`)}</select></div>
      <div class="ff"><label for="tkB">Blank lines after each area</label><input id="tkB" type="number" min="0" max="40" value="0"></div>
      <div class="ff"><label for="tkN">Extra blank sheets</label><input id="tkN" type="number" min="0" max="10" value="1"></div>
      <fieldset class="ff full paidq"><legend>On The Sheet</legend><div class="chq">${opt('tkS', 'In Stock Now', 'What the system has, to compare the count with. Untick for a blind count', true, true)}${opt('tkC', 'Counts already typed', T ? 'From ' + T.name : 'No stock take running', !!T)}</div></fieldset>
    </div>
    <div class="mact"><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn" data-act="takePrintRun">Print</button></div>`),
    'md'
  );
}
/* the count sheet, in the company style but kept plain: a slim navy band with the logo, the area as the title,
   boxes for who counted and checked, then the lines with a highlighted box to write the count in */
const SHEET_CSS = `@page{size:A4 portrait;margin:9mm 9mm 12mm}*{box-sizing:border-box}
body{margin:0;font:9.5pt/1.35 "Segoe UI",Inter,Arial,sans-serif;color:#13233a;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-variant-numeric:tabular-nums}
section{break-after:page;padding:6mm 0}section:last-child{break-after:auto}
/* (v19.18.99, the owner's choice B; v19.18.100 laid out like the stock reports) the logo top left, the label top
   right, then the area as the title with the boxes for who counted beside it */
.r1{display:flex;justify-content:space-between;align-items:center;margin:0 0 6mm}.r1 img{height:9mm;display:block}
.tg{font-size:7pt;font-weight:700;letter-spacing:.18em;text-transform:uppercase;color:#5a6a82;border-left:.6mm solid #012b59;padding-left:2mm}
.sh{display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;margin:0 0 4mm}
/* on screen each sheet sits on its own A4 page, like the other reports, so it never stretches across a wide window */
@media screen{body{background:#dde4ee}section{width:210mm;margin:6mm auto;padding:9mm 9mm 10mm;background:#fff;box-shadow:0 2mm 8mm rgba(1,30,70,.14)}}
.sh .key{font-weight:600;color:#012b59}.sh h1{margin:0;font:600 18pt/1.1 "Segoe UI",Inter,Arial,sans-serif;color:#012b59;letter-spacing:-.01em}.sh .sub{margin-top:1mm;font-size:9pt;color:#5a6a82}
.who{display:grid;grid-template-columns:repeat(3,34mm);gap:3mm}.who div{border:.3mm solid #c9d3e0;border-radius:1.5mm;padding:1.2mm 2mm 5.5mm}.who span{font-size:6.8pt;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#6b7a90}
table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}tr{break-inside:avoid}
th{background:#012b59;color:#fff;font-size:8pt;font-weight:600;text-align:left;padding:2mm 2mm;letter-spacing:.02em}
th:first-child{border-radius:1.5mm 0 0 0}th:last-child{border-radius:0 1.5mm 0 0}
td{border-bottom:.25mm solid #d5dde8;padding:1.4mm 2mm;height:8mm;vertical-align:middle;overflow:hidden}
tbody tr:nth-child(even) td{background:#f5f8fc}
td.c{font-family:Consolas,"Courier New",monospace;font-size:8.8pt;font-weight:600;color:#012b59}td.c.id{font-size:8pt;color:#5a6a82}td.u{font-size:8.4pt;color:#5a6a82}td.n{text-align:right;color:#5a6a82}
td.q{text-align:center;font-weight:700;font-size:11pt;background:#fffbe6!important;border-left:.4mm solid #ffd002;border-right:.4mm solid #ffd002}
td small{display:block;color:#6b7a90;font-size:7.6pt}
.ft{display:flex;justify-content:space-between;margin:2.5mm 0 0;font-size:7.6pt;color:#6b7a90}
@media print{.tb{display:none}section{padding:0}}`;
export function takePrintRun() {
  const area = $('#tkA').value,
    blanks = Math.min(40, Math.max(0, +$('#tkB').value || 0)),
    extra = Math.min(10, Math.max(0, +$('#tkN').value || 0)),
    /* (v19.18.98, the owner's request) the stock now is on the sheet for everyone, ticked to start with */
    sys = !!($('#tkS') && $('#tkS').checked),
    withCounts = !!($('#tkC') && $('#tkC').checked),
    T = openTake(),
    title = T ? T.name : 'Stock Take ' + new Date().getFullYear(),
    P = products(),
    A = area ? [area] : areaList(P, state.stockAreas),
    printed = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  closeModal();
  const w = window.open('', '_blank');
  if (!w) return toast('Allow pop-ups to print count sheets');
  /* (v19.18.26, the owner's choice) more on each line: the Stock ID and the unit it is counted in */
  const head = `<tr><th>Stock ID</th><th>Stock Code</th><th>Description</th><th>Unit</th>${sys ? '<th>In Stock</th>' : ''}<th>Counted</th><th>Sub Area</th><th>Notes</th></tr>`,
    blankRow = `<tr class="b"><td></td><td></td><td></td><td></td>${sys ? '<td></td>' : ''}<td class="q"></td><td></td><td></td></tr>`;
  const sheet = (a, L) =>
    `<section><div class="r1"><img src="${LOGO_SRC.blue}" alt="Broadland"><span class="tg">Stock Take · Count Sheet</span></div>
    <div class="sh"><div><h1>${esc(a)}</h1><div class="sub">${esc(title)} · printed ${esc(printed)}</div><div class="sub key">${esc(COL_KEY)}</div></div><div class="who"><div><span>Counted By</span></div><div><span>Checked By</span></div><div><span>Date</span></div></div></div>
    <table><colgroup><col style="width:9%"><col style="width:13%"><col><col style="width:8%">${sys ? '<col style="width:9%">' : ''}<col style="width:12%"><col style="width:13%"><col style="width:12%"></colgroup><thead>${head}</thead><tbody>${L.map(
      (r) =>
        `<tr><td class="c id">${esc(r.pid)}</td><td class="c">${esc(r.nocode ? '' : r.item)}</td><td>${esc(r.desc || r.item)}${sizeNote(r) || colTxt(r) != '-' ? `<small>${esc([sizeNote(r), colTxt(r)].filter((x) => x && x != '-').join(' · '))}</small>` : ''}</td><td class="u">${esc(unitLabel(r))}</td>${sys ? `<td class="n">${r.stock}</td>` : ''}<td class="q">${withCounts && T && T.counts[r.pid] ? T.counts[r.pid].q : ''}</td><td>${esc(r.location && r.location != '-' ? r.location : '')}</td><td>${esc(r.notes && r.notes.length < 40 ? r.notes : '')}</td></tr>`
    ).join(
      ''
    )}${L.length ? blankRow.repeat(blanks) : ''}</tbody></table><p class="ft"><span>${L.length ? L.length + (L.length == 1 ? ' line' : ' lines') : 'Write in anything not on the area sheets'}</span><span>Broadland Windows · ${esc(company.tel)}</span></p></section>`;
  const body =
    A.map((a) => sheet(a, areaLines(P, a))).join('') +
    Array.from({ length: extra }, () =>
      sheet('Blank Sheet', []).replace('<tbody>', '<tbody>' + blankRow.repeat(BLANK_ROWS))
    ).join('');
  w.document.write(
    `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} Count Sheets</title><style>${SHEET_CSS}
${PRINT_BAR_CSS}</style></head><body>${printBar('Count Sheets')}${body}</body></html>`
  );
  w.document.close();
  fitPage(w);
}
/** the lines on a blank sheet: as many as fill one A4 page (measured: the band, title and heading take 50mm of the
    276mm, each line 8mm) */
const BLANK_ROWS = 27;

/* ---------------- Excel export ---------------- */
export function takeExport() {
  const T = openTake(),
    Ad = can('money');
  openModal(
    `<h2>Export To Excel</h2><p class="muted">One sheet per area, in the stock-take layout.</p><div class="rl"><button class="rb" ${onClick('takeExportRun', 'blank')}><b>Blank Count Sheets</b><span>Ready to print or send out</span></button>${T ? `<button class="rb" ${onClick('takeExportRun', 'counts', T.id)}><b>With Counts So Far</b><span>${esc(T.name)}</span></button>` : ''}<button class="rb" ${onClick('takeExportRun', 'stock')}><b>Current Stock Levels</b><span>Quantity column filled from the system</span></button>${Ad ? `<button class="rb" ${onClick('takeExportRun', 'value')}><b>Stock Valuation</b><span>Value = cost × quantity on every line, a total per area and a Company Value sheet</span></button>` : ''}</div><div class="mact"><button class="btn ghost" data-act="closeModal">Close</button></div>`,
    'md'
  );
}
export function takeExportRun(kind, id) {
  const P = products(),
    T = id ? takes().find((t) => t.id == id) : openTake(),
    val = kind == 'value' && can('money'),
    A = areaList(P, state.stockAreas),
    used = new Set();
  const qty = (r) =>
    kind == 'counts'
      ? T && T.counts[r.pid]
        ? T.counts[r.pid].q
        : null
      : kind == 'stock' || val
        ? +r.stock || 0
        : null;
  const code = (r) => (r.nocode ? '' : r.item),
    loc = (r) => (r.location && r.location != '-' ? r.location : '');
  const sheets = A.map((a) => {
    const name = sheetName(a, used),
      L = areaLines(P, a),
      desc = (r) => sheetDesc(r);
    if (!val)
      return {
        name,
        title: a + ' · ' + (T ? T.name : 'Stock Take'),
        header: true,
        widths: SHEET_WIDTHS,
        rows: [SHEET_COLS, ...L.map((r) => [code(r), desc(r), ...sheetColours(r), qty(r), loc(r), r.notes || ''])],
      };
    /* the office valuation layout: Value = Cost x Quantity on every line, sheet total in I1 */
    const total = Math.round(sum(L, (r) => (+r.stock || 0) * (+r.cost || 0)) * 100) / 100;
    return {
      name,
      title: a + ' · Stock Valuation',
      header: true,
      widths: [17, 50, 17, 12, 12, 10, 22, 12, 14],
      rows: [
        [...VALUE_COLS, { f: 'SUM(E:E)', v: total }],
        ...L.map((r, i) => {
          const n = i + 2,
            q = +r.stock || 0,
            c = +r.cost || 0;
          return [
            code(r),
            desc(r),
            q,
            loc(r),
            { f: `F${n}*C${n}`, v: Math.round(q * c * 100) / 100 },
            c,
            r.supplier || '',
          ];
        }),
      ],
      total,
    };
  });
  if (val) {
    const ref = (s) => `'${s.name.replace(/'/g, "''")}'!I1`,
      grand = Math.round(sum(sheets, (s) => s.total) * 100) / 100;
    sheets.push({
      name: sheetName('Company Value', used),
      header: true,
      widths: [26, 16],
      rows: [
        ['Location', 'Value'],
        ...sheets.map((s) => [s.name, { f: ref(s), v: s.total }]),
        ['Total Value', { f: `SUM(B2:B${sheets.length + 1})`, v: grand }],
      ],
    });
  }
  if (kind == 'blank')
    sheets.push({
      name: sheetName('Blanks', used),
      header: true,
      widths: SHEET_WIDTHS,
      rows: [SHEET_COLS, ...Array.from({ length: 40 }, () => [])],
    });
  const name =
    (T && kind == 'counts'
      ? T.name
      : kind == 'value'
        ? 'Stock Valuation'
        : kind == 'stock'
          ? 'Stock Levels'
          : 'Stock Take Sheets') +
    ' ' +
    today();
  download(name.replace(/[^\w -]+/g, '') + '.xlsx', xlsxBlob(sheets));
  closeModal();
  audit('Stock sheets exported', name, sheets.length + ' sheets');
  toast('Exported ' + sheets.length + ' sheets');
}
const VALUE_COLS = [
  'Stock Code',
  'Description',
  'Quantity In Stock',
  'Location',
  'Value',
  'Cost',
  'Supplier',
  'Total Value',
];

/* ---------------- difference report ---------------- */
export function takeReport(id) {
  const T = takes().find((t) => t.id == id);
  if (!T) return;
  /* while the count is running the system figures stay hidden from standard users (blind count) */
  if (T.status == 'open' && !need('manage', 'A difference report during the count')) return;
  const Ad = can('money'),
    P = products(),
    V = variance(T, P).filter((v) => T.status == 'open' || v.counted != null || T.snap[v.r.pid]),
    tot = T.status == 'done' && T.result ? T.result : varianceTotals(V),
    A = areaList(P, state.stockAreas);
  const hd = [
      'Stock ID',
      'Code',
      'Description',
      'Sub Area',
      'System',
      'Counted',
      'Diff',
      ...(Ad ? ['Cost', 'Value'] : []),
    ],
    row = (v) => [
      v.r.pid,
      v.r.nocode ? '' : v.r.item,
      v.r.desc || v.r.item,
      v.r.location && v.r.location != '-' ? v.r.location : '',
      v.sys,
      v.counted ?? '-',
      v.diff == null ? '-' : (v.diff > 0 ? '+' : '') + v.diff,
      ...(Ad ? [money(v.cost), v.diff == null ? '-' : money(v.value)] : []),
    ];
  const tables = A.map((a) => {
    const L = V.filter((v) => areaOf(v.r) == a && v.diff),
      left = V.filter((v) => areaOf(v.r) == a && v.counted == null).length;
    return L.length || left
      ? {
          t: `${a}: ${L.length} difference${L.length == 1 ? '' : 's'}${left ? ', ' + left + ' not counted' : ''}${Ad ? ', ' + money(sum(L, (v) => v.value)) : ''}`,
          h: hd,
          r: L.map(row),
        }
      : null;
  }).filter(Boolean);
  const notCounted = V.filter((v) => v.counted == null);
  if (notCounted.length && T.status == 'open')
    tables.push({
      t: 'Not Counted Yet (' + notCounted.length + ')',
      h: ['Stock ID', 'Code', 'Description', 'Location', 'Sub Area'],
      r: notCounted
        .slice(0, 400)
        .map((v) => [v.r.pid, v.r.nocode ? '' : v.r.item, v.r.desc || v.r.item, areaOf(v.r), v.r.location || '']),
    });
  printDoc(
    T.name + ': Differences',
    (T.status == 'done' ? 'Applied' : 'In progress') + ' · counted ' + fd(T.date),
    [],
    [],
    {
      kind: 'Stock Take',
      ref: T.id,
      sign: true,
      kpis: [
        ['Lines', tot.lines],
        ['Counted', tot.counted],
        ['Over', tot.over],
        ['Under', tot.under],
        ...(Ad
          ? [
              ['Difference', money(tot.diffValue)],
              ['Counted Value', money(tot.countValue)],
            ]
          : []),
      ],
      tables: tables.length
        ? tables
        : [{ t: 'No Differences', h: ['Result'], r: [['Every counted line matches the system.']] }],
    }
  );
}

/** (v19.18.25) a count box takes numbers only: anything else typed or pasted is dropped */
export function takeNum(el) {
  const v = String(el.value || '');
  if (/[^\d.]/.test(v)) el.value = v.replace(/[^\d.]/g, '');
}
/** the up and down buttons beside a count: one more or one less (never below 0), saved straight away */
export function takeStep(pid, d) {
  const T = openTake();
  if (!T) return;
  const was = T.counts[pid] ? +T.counts[pid].q || 0 : 0;
  takeSet(pid, String(Math.max(0, +(was + d).toFixed(3))));
  const box = $$('#main input.cnt').find((i) => i.dataset.pid == pid);
  if (box) box.focus({ preventScroll: true });
}
