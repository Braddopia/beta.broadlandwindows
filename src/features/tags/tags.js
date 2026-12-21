/* features/tags/tags: Job Stock Tags. A big A4 sign to put on stock kept for a job: the job number, the job name,
   the product colours inside and outside, and a red "do not damage" warning. Typed in on the left, seen as it will
   print on the right, printed one or more copies at a time. The last tags printed are kept to print again. */
import { onClick, onEvent } from '../../core/actions.js';
import { $, esc, keepCursor } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { CODES, SIDE, codeName, codeTip } from '../../config/colours.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { SAFE } from '../../data/sanitize.js';
import { state } from '../../data/state.js';
import { fd } from '../../core/dates.js';
import { fieldControl } from '../../ui/forms/fields.js';
import { plugInCombo } from '../../ui/components/pickers.js';
import { svg } from '../../core/icons.js';
import { askYes } from '../../ui/modal.js';
import { render } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';
import { PRINT_BAR_CSS, printBar, wirePrintBar } from '../../print/print.js';

export const TAG_WARN = 'DO NOT DAMAGE, STOCK METAL USED FOR A JOB UPCOMING!';
export const TAG_NOTE = 'PLEASE KEEP THE CLEAR SLEEVES IF REUSABLE';
/* the tag prints in capitals, so the wording is typed and kept in capitals too (v19.17.3) */
const caps = (s) => String(s || '').toLocaleUpperCase('en-GB');
const RECENT_MAX = 20,
  MAX_TAGS = 30;
const blank = () => ({ jobNo: '', jobName: '', cIn: '', cOut: '', copies: 1 });

/** the tags being made (fill in several, print them all at once), the wording every tag carries, and the
    last ones printed. Kept with the rest of the data. */
export function tagData() {
  const T = (state.jobTags = state.jobTags && typeof state.jobTags == 'object' ? state.jobTags : {});
  /* the first version held one tag (cur) with its own wording */
  if (T.cur && !T.list) {
    T.list = [T.cur];
    T.warn = T.cur.warn;
    T.note = T.cur.note;
  }
  delete T.cur;
  T.list =
    Array.isArray(T.list) && T.list.length
      ? T.list.map((t) => ({ ...blank(), ...t, jobName: caps(t.jobName), cIn: caps(t.cIn), cOut: caps(t.cOut) }))
      : [blank()];
  T.warn = caps(T.warn ?? TAG_WARN);
  T.note = caps(T.note ?? TAG_NOTE);
  T.recent = Array.isArray(T.recent) ? T.recent : [];
  /* (v19.18.43) the first tag has no tag before it to be the same as */
  T.list[0].same = 0;
  linkSame(T);
  return T;
}
/** (v19.18.43, the owner's request) a tag ticked "Same As Tag N" takes the job number and name of the tag before it
    (one job, a tag for each colour). (v19.18.44) The tag before, not always tag 1: 2 matches 1, 3 matches 2 and so on,
    so a run of ticked tags all follow the first one. Returns the ones that changed. */
function linkSame(T) {
  return T.list.filter((t, k) => {
    const a = T.list[k - 1];
    if (!a || !t.same || (t.jobNo == a.jobNo && t.jobName == a.jobName)) return false;
    t.jobNo = a.jobNo;
    t.jobName = a.jobName;
    return true;
  });
}
/** the colour most of a contract's openings have, in capitals ('' when none is set) */
export function jobColour(c) {
  const n = {};
  for (const o of (c && c.openings) || []) {
    const v = caps(String(o.col || '').trim());
    if (v) n[v] = (n[v] || 0) + 1;
  }
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || '';
}
const contractOf = (no) => {
  const n = String(no || '').trim();
  return n ? state.contracts.find((c) => String(c.id) == n) || null : null;
};
/** a tag with the shared wording, ready to draw */
const full = (T, t) => ({ ...t, warn: T.warn, note: T.note });
/** the tags that will print: those with a job number */
export const tagsToPrint = (T = tagData()) => T.list.filter((t) => String(t.jobNo || '').trim());

/** "IN – WP / OUT – WP" (only the sides that are filled in) */
export const tagColours = (t) =>
  [t.cIn ? 'In – ' + t.cIn : '', t.cOut ? 'Out – ' + t.cOut : ''].filter(Boolean).join(' / ');

/* text size (mm) that keeps a line on one line across the 257mm the tag has: the longer the text, the smaller,
   never below `min` (very long text then wraps). w is the average letter width for the style, as part of its size. */
export const fitSize = (text, max, min, w) =>
  Math.max(min, Math.min(max, Math.floor((257 / (Math.max(1, String(text || '').length) * w)) * 10) / 10));
const em = (n) => 'font-size:' + n + 'em';

/** the tag itself: the same markup on screen (scaled) and on paper. 1em is 1mm of an A4 landscape sheet. */
export function tagSheet(t) {
  const cols = tagColours(t),
    no = t.jobNo || '0000000',
    name = t.jobName || 'Job name';
  return String(html`<div class="jt-sheet"><div class="jt-in">
    <div class="jt-no" style="${em(fitSize(no, 44, 20, 0.58))}">${no}</div>
    <div class="jt-name" style="${em(fitSize(name, 21, 11, 0.7))}">${name}</div>
    <div class="jt-sp"></div>
    ${cols ? html`<div class="jt-colh">Product Colour</div><div class="jt-col" style="${em(fitSize(cols, 13, 8, 0.66))}">${cols}</div>` : ''}
    ${t.warn ? html`<div class="jt-warn" style="${em(fitSize(t.warn, 10.5, 6, 0.64))}">${t.warn}</div>` : ''}
    ${t.note ? html`<div class="jt-note">${t.note}</div>` : ''}
  </div></div>`);
}
/* the tag's look, shared by the preview and the printout (sizes in em: 1em is 1mm of the sheet, and a margin is in
   its own text's em, so 4mm above 21mm text is .19em): plain black on white (it is printed on paper), Arial,
   everything in capitals and centred, the warning in red */
export const TAG_CSS = `.jt-sheet{position:relative;width:297em;height:210em;background:#fff;color:#111;font-family:Arial,"Helvetica Neue",Helvetica,sans-serif;text-transform:uppercase;text-align:center;overflow:hidden}
.jt-in{position:absolute;inset:16em 20em;display:flex;flex-direction:column;align-items:center}
.jt-no{font-size:44em;font-weight:700;line-height:1;letter-spacing:-.01em}
.jt-name{margin-top:.19em;font-size:21em;font-weight:700;line-height:1.1;max-width:100%;overflow-wrap:anywhere}
.jt-sp{flex:1}
.jt-colh{font-size:13em;font-weight:700;line-height:1.2}
.jt-col{font-size:13em;line-height:1.3}
.jt-warn{margin-top:.67em;font-size:10.5em;color:#d32f2f;line-height:1.25}
.jt-note{margin-top:.21em;font-size:7em;color:#d32f2f;font-style:italic;text-decoration:underline}`;

/* ---------------- the page (v19.17: a tag studio) ----------------
   Tabs along the top, one per tag (with its job number), and "+ Add Another Tag". Below, one card in two halves that
   are always the same height: the chosen tag's boxes with the wording every tag carries underneath, and the tag as it
   will print, at A4 landscape shape, filling the other half. Printed Recently is a list underneath. */
let sel = 0,
  unlocked = false;
const LOCK = 'M7 11V8a5 5 0 0110 0v3M5 11h14v10H5z';
/** (v19.18.4) the wording every tag carries is the same on all of them, so it shows faded and locked; Change
    unlocks it, Done locks it again */
export function tagWording() {
  unlocked = !unlocked;
  render(true);
  /* into the Warning box, unless the person has already clicked into another box (never move a cursor that is in use) */
  if (unlocked)
    setTimeout(() => {
      const a = document.activeElement;
      if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
      if ($('#tag_warn')) $('#tag_warn').focus();
    }, 30);
}
/* start-up step (run once by main.js): the colour boxes offer the app's own list of colours as you type */
/** (v19.18.33, iPhone 7) the preview's lettering is sized from the preview's width (1em = 1mm of the A4 sheet) with
    container units; Safari 15 does not have them, so there the width is measured and the size set by hand */
let sheetRO = null;
export function tagFit() {
  if (window.CSS && CSS.supports && CSS.supports('width', '1cqw')) return;
  const L = [...document.querySelectorAll('#main .jt-pv')];
  if (!L.length) return;
  const fit = (pv) => (pv.style.fontSize = pv.clientWidth / 297 + 'px');
  L.forEach(fit);
  if (window.ResizeObserver) {
    if (sheetRO) sheetRO.disconnect();
    sheetRO = new ResizeObserver((es) => es.forEach((x) => fit(x.target)));
    L.forEach((pv) => sheetRO.observe(pv));
  }
}
export function plugTagsIn() {
  /* (v19.18.43, the owner's colour sheet) the KL, SEN and CWD codes; the tag keeps the code ("(BL) KL008") */
  plugInCombo('colours', () => CODES.map((c) => ({ v: codeName(c), t: codeTip(c) })));
  /* (v19.18.30, the owner's request) the preview is drawn to the pointer like a magnet. (v19.18.31) Only close to it,
     the same distance on every side. (v19.18.32) A wider reach (150px from the preview's edge) and a firmer snap: the
     pull eases in as the pointer comes nearer and is full strength on the preview (still for less motion) */
  const R = 150;
  let raf = 0;
  const pull = (e) => {
    const pv = document.querySelector('#main .jt-stage .jt-pv');
    if (!pv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      /* measured from where the preview sits at rest (its pull taken off) */
      const was = pv.style.transform;
      pv.style.transform = '';
      const r = pv.getBoundingClientRect();
      pv.style.transform = was;
      const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right),
        dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom),
        d = Math.hypot(dx, dy),
        f = d >= R ? 0 : 1 - d / R,
        k = f * f * (3 - 2 * f);
      if (!k) {
        pv.classList.remove('mag');
        pv.style.transform = '';
        return;
      }
      const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2))) * k,
        y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2))) * k;
      pv.classList.add('mag');
      pv.style.transform = `perspective(900px) translate(${(x * 22).toFixed(1)}px, ${(y * 16).toFixed(1)}px) rotateY(${(x * 6).toFixed(2)}deg) rotateX(${(-y * 5).toFixed(2)}deg)`;
    });
  };
  document.addEventListener('pointermove', (e) => {
    if (document.body.dataset.view == 'tags') pull(e);
  });
}
export function tagPick(i) {
  sel = +i || 0;
  render(true);
}
export function vTags() {
  const T = tagData(),
    pages = tagsToPrint(T).reduce((n, t) => n + (+t.copies || 1), 0),
    box = (id, f, val) => raw(fieldControl({ k: '', ...f }, val, { id }));
  if (sel >= T.list.length) sel = T.list.length - 1;
  const i = sel,
    t = T.list[i];
  return String(html`<style>${raw(TAG_CSS)}</style><div class="head"><div><h1>Job Stock Tags</h1><span class="muted">Signs for stock kept for a job: fill in as many as you need, each prints on its own A4 page</span></div>
    <div class="tools"><button class="mini" ${raw(onClick('tagClear'))}>Start Again</button><button class="btn" id="tagGo" ${raw(onClick('tagPrint'))}>${pages > 1 ? 'Print All (' + pages + ' Pages)' : 'Print Tag'}</button></div></div>
  <div class="jt-tabs" role="tablist">${T.list.map(
    (x, k) =>
      html`<button type="button" role="tab" aria-selected="${k == i ? 'true' : 'false'}" class="jt-tab ${k == i ? 'on' : ''}" ${raw(onClick('tagPick', k))}><b>Tag ${k + 1}</b><small>${x.jobNo || 'No job number yet'}</small></button>`
  )}<button type="button" class="jt-tab add" ${raw(onClick('tagAdd'))} ${T.list.length >= MAX_TAGS ? raw('disabled') : ''}>+ Add Another Tag</button></div>
  <div class="panel jt-studio" ${raw(onEvent('oninput', 'tagEdit', 'event'))} ${raw(onEvent('onchange', 'tagEdit', 'event'))}>
    <div class="jt-edit">
      <h2><span class="jt-n">Tag ${i + 1}</span><small class="muted nocap" id="tagHint_${i}">${contractOf(t.jobNo) ? 'Contract ' + t.jobNo + ' found' : ''}</small>${T.list.length > 1 ? html`<button class="mini del" ${raw(onClick('tagDel', i))}>Remove Tag</button>` : ''}</h2>
      <div class="jt-g">
        <div class="ff jt-f-no"><label for="tag_${i}_jobNo">Job Number</label>${
          i
            ? /* (v19.18.43) tag 2 onwards: a tick inside the box takes the tag before's job number and name */
              html`<div class="jt-same-w ${t.same ? 'on' : ''}">${box('tag_' + i + '_jobNo', { max: 30, digits: 1, combo: t.same ? '' : 'jobs', ro: !!t.same }, t.jobNo)}<label class="cbl jt-same"><input type="checkbox" id="tag_${i}_same" tabindex="-1" ${raw(t.same ? 'checked' : '')}> Same As Tag ${i}</label></div>`
            : box('tag_' + i + '_jobNo', { max: 30, digits: 1, combo: 'jobs' }, t.jobNo)
        }</div>
        <div class="ff jt-f-name"><label for="tag_${i}_jobName">Job Name</label>${box('tag_' + i + '_jobName', { max: 80, ro: !!(i && t.same) }, t.jobName)}</div>
        <div class="ff"><label for="tag_${i}_cIn">Colour Inside (B)</label><span class="in-note">${box('tag_' + i + '_cIn', { max: 40, ph: 'e.g. WP', combo: 'colours' }, t.cIn)}<span aria-hidden="true">${SIDE.B}</span></span></div>
        <div class="ff"><label for="tag_${i}_cOut">Colour Outside (A)</label><span class="in-note">${box('tag_' + i + '_cOut', { max: 40, ph: 'e.g. WP', combo: 'colours' }, t.cOut)}<span aria-hidden="true">${SIDE.A}</span></span></div>
        <div class="ff jt-f-cp"><label for="tag_${i}_copies">Copies</label>${box('tag_' + i + '_copies', { t: 'number', min: 1, max: 10 }, t.copies)}</div>
      </div>
      <div class="jt-shared ${unlocked ? 'open' : 'locked'}"><h3><span>${raw(unlocked ? '' : svg(LOCK))}Wording On Every Tag</span><button type="button" class="mini" ${raw(onClick('tagWording'))}>${unlocked ? 'Done' : 'Change'}</button></h3>
        <div class="ff jt-caps"><label for="tag_warn">Warning</label>${box('tag_warn', { max: 90, ro: !unlocked }, T.warn)}</div>
        <div class="ff jt-caps"><label for="tag_note">Small Print</label>${box('tag_note', { max: 90, ro: !unlocked }, T.note)}</div>
      </div>
    </div>
    <div class="jt-stage"><div class="jt-pv" id="tagPv_${i}">${raw(tagSheet(full(T, t)))}</div><p class="muted">As it prints: A4 landscape${(+t.copies || 1) > 1 ? ', ' + t.copies + ' copies' : ''}</p></div>
  </div>
  <div class="panel jt-recent"><h2><span>Printed Recently</span>${T.recent.length ? html`<small class="muted nocap">${T.recent.length} kept to print again</small>` : ''}</h2>${
    T.recent.length
      ? html`<div class="jt-rl">${T.recent.map(
          (r, k) =>
            html`<div class="row"><b>${r.jobNo}</b><span>${r.jobName}</span><span class="muted">${tagColours(r) || 'No colours'}</span><span class="muted">${fd(String(r.at || '').slice(0, 10))}${r.by ? ' · ' + r.by : ''}</span><span class="acts"><button class="mini" ${raw(onClick('tagUse', k))}>Add To List</button><button class="mini pri" ${raw(onClick('tagReprint', k))}>Print</button><button class="mini del" ${raw(onClick('tagForget', k))} aria-label="Remove">&times;</button></span></div>`
        )}</div>`
      : html`<p class="empty">Tags you print are listed here to print again.</p>`
  }</div>`);
}

/* typing: read the box back and redraw only that tag's preview, so the box keeps its place */
let saveT = 0;
const redrawAll = (T) =>
  T.list.forEach((t, i) => {
    const pv = $('#tagPv_' + i);
    if (pv) pv.innerHTML = tagSheet(full(T, t));
  });
export function tagEdit(e) {
  const el = e && e.target,
    m = el && /^tag_(?:(\d+)_)?(\w+)$/.exec(el.id);
  if (!m) return;
  const T = tagData(),
    k = m[2];
  if (m[1] == null) {
    /* the wording every tag carries */
    if (k == 'warn' || k == 'note') {
      /* capitals as you type, keeping the cursor where it was */
      const up = keepCursor(el, caps(el.value));
      T[k] = SAFE.text(up, 90);
    }
    redrawAll(T);
  } else {
    const i = +m[1],
      t = T.list[i];
    if (!t) return;
    if (k == 'same') {
      /* the tick sends both input and change: acted on once */
      if (e.type != 'change') return;
      t.same = i && el.checked ? 1 : 0;
      linkSame(T);
      store();
      render(true);
      return;
    }
    if (i && t.same && (k == 'jobNo' || k == 'jobName')) return;
    /* (v19.18.59, the owner's request) the job number takes numbers only; the name and colours show in capitals
       as they are typed, as they print */
    if (k == 'jobNo') keepCursor(el, el.value.replace(/\D+/g, ''));
    else if (k == 'jobName' || k == 'cIn' || k == 'cOut') keepCursor(el, caps(el.value));
    if (k == 'copies') t.copies = Math.min(10, Math.max(1, Math.round(+el.value || 1)));
    else if (k in t) t[k] = SAFE.text(el.value, k == 'jobName' ? 80 : k == 'jobNo' ? 30 : 40);
    if (k == 'jobNo') {
      /* a known contract fills the job name in (unless one was typed) */
      const c = contractOf(t.jobNo),
        nm = $('#tag_' + i + '_jobName'),
        h = $('#tagHint_' + i);
      if (c && (!t.jobName || t.jobName == t.autoName)) {
        t.jobName = t.autoName = String(c.name || '').toLocaleUpperCase('en-GB');
        if (nm) nm.value = t.jobName;
      }
      /* and its colour (the one most of its openings have), unless a colour was typed (v19.17.3) */
      const col = c && jobColour(c);
      if (col)
        for (const f of ['cIn', 'cOut'])
          if (!t[f] || t[f] == t['auto' + f]) {
            t[f] = t['auto' + f] = col;
            const b = $('#tag_' + i + '_' + f);
            if (b) b.value = col;
          }
      if (h) h.textContent = c ? 'Contract ' + c.id + ' found' : '';
    }
    const pv = $('#tagPv_' + i);
    if (pv) pv.innerHTML = tagSheet(full(T, t));
    /* a job number or name changed: the tags after it that are the same follow (their tab shows the number) */
    if (k == 'jobNo' || k == 'jobName')
      linkSame(T).forEach((x) => {
        const j = T.list.indexOf(x),
          tab = document.querySelectorAll('#main .jt-tab')[j];
        if (tab && tab.querySelector('small')) tab.querySelector('small').textContent = x.jobNo || 'No job number yet';
      });
  }
  const n = tagsToPrint(T).reduce((s2, t) => s2 + (+t.copies || 1), 0),
    go = $('#tagGo');
  if (go) go.textContent = n > 1 ? 'Print All (' + n + ' Pages)' : 'Print Tag';
  clearTimeout(saveT);
  saveT = setTimeout(store, 400);
}
export function tagAdd() {
  const T = tagData();
  if (T.list.length >= MAX_TAGS) return toast('Up to ' + MAX_TAGS + ' tags at a time');
  T.list.push(blank());
  sel = T.list.length - 1;
  store();
  render(true);
  const b = $('#tag_' + (T.list.length - 1) + '_jobNo');
  if (b) b.focus();
}
export function tagDel(i) {
  const T = tagData();
  if (!T.list[i]) return;
  T.list.splice(i, 1);
  if (!T.list.length) T.list.push(blank());
  sel = Math.min(sel, T.list.length - 1);
  store();
  render(true);
}
export function tagClear() {
  const T = tagData();
  askYes(
    'Start again?',
    'The tags on screen are cleared. Printed ones stay in Printed Recently.',
    'Start Again',
    () => {
      T.list = [blank()];
      sel = 0;
      store();
      render(true);
    }
  );
}
/* a recent tag back into the list (into an empty first row, or as a new row) */
export function tagUse(i) {
  const T = tagData(),
    r = T.recent[i];
  if (!r) return;
  const t = { ...blank(), jobNo: r.jobNo, jobName: r.jobName, cIn: r.cIn, cOut: r.cOut };
  const empty = T.list.findIndex((x) => !x.jobNo && !x.jobName);
  if (empty >= 0) T.list[(sel = empty)] = t;
  else if (T.list.length < MAX_TAGS) sel = T.list.push(t) - 1;
  else return toast('Up to ' + MAX_TAGS + ' tags at a time');
  store();
  render(true);
}
export function tagForget(i) {
  const T = tagData(),
    r = T.recent[i];
  if (!r) return;
  askYes('Remove this tag from the list?', r.jobNo + ' ' + r.jobName, 'Remove', () => {
    T.recent.splice(i, 1);
    store();
    render(true);
  });
}
export function tagReprint(i) {
  const T = tagData(),
    r = T.recent[i];
  if (r) printTags([full(T, { ...r, copies: 1 })]);
}
export function tagPrint() {
  const T = tagData(),
    L = tagsToPrint(T);
  if (!L.length) {
    toast('Type a job number first');
    const b = $('#tag_0_jobNo');
    if (b) b.focus();
    return;
  }
  const missing = T.list.length - L.length;
  if (!printTags(L.map((t) => full(T, t)))) return;
  /* each printed tag goes to the top of the recent list (one line per job and colours) */
  const same = (a, b2) => a.jobNo == b2.jobNo && a.jobName == b2.jobName && a.cIn == b2.cIn && a.cOut == b2.cOut,
    at = new Date().toISOString(),
    done = L.map((t) => ({ jobNo: t.jobNo, jobName: t.jobName, cIn: t.cIn, cOut: t.cOut, at, by: USER }));
  T.recent = [...done, ...T.recent.filter((r) => !done.some((d) => same(d, r)))].slice(0, RECENT_MAX);
  audit('Job stock tags printed', L.map((t) => t.jobNo).join(', '), L.length + ' tag' + (L.length == 1 ? '' : 's'));
  store();
  render(true);
  if (missing) toast(missing + ' tag' + (missing == 1 ? ' has' : 's have') + ' no job number, so not printed');
}
/** open the print window: one A4 landscape page per tag and copy. Returns false when pop-ups are blocked. */
function printTags(L) {
  const w = window.open('', '_blank');
  if (!w) {
    toast('Allow pop-ups to print tags');
    return false;
  }
  const pages = L.map((t) => tagSheet(t).repeat(Math.min(10, Math.max(1, +t.copies || 1)))).join(''),
    title = L.length == 1 ? 'Job Stock Tag ' + L[0].jobNo : L.length + ' Job Stock Tags';
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page{size:A4 landscape;margin:0}*{box-sizing:border-box}html,body{margin:0;background:#dde4ee}
.pgs{display:flex;flex-direction:column;align-items:center;gap:6mm;padding:6mm 0}
@media screen{.pgs{zoom:var(--z,1)}}
.pgs .jt-sheet{font-size:1mm;box-shadow:0 2mm 8mm rgba(1,30,70,.18);-webkit-print-color-adjust:exact;print-color-adjust:exact}
@media print{html,body{background:#fff}.tb{display:none}.pgs{display:block;padding:0}.pgs .jt-sheet{box-shadow:none;break-after:page}.pgs .jt-sheet:last-child{break-after:auto}}
${TAG_CSS}
${PRINT_BAR_CSS}</style></head><body>${printBar(title)}<div class="pgs">${pages}</div></body></html>`);
  w.document.close();
  wirePrintBar(w);
  /* on screen a narrow window shrinks the A4 landscape sheet to fit, so nothing is cut off (printing is unchanged) */
  const fit = () => {
    try {
      w.document.documentElement.style.setProperty('--z', String(Math.min(1, (w.innerWidth - 24) / 1123)));
    } catch (e) {}
  };
  fit();
  w.addEventListener('resize', fit);
  return true;
}
