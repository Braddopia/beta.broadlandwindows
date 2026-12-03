/* features/bars/bars: Cutting Optimiser. Lengths of profile cut from full bars: for each profile, the bar
   length and the cuts (room or position, frame reference, length, how many, end angles). The plan
   (domain/barcut.js) shows every bar with its cuts drawn as they come off the saw, the offcut and the
   waste, updating as you type. It prints as a saw cutting list on the company's A4 report, can be kept
   on the contract, and lists can be saved and opened again. Profiles can come from Inventory once they
   are marked in their Inventory window (Cutting: "Cut from full bars?"). */
import { plugInCombo } from '../../ui/components/pickers.js';
import { onClick, onEvent } from '../../core/actions.js';
import { fd, today } from '../../core/dates.js';
import { $ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { SAFE } from '../../data/sanitize.js';
import { state } from '../../data/state.js';
import { DEFAULT_KERF, MIN_OFFCUT, barLenOf, groupBars, offcutsOf, optimiseBars } from '../../domain/barcut.js';
import { jobTitle } from '../../domain/job-title.js';
import { canSee } from '../../domain/permissions.js';
import { ikey, moveRow, prod, products, stkId, stockText } from '../../domain/stock.js';
import { SIDE } from '../../config/colours.js';
import { printDoc } from '../../print/print.js';
import { askIn, closeModal, openModal } from '../../ui/modal.js';
import { form } from '../../ui/forms/form.js';
import { fieldControl } from '../../ui/forms/fields.js';
import { render } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';

const cut0 = (label = '', len = 1000, qty = 1) => ({ label, ref: '', len, qty, aL: 45, aR: 45 });
const prof0 = () => ({ code: '', desc: '', cIn: '', cOut: '', bar: 6500, cuts: [cut0('', 1000, 1)] });
/* a 10mm saw blade, 50mm end trim off each end of a bar; offcuts of at least `keep` mm (1 m or more) go back in stock */
const BLANK = () => ({
  name: '',
  jobNo: '',
  jobName: '',
  kerf: DEFAULT_KERF,
  trim: 50,
  keep: MIN_OFFCUT,
  /* (v19.18.38, the owner's choice) printing takes the full bars out of stock and puts the offcuts back, unless unticked */
  take: true,
  profiles: [prof0()],
});
/* an end angle as typed: 90 is a square cut; anything from 15 to 90 degrees */
const ang = (v) => {
  const n = Math.round((+v || 90) * 10) / 10;
  return n >= 15 && n <= 90 ? n : 90;
};

/** the cutting list being worked on (kept with the rest of the data) */
export function barData() {
  if (!state.bars || !Array.isArray(state.bars.profiles))
    state.bars = { ...BLANK(), jobs: (state.bars && state.bars.jobs) || [] };
  state.bars.jobs = state.bars.jobs || [];
  /* one bar colour (v19.3 for a day) became colour inside / outside: "White / Anthracite" splits in two */
  [state.bars, ...state.bars.jobs].forEach((L) =>
    (L.profiles || []).forEach((p) => {
      if (p.colour != null && p.cIn == null) {
        const [a, b] = String(p.colour).split(' / ');
        p.cIn = a || '';
        p.cOut = b == null ? a || '' : b;
      }
      delete p.colour;
    })
  );
  /* offcuts under 1 m are never kept */
  if (!(state.bars.keep >= MIN_OFFCUT)) state.bars.keep = MIN_OFFCUT;
  /* lists started when the usual saw blade was 4mm: it is 10mm */
  if (!state.bars.kerfV2) {
    if (state.bars.kerf == 4) state.bars.kerf = DEFAULT_KERF;
    state.bars.kerfV2 = 1;
  }
  /* lists started before the 50mm end trim became the usual one */
  if (!state.bars.trimV2) {
    if (state.bars.trim == 10) state.bars.trim = 50;
    state.bars.trimV2 = 1;
  }
  return state.bars;
}
/* whole millimetres, or to the half millimetre when a length has one (965.5) */
const mm = (x) => (Math.round((+x || 0) * 10) / 10).toLocaleString('en-GB');
const pct = (x) => (Math.round(x * 1000) / 10).toFixed(1) + '%';
const HUES = [212, 172, 262, 38, 328, 192, 148, 14, 234, 52];
const hue = (s) => HUES[[...String(s || '-')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % HUES.length];

/* ---- profiles marked in Inventory (the product window, Cutting): Stock ID -> bar length ---- */
const linked = () => (state.cutProf && typeof state.cutProf == 'object' ? state.cutProf : (state.cutProf = {}));
/** the inventory products marked as profiles, with their bar length */
export const barProducts = () =>
  products()
    .filter((r) => linked()[r.pid])
    .map((r) => ({ r, bar: +linked()[r.pid].bar || barLenOf(r.length) || 6500 }));
const findProd = (code) => {
  const c = String(code || '')
    .trim()
    .toUpperCase();
  /* offcuts put back in stock share the code: the full bar is the longest one */
  return c
    ? barProducts()
        .filter((x) => String(x.r.item).toUpperCase() == c)
        .sort((a, b) => b.bar - a.bar)[0] || null
    : null;
};

/** one bar drawn as it comes off the saw: each cut a shape with its end angles, labels above, the offcut at the end.
    print = true draws it light for paper */
export function barSvg(b, bar, trim, print) {
  const W = print ? 640 : 1000,
    s = W / bar,
    H = 30,
    y = 22,
    out = [];
  let x = trim * s;
  const kerfPx = (b.kerf || 0) * s;
  b.cuts.forEach((c, i) => {
    if (i) x += kerfPx;
    const w = c.len * s,
      slant = (a) => (a >= 89.5 ? 0 : Math.min(H * 0.9, w / 3, (H * 0.55) / Math.tan((a * Math.PI) / 180))),
      dl = slant(c.aL),
      dr = slant(c.aR),
      h = hue(c.label);
    out.push(
      html`<g class="bcut"><polygon points="${x},${y} ${x + w},${y} ${x + w - dr},${y + H} ${x + dl},${y + H}" style="fill:hsl(${h} ${print ? '70% 92%' : '65% 55%'});stroke:hsl(${h} ${print ? '40% 35%' : '85% 80%'})"/>${
        w > 34
          ? html`<text class="bl" x="${x + w / 2}" y="${y - 6}">${c.label ? c.label.toUpperCase().slice(0, Math.floor(w / 7)) : ''}</text><text class="bn${w < 80 ? ' sm' : ''}" x="${x + w / 2}" y="${y + H / 2 + 1}">${mm(c.len)}${c.ref ? ` (${c.ref})` : ''}</text>`
          : ''
      }${w > 50 ? html`<text class="ba" x="${x + 4}" y="${y + H + 12}">${c.aL}°</text><text class="ba e" x="${x + w - 4}" y="${y + H + 12}">${c.aR}°</text>` : ''}<title>${c.label || 'Cut'}${c.ref ? ' (' + c.ref + ')' : ''}: ${mm(c.len)}mm, ${c.aL}° / ${c.aR}°</title></g>`
    );
    x += w;
  });
  const offX = x + (b.cuts.length ? kerfPx : 0);
  return html`<svg class="bar-s ${print ? 'pr' : ''}" viewBox="-2 0 ${W + 70} ${y + H + 18}" role="img" aria-label="Bar with ${b.cuts.length} cuts, ${mm(b.off)}mm left">
    <rect class="bb" x="0" y="${y}" width="${W}" height="${H}" rx="${print ? 0 : 3}"/>
    ${out}
    ${b.off > 0 ? html`<rect class="bo" x="${offX}" y="${y}" width="${Math.max(0, W - offX - trim * s)}" height="${H}"/>` : ''}
    <text class="bw" x="${W + 8}" y="${y + H / 2 + 1}">${mm(b.off)}</text>
  </svg>`;
}

/* ---- the page ---- */
const cutRow = (pi, c, ci) =>
  html`<div class="bar-r"><span class="cut-dot" style="--h:${hue(c.label)}"></span>
    <label class="bar-f bar-room"><span>Room / Position</span><input id="bar_c_${pi}_${ci}_label" maxlength="40" value="${c.label}" autocomplete="off"></label>
    <label class="bar-f bar-ref"><span>Ref</span><input id="bar_c_${pi}_${ci}_ref" maxlength="12" value="${c.ref}" autocomplete="off"></label>
    <label class="bar-f bar-n"><span>Length <i class="nocap">(mm)</i></span><input id="bar_c_${pi}_${ci}_len" type="number" min="0" max="20000" step="0.5" inputmode="decimal" value="${c.len}"></label>
    <label class="bar-f bar-q"><span>How Many</span><input id="bar_c_${pi}_${ci}_qty" type="number" min="0" max="1000" step="1" inputmode="numeric" value="${c.qty}"></label>
    <label class="bar-f bar-a"><span>Left End °</span><input id="bar_c_${pi}_${ci}_aL" type="number" min="15" max="90" step="0.5" inputmode="decimal" list="barAngles" value="${c.aL}"></label>
    <label class="bar-f bar-a"><span>Right End °</span><input id="bar_c_${pi}_${ci}_aR" type="number" min="15" max="90" step="0.5" inputmode="decimal" list="barAngles" value="${c.aR}"></label>
    <button class="cut-x" aria-label="Remove cut ${ci + 1}" title="Remove" ${raw(onClick('barCutDel', pi, ci))}>&times;</button></div>`;

/** the plan for one profile: totals line, then each bar (bars cut the same way are counted together) */
export function barPlan(D, p, pi) {
  const R = optimiseBars({ bar: p.bar, kerf: D.kerf, trim: D.trim, cuts: p.cuts }),
    S = R.stats,
    G = groupBars(R.bars.map((b) => ({ ...b, kerf: D.kerf })));
  const lp = findProd(p.code);
  return String(html`<div class="bar-sum"><b>${S.bars} bar${S.bars == 1 ? '' : 's'}</b><span>Wastage, including what is left of each bar: ${mm(S.waste)}mm = ${pct(S.wastePct)}</span>${
    lp ? html`<span class="${lp.r.stock < S.bars ? 'bad' : 'ok'}">${stockText(lp.r)} in stock</span>` : ''
  }</div>
    ${R.unplaced.length ? html`<div class="note bad"><b>${R.unplaced.length} cut${R.unplaced.length == 1 ? '' : 's'} longer than the bar:</b> ${[...new Set(R.unplaced.map((u) => mm(u.len) + 'mm'))].join(', ')}.</div>` : ''}
    ${G.map((g, i) => html`<div class="bar-row"><span class="bar-no">${i + 1})</span><span class="bar-x">${g.n}×</span><div class="bar-svg">${barSvg(g.bar, p.bar, D.trim)}</div></div>`)}
    ${R.bars.length ? '' : html`<p class="muted bar-none">Add a cut to see the bars.</p>`}`);
}
const kpis = (D) => {
  const A = D.profiles.map((p) => optimiseBars({ bar: p.bar, kerf: D.kerf, trim: D.trim, cuts: p.cuts }).stats),
    bars = A.reduce((s, x) => s + x.bars, 0),
    cuts = A.reduce((s, x) => s + x.cuts, 0),
    total = A.reduce((s, x) => s + x.total, 0),
    waste = A.reduce((s, x) => s + x.waste, 0);
  return String(
    html`<div class="kpi"><small>Bars Needed</small><b>${bars}</b><span class="ksub">${D.profiles.length} profile${D.profiles.length == 1 ? '' : 's'}</span></div><div class="kpi"><small>Cuts</small><b>${cuts}</b></div><div class="kpi ${total && waste / total > 0.2 ? 'warn' : ''}"><small>Wastage</small><b>${total ? pct(waste / total) : '0%'}</b></div><div class="kpi"><small>Wastage Length</small><b>${mm(waste)}mm</b></div>`
  );
};
export const barContract = (D = barData()) => {
  const k = String(D.jobNo || '').trim();
  return k ? state.contracts.find((c) => String(c.id) == k) || null : null;
};
const barTitle = (D) => jobTitle(D.jobNo, D.jobName) || 'Cutting Optimiser';

export function vBars() {
  const D = barData(),
    k = barContract(D),
    L = barProducts();
  return String(html`<div class="head"><div><h1 id="barTitle">${barTitle(D)}</h1><span class="muted">Cut lengths of profile from full bars with the least waste</span></div>
    <div class="tools"><button class="mini" ${raw(onClick('barNew'))}>Start Again</button><button class="btn" id="barGo" ${raw(onClick('barPrint'))}>Print Cutting List</button></div></div>
  <div class="cut-in bar-in" ${raw(onEvent('oninput', 'barEdit', 'event'))} ${raw(onEvent('onchange', 'barEdit', 'event'))}>
    <div class="panel cut-job"><h2><span>Job</span><small class="muted nocap" id="barJobHint">${k ? 'Contract ' + k.id + ' found' : 'Type the contract number to link the list to it'}</small></h2><div class="cut-og cut-eq">
      <div class="ff"><label for="bar_job_no">Job Number</label><input id="bar_job_no" maxlength="30" data-combo="jobs" value="${D.jobNo || ''}" autocomplete="off"></div>
      <div class="ff"><label for="bar_job_name">Job Name</label><input id="bar_job_name" maxlength="80" value="${D.jobName || ''}" autocomplete="off"></div>
    </div><datalist id="barAngles"><option value="90"></option><option value="45"></option><option value="67.5"></option><option value="60"></option><option value="30"></option><option value="22.5"></option></datalist><datalist id="barLens"><option value="6000">6M</option><option value="6500">6.5M (most bars)</option><option value="7000">7M</option></datalist></div>
    <div class="panel cut-job cut-set"><h2><span>Saw Settings</span><small class="muted nocap">Offcuts shorter than the keep length are scrap</small></h2><div class="cut-og cut-set-g bar-set-g">
      <div class="ff"><label for="bar_set_kerf">Saw Blade <i class="nocap">(mm)</i></label>${raw(fieldControl({ k: '', t: 'number', max: 20, ph: 'Lost on every cut' }, D.kerf, { id: 'bar_set_kerf' }))}</div>
      <div class="ff"><label for="bar_set_trim">End Trim Each End <i class="nocap">(mm)</i></label>${raw(fieldControl({ k: '', t: 'number', max: 200, ph: 'Off both ends' }, D.trim, { id: 'bar_set_trim' }))}</div>
      <div class="ff"><label for="bar_set_keep">Keep Offcuts Over <i class="nocap">(mm)</i></label>${raw(fieldControl({ k: '', t: 'number', min: MIN_OFFCUT, max: 10000, ph: '1000 or more' }, D.keep, { id: 'bar_set_keep' }))}</div>
      <div class="ff ff-tick cut-take"><input type="checkbox" class="tick" id="bar_take" ${raw(D.take !== false ? 'checked' : '')} ${raw(canSee('stock') ? '' : 'disabled')}><label for="bar_take">Take the bars off stock when printed (offcuts back in)</label></div>
    </div></div>
    ${D.profiles.map(
      (p, pi) => html`<div class="panel bar-p">
        <div class="bar-ph"><span class="bar-pn">Profile ${pi + 1}</span>
          <label class="bar-f bar-code"><span>Profile Code</span><input id="bar_p_${pi}_code" maxlength="40" data-combo="profiles" value="${p.code}" autocomplete="off"></label>
          <label class="bar-f bar-desc"><span>Description</span><input id="bar_p_${pi}_desc" maxlength="80" value="${p.desc}" autocomplete="off"></label>
          <label class="bar-f bar-col"><span>Colour Inside (B)</span><input id="bar_p_${pi}_cIn" maxlength="40" data-combo="colours" value="${p.cIn || ''}" placeholder="${SIDE.B}" autocomplete="off"></label>
          <label class="bar-f bar-col"><span>Colour Outside (A)</span><input id="bar_p_${pi}_cOut" maxlength="40" data-combo="colours" value="${p.cOut || ''}" placeholder="${SIDE.A}" autocomplete="off"></label>
          <label class="bar-f bar-n"><span>Bar Length <i class="nocap">(mm)</i></span><input id="bar_p_${pi}_bar" type="number" min="500" max="20000" step="1" list="barLens" value="${p.bar}"></label>
          ${D.profiles.length > 1 ? html`<button class="mini del" ${raw(onClick('barProfDel', pi))}>Remove Profile</button>` : ''}</div>
        <div class="bar-cuts">${p.cuts.map((c, ci) => cutRow(pi, c, ci))}</div>
        <div class="cut-add"><button class="mini" ${raw(onClick('barCutAdd', pi))}>+ Add Cut</button></div>
        <div class="bar-out" id="barOut_${pi}">${raw(barPlan(D, p, pi))}</div>
      </div>`
    )}
    <div class="cut-add bar-addp"><button class="btn ghost" ${raw(onClick('barProfAdd'))}>+ Add Profile</button>${L.length ? '' : html`<span class="muted">Profiles fill themselves in from Inventory once a product is marked "Cut from full bars" in its window.</span>`}</div>
  </div>
  <div class="kpis cut-k" id="barKpis">${raw(kpis(D))}</div>`);
}

/* ---- typing: read the box back, redraw only the plan, so the box keeps its place ---- */
let saveT = 0;
function refresh(pi) {
  const D = barData();
  (pi == null ? D.profiles.map((_, i) => i) : [pi]).forEach((i) => {
    const o = $('#barOut_' + i);
    if (o && D.profiles[i]) o.innerHTML = barPlan(D, D.profiles[i], i);
  });
  const k = $('#barKpis');
  if (k) k.innerHTML = kpis(D);
  clearTimeout(saveT);
  saveT = setTimeout(store, 400);
}
function jobBits() {
  const D = barData(),
    k = barContract(D),
    t = $('#barTitle'),
    h = $('#barJobHint'),
    b = $('#barToC');
  if (t) t.textContent = barTitle(D);
  if (h) h.textContent = k ? 'Contract ' + k.id + ' found' : 'Type the contract number to link the list to it';
  if (b) b.hidden = !(k && canSee('contracts'));
}
export function barEdit(e) {
  const t = e && e.target,
    m = t && /^bar_(job|p|c|set)_(\w+?)(?:_(\w+?))?(?:_(\w+))?$/.exec(t.id);
  if (t && t.id == 'bar_take') {
    barData().take = !!t.checked;
    store();
    return;
  }
  if (!m) return;
  const D = barData();
  /* (v19.18.38) the saw settings sit on the page */
  if (m[1] == 'set') {
    if (m[2] == 'kerf') D.kerf = SAFE.num(t.value, { min: 0, max: 20, dp: 1 }) ?? DEFAULT_KERF;
    else if (m[2] == 'trim') D.trim = SAFE.num(t.value, { min: 0, max: 200, dp: 0 }) ?? 0;
    else if (m[2] == 'keep' && e.type == 'change')
      t.value = D.keep = Math.max(MIN_OFFCUT, SAFE.num(t.value, { min: 0, max: 10000, dp: 0 }) ?? MIN_OFFCUT);
    return refresh();
  }
  if (m[1] == 'job') {
    if (m[2] == 'no') {
      D.jobNo = SAFE.text(t.value, 30);
      const k = barContract(D),
        nm = $('#bar_job_name');
      if (k && nm && (!D.jobName || D.jobName == D.autoName)) {
        D.jobName = D.autoName = k.name || '';
        nm.value = D.jobName;
      }
    } else D.jobName = SAFE.text(t.value, 80);
    jobBits();
    clearTimeout(saveT);
    saveT = setTimeout(store, 400);
    return;
  }
  if (m[1] == 'p') {
    const pi = +m[2],
      p = D.profiles[pi],
      f = m[3];
    if (!p) return;
    if (f == 'bar') p.bar = SAFE.num(t.value, { min: 0, max: 20000, dp: 0 }) ?? 0;
    else if (f == 'desc') p.desc = SAFE.text(t.value, 80);
    else if (f == 'cIn' || f == 'cOut') p[f] = SAFE.text(t.value, 40);
    else if (f == 'code') {
      p.code = SAFE.text(t.value, 40).toUpperCase();
      /* a profile linked in Inventory fills in its description, colour and bar length */
      const lp = findProd(p.code);
      if (lp) {
        /* (v19.18.13) always the product's details as they are now in Inventory, so a colour changed there comes
           through when the code is typed again */
        const col = (v) => (v && v != '-' ? v : '');
        p.desc = lp.r.desc || p.desc || '';
        p.cIn = col(lp.r.cInName);
        p.cOut = col(lp.r.cOutName);
        p.bar = lp.bar;
        const set = (k, v) => {
          const e = $('#bar_p_' + pi + '_' + k);
          if (e) e.value = v;
        };
        set('desc', p.desc);
        set('cIn', p.cIn);
        set('cOut', p.cOut);
        set('bar', p.bar);
      }
    }
    return refresh(pi);
  }
  const pi = +m[2],
    ci = +m[3],
    f = m[4],
    c = D.profiles[pi] && D.profiles[pi].cuts[ci];
  if (!c) return;
  if (f == 'label') c.label = SAFE.text(t.value, 40);
  else if (f == 'ref') c.ref = SAFE.text(t.value, 12);
  else if (f == 'aL' || f == 'aR') c[f] = ang(t.value);
  else c[f] = SAFE.num(t.value, { min: 0, max: f == 'qty' ? 1000 : 20000, dp: f == 'qty' ? 0 : 1 }) ?? 0;
  refresh(pi);
}
export function barCutAdd(pi) {
  const p = barData().profiles[pi];
  if (!p || p.cuts.length >= 300) return;
  const last = p.cuts[p.cuts.length - 1];
  p.cuts.push(cut0(last ? last.label : '', last ? last.len : 1000, 1));
  store();
  render(true);
  const el = $('#bar_c_' + pi + '_' + (p.cuts.length - 1) + '_len');
  if (el) el.focus();
}
export function barCutDel(pi, ci) {
  const p = barData().profiles[pi];
  if (!p) return;
  p.cuts.splice(ci, 1);
  store();
  render(true);
}
export function barProfAdd() {
  const D = barData();
  if (D.profiles.length >= 40) return;
  D.profiles.push(prof0());
  store();
  render(true);
}
export function barProfDel(pi) {
  const D = barData(),
    p = D.profiles[pi];
  if (!p) return;
  askIn('Remove Profile ' + (pi + 1) + '?', 'Its cuts are removed from this list.', 'Remove', () => {
    D.profiles.splice(pi, 1);
    if (!D.profiles.length) D.profiles.push(prof0());
    store();
    render(true);
  });
}
/** Start Again: clear the list on screen (the saw settings are kept) */
export function barNew() {
  askIn(
    'Start a new cutting list?',
    'Everything on screen is cleared, ready for the next list. The saw settings are kept.',
    'Start Again',
    () => {
      const D = barData();
      state.bars = {
        ...BLANK(),
        jobs: D.jobs,
        kerf: D.kerf,
        trim: D.trim,
        keep: D.keep,
        take: D.take,
        trimV2: 1,
        kerfV2: 1,
      };
      store();
      render();
    }
  );
}
/* ---- Book Into Stock: full bars out, offcuts worth keeping back in as their own stock lines ---- */
function bookPlan(D = barData()) {
  return D.profiles
    .map((p) => {
      const lp = findProd(p.code);
      if (!lp) return null;
      const R = optimiseBars({ bar: p.bar, kerf: D.kerf, trim: D.trim, cuts: p.cuts });
      return R.stats.bars ? { p, lp, bars: R.stats.bars, offs: offcutsOf(R.bars, D.keep) } : null;
    })
    .filter(Boolean);
}
/** (v19.18.38) what the list would take: the same list printed twice is only taken once */
const bookSig = (D) => JSON.stringify([D.kerf, D.trim, D.keep, D.profiles.map((p) => [p.code, p.bar, p.cuts])]);
/** take the full bars out of stock and put the offcuts worth keeping back in (when the list is printed) */
export function barBookGo() {
  if (!canSee('stock')) return;
  const D = barData(),
    P = bookPlan(D);
  if (!P.length) return;
  if (D.bookedSig == bookSig(D))
    return toast('This list was already taken off stock on ' + fd(D.bookedAt) + ', so it is not taken again');
  const note = 'Cutting list' + (jobTitle(D.jobNo, D.jobName) ? ' ' + jobTitle(D.jobNo, D.jobName) : '');
  let out = 0,
    back = 0;
  P.forEach(({ p, lp, bars, offs }) => {
    const r = prod(lp.r.pid);
    if (!r) return;
    /* the full bars used come out */
    state.items.unshift(moveRow(r, 'remove', bars, Math.max(0, (+r.stock || 0) - bars), { note }));
    out += bars;
    /* each offcut length goes back as its own line: the same profile, with the shorter length */
    const by = new Map();
    offs.forEach((o) => by.set(o, (by.get(o) || 0) + 1));
    by.forEach((n, len) => {
      const length = len + 'MM',
        like = { ...r, length },
        ex = state.items.find((x) => ikey(x) == ikey(like)),
        base = ex
          ? prod(ex.pid)
          : {
              ...r,
              pid: stkId(),
              length,
              stock: 0,
              reorder: 0,
              reorderQty: undefined,
              barcode: '',
              /* an offcut is worth its share of the full bar, not a whole bar (the stock value would grow with
                 every booking) */
              cost: p.bar > 0 ? Math.round(((+r.cost || 0) * len * 100) / p.bar) / 100 : +r.cost || 0,
              desc: r.desc || '',
              notes: 'Offcut of ' + r.item,
            };
      state.items.unshift(moveRow(base, 'add', n, (+base.stock || 0) + n, { note: note + ' (offcut)' }));
      back += n;
    });
  });
  D.bookedAt = today();
  D.bookedBy = USER;
  D.bookedSig = bookSig(D);
  audit(
    'Cutting list booked into stock',
    jobTitle(D.jobNo, D.jobName) || D.name || 'Cutting list',
    out + ' bars out, ' + back + ' offcuts in'
  );
  store();
  toast(
    'Taken off stock: ' +
      out +
      ' bar' +
      (out == 1 ? '' : 's') +
      ' out, ' +
      back +
      ' offcut' +
      (back == 1 ? '' : 's') +
      ' back in'
  );
}
const copyOf = (D) =>
  JSON.parse(
    JSON.stringify({
      name: D.name,
      jobNo: D.jobNo,
      jobName: D.jobName,
      kerf: D.kerf,
      trim: D.trim,
      keep: D.keep,
      profiles: D.profiles,
    })
  );
export function barSave() {
  const D = barData();
  form(
    'Save Cutting List',
    [{ k: 'name', l: 'Name', req: 1, max: 60 }],
    { name: D.name || jobTitle(D.jobNo, D.jobName) },
    (o) => {
      const name = SAFE.text(o.name, 60);
      D.name = name;
      D.jobs = D.jobs.filter((j) => j.name != name);
      D.jobs.unshift({ ...copyOf(D), name, at: today(), by: USER });
      D.jobs = D.jobs.slice(0, 100);
      audit('Cutting list saved', name, D.profiles.length + ' profiles');
      toast('Saved ' + name);
    }
  );
}
export function barJobs() {
  const D = barData();
  openModal(
    String(
      html`<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><h2>Saved Cutting Lists</h2><div class="cut-jobs">${
        D.jobs.length
          ? D.jobs.map(
              (j, i) =>
                html`<div class="row"><span><b>${j.name}</b><br><span class="muted">${j.profiles.length} profile${j.profiles.length == 1 ? '' : 's'} · saved ${fd(j.at)} by ${j.by || '-'}</span></span><span class="acts"><button class="mini pri" ${raw(onClick('barOpen', i))}>Open</button><button class="mini del" ${raw(onClick('barForget', i))}>Delete</button></span></div>`
            )
          : html`<p class="empty">Nothing saved yet. Use Save on the Cutting Optimiser to keep a list.</p>`
      }</div><div class="mact"><button class="btn ghost" data-act="closeModal">Close</button></div>`
    )
  );
}
export function barOpen(i) {
  const D = barData(),
    j = D.jobs[i];
  if (!j) return;
  Object.assign(D, copyOf(j), { bookedAt: '', bookedBy: '' });
  store();
  closeModal();
  render();
}
export function barForget(i) {
  const D = barData(),
    j = D.jobs[i];
  if (!j) return;
  askIn(
    'Delete ' + j.name + '?',
    'The saved cutting list is removed for everyone.',
    'Delete',
    () => {
      D.jobs.splice(i, 1);
      audit('Cutting list deleted', j.name, '');
      store();
      barJobs();
    },
    true
  );
}

/* ---- the saw list on the company's A4 report: job, totals, a cut list, then each profile's bars ---- */
function listDoc(asHtml) {
  const D = barData(),
    P = D.profiles
      .map((p) => ({ p, R: optimiseBars({ bar: p.bar, kerf: D.kerf, trim: D.trim, cuts: p.cuts }) }))
      .filter((x) => x.R.bars.length || x.R.unplaced.length);
  if (!P.length) {
    toast('Add a profile and some cuts first');
    return null;
  }
  const bars = P.reduce((s, x) => s + x.R.stats.bars, 0),
    total = P.reduce((s, x) => s + x.R.stats.total, 0),
    waste = P.reduce((s, x) => s + x.R.stats.waste, 0),
    title = jobTitle(D.jobNo, D.jobName);
  const secs = P.map(({ p, R }) => {
    const G = groupBars(R.bars.map((b) => ({ ...b, kerf: D.kerf })));
    return `<section class="bsec"><h3>${html`${[p.code, p.desc].filter(Boolean).join(', ') || 'Profile'}`}${p.cIn || p.cOut ? html`<i class="bcol">${[p.cIn ? p.cIn + ' inside (B)' : '', p.cOut ? p.cOut + ' outside (A)' : ''].filter(Boolean).join(' · ')}</i>` : ''}<span>Bar length <b>${mm(p.bar)}mm</b></span></h3>${G.map(
      (g, i) =>
        `<div class="brow"><span class="bno">${i + 1})</span><span class="bx">${g.n}×</span>${barSvg(g.bar, p.bar, D.trim, true)}</div>`
    ).join(
      ''
    )}<p class="bft"><b>${R.stats.bars} bar${R.stats.bars == 1 ? '' : 's'}</b> Wastage, including what is left of each bar: ${mm(R.stats.waste)}mm = ${pct(R.stats.wastePct)}${R.unplaced.length ? ` · <b class="bad">${R.unplaced.length} cut${R.unplaced.length == 1 ? '' : 's'} longer than the bar</b>` : ''}</p></section>`;
  }).join('');
  return printDoc(
    title || 'Cutting List',
    (title ? 'Cutting List · ' : '') + 'Saw Blade ' + mm(D.kerf) + 'mm · End Trim ' + mm(D.trim) + 'mm',
    [],
    [],
    {
      kind: 'Cutting List',
      asHtml,
      groups: [
        {
          t: 'Job',
          r: [
            ['Job Number', D.jobNo || '-'],
            ['Job Name', D.jobName ? String(D.jobName).toLocaleUpperCase('en-GB') : '-'],
            ['Prepared By', USER],
          ],
        },
      ],
      kpis: [
        ['Bars Needed', String(bars), P.length + ' profile' + (P.length == 1 ? '' : 's')],
        ['Cuts', String(P.reduce((s, x) => s + x.R.stats.cuts, 0))],
        ['Wastage', total ? pct(waste / total) : '0%'],
        ['Wastage Length', mm(waste) + 'mm'],
      ],
      tables: [
        {
          t: 'Cut List',
          h: ['Profile', 'Inside (B)', 'Outside (A)', 'Room / position', 'Ref', 'Length (mm)', 'How many', 'Ends'],
          align: ['l', 'l', 'l', 'l', 'c', 'c', 'c', 'c'],
          r: P.flatMap(({ p }) =>
            p.cuts
              .filter((c) => +c.len > 0 && +c.qty > 0)
              .map((c) => [
                p.code || '-',
                p.cIn || '-',
                p.cOut || '-',
                c.label || '-',
                c.ref || '-',
                mm(c.len),
                String(c.qty),
                c.aL + '° / ' + c.aR + '°',
              ])
          ),
        },
      ],
      post: `<style>.bsec{break-inside:avoid;margin:7mm 0 0}.bsec h3{display:flex;align-items:baseline;gap:4mm;padding-bottom:1.5mm;border-bottom:.35mm solid #012b59;text-transform:uppercase}.bsec h3 .bcol{font-style:normal;font-weight:600;text-transform:none;color:#5b6b80;font-size:9pt}.bsec h3 span{margin-left:auto;font-weight:400;text-transform:none;color:#5b6b80;font-size:8.5pt}.bsec h3 span b{color:#012b59}.brow{display:grid;grid-template-columns:7mm 8mm 1fr;align-items:center;break-inside:avoid;margin:1.5mm 0}.bno,.bx{font-weight:700;font-size:8.5pt}.bar-s{display:block;width:100%;height:auto}.bar-s .bb{fill:#f7f9fc;stroke:#c9d3e0;stroke-width:1}.bar-s .bo{fill:url(#none);fill:#eef1f6;stroke:#9aa7b8;stroke-dasharray:3 2}.bar-s polygon{stroke-width:1.2}.bar-s text{font-family:Arial,sans-serif;fill:#13233a}.bar-s .bl{font-size:7.5px;letter-spacing:.06em;text-anchor:middle;font-weight:700}.bar-s .bn{font-size:9px;text-anchor:middle;dominant-baseline:middle}.bar-s .bn.sm{font-size:7px}.bar-s .ba{font-size:7px;fill:#5b6b80}.bar-s .ba.e{text-anchor:end}.bar-s .bw{font-size:9px;font-weight:700;dominant-baseline:middle}.bft{margin:2mm 0 0;font-size:8.6pt;color:#34465f}.bft b{color:#012b59;margin-right:3mm}.bft .bad{color:#b42318}</style>${secs}`,
    }
  );
}
export function barPrint() {
  const D = barData();
  if (!D.profiles.some((p) => p.cuts.some((c) => +c.len > 0 && +c.qty > 0))) return listDoc(false);
  listDoc(false);
  /* (v19.18.38, the owner's choice) printing takes the bars off stock, unless the tick is off */
  if (D.take !== false) barBookGo();
}
/* start-up step (run once by main.js): the list of linked profiles under a Profile Code box */
export function plugProfilePicker() {
  plugInCombo('profiles', () =>
    barProducts().map((x) => ({
      v: x.r.item,
      t: x.r.item + (x.r.desc ? ' · ' + x.r.desc : ''),
      s: mm(x.bar) + 'mm bar · ' + stockText(x.r) + ' in stock',
    }))
  );
}
