/* features/service/service: Service calls: the page, the call sheet and service reports. */
import { MAX_PHOTOS, SVC_CAT, SVC_PR, SVC_ST } from '../../config/constants.js';
import { jobTitle } from '../../domain/job-title.js';
import { actJson, onClick, rowClick } from '../../core/actions.js';
import { fd, fdl, today } from '../../core/dates.js';
import { $, esc } from '../../core/dom.js';
import { m0, money } from '../../core/format.js';
import { SAFE } from '../../data/sanitize.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { state } from '../../data/state.js';
import { addrOf, mailOf, telOf } from '../../domain/customers.js';
import { numNext } from '../../domain/numbering.js';
import { FITL, callTeam, staffNames } from '../../domain/people.js';
import { SVCV, svcOpen } from '../../domain/service.js';
import {
  BASE,
  BROADS,
  FIT_MILES,
  LANDMARKS,
  MAP_H,
  MAP_W,
  MILE,
  RIVERS,
  ROADS,
  TOWNS,
  groupByTown,
  landPath,
  outlinePath,
  project,
  roadSign,
  smoothPath,
} from '../../domain/places.js';
import { html, raw } from '../../core/html.js';
import { R } from '../reports/reports.js';
import { docChoice, printDoc } from '../../print/print.js';
import { pagerH, paginate } from '../../ui/components/table.js';
import { prTag, svcTag } from '../../ui/components/tags.js';
import { drawThumbs, phCount, setPhotoList, tmp } from '../../ui/forms/photos.js';
import { wizard } from '../../ui/forms/wizard.js';
import { hit, render } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';
import { closeFpop, openFpop } from '../../ui/components/popover.js';
import { fieldErr, fieldH, readFields } from '../../ui/forms/form.js';
import { del } from '../records/delete.js';
import { askYes, closeModal, openModal } from '../../ui/modal.js';
import { uiState } from '../../ui/ui-state.js';
import * as repos from '../../data/repository.js';
import { svcLiveMap } from './service-map.js';
import { callPostcode, pcNorm } from '../../domain/postcode.js';
import { celebrate } from '../../ui/success.js';

/* at a glance: does the customer still owe money on their contract? */
export const svcBal = (c) => {
  const k = c.contract && state.contracts.find((x) => x.id == c.contract);
  if (!k) return '';
  const b = (+k.value || 0) - (+k.paid || 0);
  return b > 0
    ? `<span class="tag r svb" title="Contract ${esc(k.id)} still has a balance">${m0(b)} owed</span>`
    : '<span class="tag g svb">Paid up</span>';
};
export function vService() {
  const U = uiState.svc,
    V = SVCV(),
    f = (V.find((x) => x[0] == U.f) || V[0])[2],
    td = today(),
    O = state.calls.filter(svcOpen);
  const L0 = state.calls
    .filter((c) => f(c) && hit(c))
    .sort(
      (a, b) =>
        svcOpen(b) - svcOpen(a) ||
        SVC_PR.indexOf(a.priority) - SVC_PR.indexOf(b.priority) ||
        String(a.visit || '9').localeCompare(String(b.visit || '9'))
    );
  const L = L0,
    pg = paginate(U, L0);
  const k = (t, n, key, cls) =>
    `<button class="kpi ${cls || ''}" ${onClick('setUI', 'svc.f', key)}><small>${t}</small><b>${n}</b></button>`;
  return `<div class="head"><div><h1>Service Calls</h1><span class="muted">${esc((V.find((x) => x[0] == U.f) || V[0])[1])}: ${L.length}</span></div><div class="tools"><button class="mini" ${onClick('svcDaySheet', td)}>Today's Day Sheet</button><button class="mini" data-act="svcReport">Service Report</button><button class="btn" data-act="editCall">New Service Call</button></div></div>
  <div class="subbar"><span class="sb-l">Show</span><div class="views">${V.map(([key, n, fn]) => `<button class="chip ${U.f == key ? 'on' : ''}" ${onClick('setUI', 'svc.f', key)}>${esc(n)} <i>${state.calls.filter(fn).length}</i></button>`).join('')}</div><span class="sb-sp"></span><div class="seg2"><button class="${U.mode != 'map' ? 'on' : ''}" ${onClick('setUI', 'svc.mode', 'list')}>List</button><button class="${U.mode == 'map' ? 'on' : ''}" ${onClick('setUI', 'svc.mode', 'map')}>Map</button></div></div>
  <div class="kpis">${k('Open Calls', O.length, 'open')}${k('Urgent', O.filter((c) => c.priority == 'Urgent').length, 'urgent', O.some((c) => c.priority == 'Urgent') ? 'bad' : '')}${k('Visits Today', O.filter((c) => c.visit == td).length, 'today')}${k('Awaiting Parts', O.filter((c) => c.status == 'Awaiting parts').length, 'parts')}${k('Not Booked Yet', O.filter((c) => !c.visit).length, 'nobook', O.some((c) => !c.visit) ? 'warn' : '')}${k('Overdue Visits', O.filter((c) => c.visit && c.visit < td).length, 'open', O.some((c) => c.visit && c.visit < td) ? 'bad' : '')}</div>
  ${
    U.mode == 'map'
      ? navigator.onLine === false
        ? svcMap(L0)
        : svcLiveMap(L0)
      : `<div class="tw"><table class="ptb abt fx t-svc"><thead><tr><th data-col="id">Ref</th><th data-col="name">Customer</th><th data-col="issue">Problem</th><th class="s-gap" aria-hidden="true"></th><th class="c" data-col="pr">Priority</th><th class="c" data-col="st">Status</th><th class="c-sm c" data-col="visit">Visit</th><th class="c-md c" data-col="fitter">Engineer</th><th class="c-md c" data-col="age">Open For</th><th class="ac" data-col="act"></th></tr></thead><tbody>
  ${pg.rows.map((c) => `<tr class="clk-r" ${rowClick('editCall', c.id)}><td class="s-id"><b class="lref">${esc(c.id)}</b>${c.contract ? `<small class="sub">${esc(c.contract)}</small>` : ''}</td><td class="s-name" title="${esc([c.name, c.town, c.phone].filter(Boolean).join(' · '))}"><span class="svn"><b>${esc(c.name)}</b>${svcBal(c)}</span><small class="sub">${esc([c.town, c.phone].filter(Boolean).join(' · '))}</small></td><td class="s-issue" title="${esc(c.issue || '')}"><span class="cl2">${esc(c.issue)}</span><small class="sub">${esc(c.cat || '')}${c.cat && c.photos && c.photos.length ? ' · ' : ''}${phCount(c.photos)}</small></td><td class="s-gap"></td><td class="c">${prTag(c.priority)}</td><td class="c">${svcTag(c.status)}</td><td class="c-sm s-visit">${c.visit ? `<b class="${svcOpen(c) && c.visit < td ? 'od' : ''}">${fd(c.visit)}</b>${c.visitTime ? `<small class="sub">${esc(c.visitTime)}</small>` : ''}` : '<span class="muted">Not booked</span>'}</td><td class="c-md c s-fit" title="${esc(callTeam(c).join(', '))}">${engCell(c)}</td><td class="c-md svc-age">${svcAge(c)}</td><td class="ac"><div class="acts r">${svcRowActs(c)}</div></td></tr>`).join('') || '<tr><td colspan="10" class="empty">No service calls here.</td></tr>'}
  </tbody></table></div>${pagerH('svc', pg, 'calls')}`
  }`;
}
/* ---- what happens next on a call: one main button for its next step (Book Visit, Complete, Parts In or Report)
   and a More menu with the rest. Each step asks for what it needs in a short form, so nothing is closed by accident. */
const svcGet = (id) => state.calls.find((x) => x.id == id);
/** the next step for a call: [action, label, style] */
export function svcNext(c) {
  if (c.status == 'Complete') return ['reportCall', 'Report', ''];
  if (c.status == 'Awaiting parts') return ['svcPartsIn', 'Parts In', 'pri'];
  if (!c.visit) return ['svcBook', 'Book Visit', 'pri'];
  return ['svcComplete', 'Complete', 'ok'];
}
export function svcRowActs(c) {
  const [fn, label, cls] = svcNext(c);
  return `<button class="mini ${cls}" ${onClick(fn, c.id)}>${label}</button><button class="mini svc-more" id="svm_${esc(c.id)}" aria-haspopup="true" aria-label="More for ${esc(c.id)}" data-act="svcMore" data-args="${actJson([c.id, 'this'], 1)}">More<span aria-hidden="true" class="svc-chev">▾</span></button>`;
}
/** the More menu under a row's button */
export function svcMore(id, btn) {
  const c = svcGet(id);
  if (!c || !btn) return;
  const open = c.status != 'Complete',
    item = (fn, t, cls = '') =>
      `<button type="button" class="pm-i ${cls}" ${onClick('svcMenu', fn, c.id)}>${t}</button>`;
  openFpop(
    btn,
    `<div class="pm" role="menu">${item('editCall', 'Open the call')}${open ? item('svcBook', c.visit ? 'Change the visit' : 'Book a visit') : ''}${open && c.status != 'Awaiting parts' ? item('svcParts', 'Waiting for parts') : ''}${open && c.status == 'Awaiting parts' ? item('svcPartsIn', 'Parts are in') : ''}${open ? item('svcComplete', 'Complete the call') : item('svcReopen', 'Reopen the call')}${item('reportCall', 'Service report')}<hr>${item('svcDelete', 'Delete', 'del')}</div>`
  );
}
export function svcMenu(fn, id) {
  closeFpop();
  ({ editCall, svcBook, svcParts, svcPartsIn, svcComplete, svcReopen, reportCall, svcDelete })[fn](id);
}
export function svcDelete(id) {
  del('calls', id);
}
/* a small form for one step; F = fields, v = values now, go(o) saves */
/* ---- engineers on a call (v19.17.3): a lead engineer and a second box always; a third and fourth appear once the
   box before is filled in. The list shows the first two names, one under the other, and "+1" for any more. */
const ENG_KEYS = ['fitter', 'fitter2', 'fitter3', 'fitter4'];
export const ENGF = (req) =>
  ENG_KEYS.map((k, i) => ({
    k,
    l: ['Lead engineer', 'Second engineer', 'Third engineer', 'Fourth engineer'][i],
    t: 'select',
    o: ['', ...FITL()],
    ...(i == 0 && req ? { req: 1 } : {}),
    /* (v19.18.31, the owner's request) no note under the second box only: the four boxes line up evenly */
  }));
/** the engineers in the order picked, with gaps and repeats taken out (a form can leave the second box empty) */
function engTidy(o) {
  const L = [...new Set(ENG_KEYS.map((k) => o[k]).filter(Boolean))];
  ENG_KEYS.forEach((k, i) => (o[k] = L[i] || ''));
  return o;
}
/** show the third and fourth engineer boxes only once the one before has a name */
export function engReveal() {
  const sync = () =>
    [3, 4].forEach((i) => {
      const e = $('#f_fitter' + i),
        pv = $('#f_fitter' + (i - 1)),
        w = e && (e.closest('.ff') || e);
      if (w) w.hidden = !e.value && !(pv && pv.value && !(pv.closest('.ff') || pv).hidden);
    });
  /* (v19.18.31, the owner's request) a name picked in one box is not offered again in the others */
  const unique = () => {
    const boxes = ENG_KEYS.map((k) => $('#f_' + k)).filter(Boolean);
    boxes.forEach((b) => {
      const taken = new Set(
        boxes
          .filter((o) => o != b)
          .map((o) => o.value)
          .filter(Boolean)
      );
      [...b.options].forEach((o) => {
        const off = !!o.value && taken.has(o.value);
        o.hidden = off;
        o.disabled = off;
      });
    });
  };
  ENG_KEYS.forEach((k) => {
    const e = $('#f_' + k);
    if (e)
      e.addEventListener('change', () => {
        sync();
        unique();
      });
  });
  sync();
  unique();
}
function engCell(c) {
  const L = callTeam(c);
  if (!L.length) return '<span class="muted">-</span>';
  return `<span class="s-eng">${L.slice(0, 2)
    .map((x) => `<span>${esc(x)}</span>`)
    .join('')}${L.length > 2 ? `<small class="sub">+${L.length - 2} more</small>` : ''}</span>`;
}
function stepForm(title, sub, F, v, okLabel, go, after) {
  openModal(
    `<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><h2>${esc(title)}</h2><p class="muted">${esc(sub)}</p><div class="grid">${F.map((f) => fieldH(f, v)).join('')}</div><div class="mact"><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn" id="svcGo">${esc(okLabel)}</button></div>`,
    'md'
  );
  if (after) after();
  $('#svcGo').onclick = () => {
    const o = readFields(F);
    if (o && go(o) !== false) {
      store();
      closeModal();
      render(true);
    }
  };
}
const who = (c) => c.id + ' · ' + c.name + (c.town ? ', ' + c.town : '');
/** book (or change) the visit: who is going, the day and the time */
export function svcBook(id, title) {
  const c = svcGet(id);
  if (!c) return;
  stepForm(
    title || (c.visit ? 'Change The Visit' : 'Book A Visit'),
    who(c),
    [...ENGF(1), { k: 'visit', l: 'Visit date', t: 'date', req: 1 }, { k: 'visitTime', l: 'Time', t: 'time' }],
    {
      fitter: c.fitter,
      fitter2: c.fitter2,
      fitter3: c.fitter3,
      fitter4: c.fitter4,
      visit: c.visit || today(),
      visitTime: c.visitTime,
    },
    c.visit ? 'Save visit' : 'Book visit',
    (o) => {
      Object.assign(c, engTidy(o));
      if (c.status == 'Open' || (c.status == 'Awaiting parts' && !c.parts)) c.status = 'Booked';
      repos.calls.changed(c);
      audit(
        'Service visit booked',
        c.id,
        fd(o.visit) + (o.visitTime ? ' ' + o.visitTime : '') + ', ' + callTeam(c).join(', ')
      );
      toast('Visit booked for ' + fd(o.visit));
    },
    engReveal
  );
}
/** waiting for parts: what is needed and when it should arrive */
export function svcParts(id) {
  const c = svcGet(id);
  if (!c) return;
  stepForm(
    'Waiting For Parts',
    who(c),
    [
      { k: 'parts', l: 'Parts needed', t: 'area', w: 'full', max: 400, req: 1 },
      { k: 'partsFrom', l: 'Ordered from', max: 60 },
      { k: 'partsDue', l: 'Expected', t: 'date' },
    ],
    { parts: c.parts, partsFrom: c.partsFrom, partsDue: c.partsDue },
    'Mark waiting for parts',
    (o) => {
      const was = c.status;
      Object.assign(c, o, { status: 'Awaiting parts' });
      repos.calls.changed(c);
      audit('Service call waiting for parts', c.id, o.parts);
      toast(c.id + ' marked awaiting parts', { action: { label: 'Undo', run: () => svcBack(id, { status: was }) } });
    }
  );
}
/** the parts are in: the call goes back to booked (or open), and the visit can be booked straight away */
export function svcPartsIn(id) {
  const c = svcGet(id);
  if (!c) return;
  c.status = c.visit && c.visit >= today() ? 'Booked' : 'Open';
  c.partsIn = today();
  repos.calls.changed(c);
  audit('Parts in for service call', c.id, c.parts || '');
  store();
  render(true);
  if (c.status == 'Open') svcBook(id, 'Parts Are In: Book The Visit');
  else toast('Parts in for ' + c.id + '. Visit still booked for ' + fd(c.visit));
}
/** finishing a call: what was done, when, any charge and sign-off. The call is not closed without this. */
export function svcComplete(id) {
  const c = svcGet(id);
  if (!c) return;
  stepForm(
    'Complete The Call',
    who(c) + (c.issue ? ' · ' + c.issue : ''),
    [
      { k: 'notes', l: 'Work carried out', t: 'area', w: 'full', req: 1 },
      { k: 'parts', l: 'Parts used', t: 'area', w: 'full', max: 400 },
      { k: 'doneAt', l: 'Date completed', t: 'date', req: 1 },
      { k: 'charge', l: 'Charge to customer (£)', t: 'number', hint: 'Leave at 0 if covered by the guarantee' },
      { k: 'signed', l: 'Customer signed off?', t: 'select', o: ['', 'Yes', 'No'] },
      { k: 'followUp', l: 'Another visit needed?', t: 'select', o: ['No', 'Yes'] },
      { k: 'followNote', l: 'What the next visit is for', w: 'full', max: 200 },
    ],
    {
      notes: c.notes,
      parts: c.parts,
      doneAt: c.doneAt || today(),
      charge: c.charge || 0,
      signed: c.signed,
      followUp: c.followUp || 'No',
      followNote: c.followNote,
    },
    'Complete call',
    (o) => {
      if (o.followUp == 'Yes' && !o.followNote) {
        fieldErr($('#f_followNote'), 'Say what the next visit is for');
        return false;
      }
      const was = { status: c.status, doneAt: c.doneAt || '' };
      Object.assign(c, o, { status: 'Complete' });
      repos.calls.changed(c);
      audit('Service call completed', c.id, o.notes);
      toast('Service call ' + c.id + ' completed', { action: { label: 'Undo', run: () => svcBack(id, was) } });
    },
    () => {
      /* "what the next visit is for" only when another visit is needed */
      const f = $('#f_followUp'),
        box = $('#f_followNote'),
        sync = () => (box.closest('.ff').hidden = f.value != 'Yes');
      f.addEventListener('change', sync);
      sync();
    }
  );
}
/** reopen a finished call (asks first) */
export function svcReopen(id) {
  const c = svcGet(id);
  if (!c) return;
  askYes('Reopen ' + c.id + '?', 'It goes back on the open list.', 'Reopen', () => {
    c.status = c.visit && c.visit >= today() ? 'Booked' : 'Open';
    c.doneAt = '';
    repos.calls.changed(c);
    audit('Service call reopened', c.id, '');
    store();
    render(true);
    toast(c.id + ' reopened');
  });
}
/* Undo on the banner: put the status (and completed date) back */
function svcBack(id, was) {
  const c = svcGet(id);
  if (!c) return;
  Object.assign(c, was);
  repos.calls.changed(c);
  audit('Service call change undone', c.id, was.status);
  store();
  render(true);
  toast('Undone');
}
/** how long a call has been open, e.g. "3 days" */
export const svcAge = (c) => {
  if (c.status == 'Complete' || !c.takenAt) return '';
  const n = Math.max(0, Math.round((new Date(today() + 'T00:00') - new Date(c.takenAt + 'T00:00')) / 864e5));
  return n == 0 ? 'Today' : n == 1 ? '1 day' : n + ' days';
};
/* the call sheet: who rang, what is wrong, who is going, what was done */
export const SVCF = () => [
  { t: 'h', l: 'The Call' },
  {
    k: 'existing',
    l: 'Existing customer?',
    t: 'select',
    o: ['Yes, we fitted it', 'No, new customer'],
    req: 1,
    w: 'full',
  },
  { k: 'takenBy', l: 'Call taken by', t: 'select', o: ['', ...staffNames().filter(Boolean)], req: 1 },
  { k: 'takenAt', l: 'Date taken', t: 'date', req: 1 },
  { k: 'takenTime', l: 'Time taken', t: 'time' },
  {
    k: 'contract',
    l: 'Contract number',
    max: 30,
    combo: 'contracts',
    hint: 'Type a number, name or town and pick the job',
  },
  { k: 'name', l: 'Customer', req: 1 },
  { k: 'phone', l: 'Phone', t: 'tel', max: 30, hint: 'Needed for a new customer' },
  { k: 'email', l: 'Email', t: 'email' },
  { k: 'address', l: 'Address', w: 'full', max: 200, hint: 'Needed for a new customer' },
  { k: 'town', l: 'Town', hint: 'Needed for a new customer' },
  { k: 'pc', l: 'Postcode', max: 10, hint: 'Puts the call on the map' },
  { t: 'h', l: 'The Problem' },
  { k: 'cat', l: 'Type of problem', t: 'select', o: ['', ...SVC_CAT], req: 1 },
  { k: 'priority', l: 'Priority', t: 'select', o: SVC_PR },
  { k: 'issue', l: 'What is wrong (in their words)', t: 'area', w: 'full', req: 1 },
  { k: 'guarantee', l: 'Under guarantee?', t: 'select', o: ['', 'Yes', 'No', 'Not sure'] },
  { t: 'h', l: 'The Visit' },
  ...ENGF(),
  /* (v19.18.31) in pairs: the day and time, arriving and leaving, then the status */
  { k: 'visit', l: 'Visit date', t: 'date' },
  { k: 'visitTime', l: 'Visit time', t: 'time' },
  { k: 'arrived', l: 'Arrived on site', t: 'time' },
  { k: 'left', l: 'Left site', t: 'time' },
  { k: 'status', l: 'Status', t: 'select', o: SVC_ST },
  { t: 'h', l: 'Work Done' },
  { k: 'notes', l: 'Work carried out', t: 'area', w: 'full' },
  { k: 'parts', l: 'Parts used or ordered', t: 'area', w: 'full', max: 400 },
  { k: 'followUp', l: 'Another visit needed?', t: 'select', o: ['', 'No', 'Yes'] },
  { k: 'followNote', l: 'What the next visit is for', max: 200 },
  { k: 'charge', l: 'Charge to customer (£)', t: 'number', hint: 'Leave at 0 if covered by the guarantee' },
  { k: 'signed', l: 'Customer signed off?', t: 'select', o: ['', 'Yes', 'No'] },
  {
    k: 'doneAt',
    l: 'Date completed',
    t: 'date',
    hint: 'Needed to close the call. It then moves to Past Tickets and stays on the contract history',
  },
];
/* ---- new service call: step by step, like a new lead ---- */
const pick = (L, keys) => L.filter((f) => keys.includes(f.k));
/* contract number box: list of contracts, and picking one fills the customer in */
function contractHelp(v) {
  const ex = $('#f_existing'),
    ct = $('#f_contract'),
    cw = ct && ct.closest('.ff'),
    sync = () => {
      const yes = /^Yes/.test(ex.value);
      if (cw) cw.hidden = !yes;
      star('contract', yes);
      ['phone', 'address', 'town'].forEach((f) => {
        star(f, !yes);
        /* "Needed for a new customer" only shows when it applies */
        const h =
          $('#f_' + f) &&
          $('#f_' + f)
            .closest('.ff')
            .querySelector('.hint');
        if (h) h.hidden = yes;
      });
    };
  if (ex) {
    ex.addEventListener('change', sync);
    sync();
  }
  if (ct)
    ct.addEventListener('change', () => {
      const x = state.contracts.find((z) => z.id == ct.value.trim());
      if (!x) return;
      [
        ['name', x.name],
        ['phone', telOf(x)],
        ['email', mailOf(x)],
        ['address', addrOf(x)],
        ['town', x.town],
        ['pc', callPostcode({}, x)],
      ].forEach(([f, val]) => {
        const e = $('#f_' + f);
        /* fill empty boxes, and boxes still holding what the last contract picked put there */
        if (e && val && (!e.value || e.value == e.dataset.auto)) e.value = e.dataset.auto = val;
      });
      v.guarantee = v.guarantee || 'Yes';
      toast('Filled in from contract ' + x.id);
    });
}
/* a * on a box that is needed only sometimes (contract for a customer we fitted; phone, address, town for a new one) */
function star(k, on) {
  const l = $('label[for=f_' + k + ']');
  if (!l) return;
  const m = l.querySelector('.rq.dyn');
  if (on && !m) l.insertAdjacentHTML('beforeend', '<span class="rq dyn" aria-hidden="true">*</span>');
  if (!on && m) m.remove();
}
/* the Check step: what we already know about this customer */
function callCheck(v) {
  const k = /^Yes/.test(v.existing || '') && state.contracts.find((x) => x.id == v.contract),
    past = state.calls.filter((c) => (k ? c.contract == k.id : c.name && c.name == v.name)).slice(0, 5),
    bal = k ? (+k.value || 0) - (+k.paid || 0) : 0,
    /* years since it was fitted (a fitting still to come is not fitted yet) */
    yrs =
      k && k.fit && k.fit <= today() ? Math.floor((Date.now() - new Date(k.fit + 'T00:00')) / (365.25 * 864e5)) : null;
  return `<div class="wz-know"><div class="wz-info">${
    k
      ? `<div><small>Contract</small><b>${esc(k.id)}</b><span>${esc([k.contractType, k.fit ? (k.fit <= today() ? 'fitted ' : 'fitting ') + fd(k.fit) : ''].filter(Boolean).join(', '))}</span></div><div><small>Guarantee</small><b>${yrs == null ? 'Not fitted yet' : yrs < 10 ? 'Likely covered' : 'Check'}</b><span>${yrs == null ? '' : yrs + ' year' + (yrs == 1 ? '' : 's') + ' since fitting'}</span></div><div><small>Balance</small><b class="${bal > 0 ? 'od' : ''}">${bal > 0 ? m0(bal) + ' owed' : 'Paid up'}</b><span>${bal > 0 ? 'Mention before booking' : ''}</span></div>`
      : '<div><small>Customer</small><b>New customer</b><span>Not one of our fitted jobs</span></div>'
  }</div><h3 class="fsec">Past Tickets (${past.length})</h3>${past.map((c) => `<div class="row"><span><b>${esc(c.id)}</b> ${esc(c.issue || '')}</span><span>${svcTag(c.status)}</span></div>`).join('') || '<p class="muted">No earlier service calls.</p>'}</div>`;
}
export function callWizard(cid, id, pre) {
  const c = id ? state.calls.find((x) => x.id == id) : null;
  if (id && !c) return;
  const k = state.contracts.find((x) => x.id == cid) || {},
    F = SVCF();
  setPhotoList(c ? (c.photos || []).filter(SAFE.img).slice() : [], drawThumbs);
  const steps = [
    {
      t: 'Customer',
      d: 'Who is calling? Pick the contract for a job we fitted.',
      f: pick(F, ['existing', 'contract', 'name', 'phone', 'email', 'address', 'town', 'pc']),
      after: contractHelp,
    },
    { t: 'Problem', d: 'What is wrong, in their words?', f: pick(F, ['cat', 'priority', 'issue']) },
    {
      t: 'Check',
      d: 'What we already know: guarantee, money owed and past visits.',
      html: callCheck,
      f: pick(F, ['guarantee', 'takenBy', 'takenAt', 'takenTime']),
    },
    {
      t: 'Visit',
      d: c ? 'Who is going, when, and the status of the call.' : 'Book the visit now, or leave it for later.',
      f: pick(
        F,
        c
          ? ['fitter', 'fitter2', 'fitter3', 'fitter4', 'visit', 'visitTime', 'arrived', 'left', 'status']
          : ['fitter', 'fitter2', 'fitter3', 'fitter4', 'visit', 'visitTime']
      ),
      after: engReveal,
    },
    ...(c
      ? [
          {
            t: 'Work Done',
            d: 'What was done, parts, and whether it is finished.',
            f: pick(F, ['notes', 'parts', 'followUp', 'followNote', 'charge', 'signed', 'doneAt']),
          },
        ]
      : []),
    {
      t: 'Photos',
      d: 'Up to ' + MAX_PHOTOS + ' photos. They print with the service report and stay on the call.',
      f: [],
      html: () =>
        `<div class="ff full"><div class="thumbs phg" id="thumbs"></div><div class="prow"><label class="btn ghost sm">Take photo<input type="file" accept="image/*" capture="environment" hidden data-onchange="addPh" data-args-change="[{&quot;$&quot;:&quot;this&quot;}]"></label><label class="btn ghost sm">Choose from gallery<input type="file" accept="image/*" multiple hidden data-onchange="addPh" data-args-change="[{&quot;$&quot;:&quot;this&quot;}]"></label></div></div>`,
      after: drawThumbs,
      photos: 1,
    },
    { t: 'Review', d: c ? 'Check and save' : 'Check and create', review: 1 },
  ];
  const at = (t) => steps.findIndex((x) => x.t == t);
  wizard({
    title: c ? 'Service Call ' + c.id : 'New Service Call ' + numNext('call'),
    saveLabel: c ? 'Save changes' : 'Create service call',
    done: c ? 'Service call saved.' : 'Service call created.',
    edit: !!c,
    v: c
      ? {
          ...c,
          existing:
            c.existing || (state.contracts.some((x) => x.id == c.contract) ? 'Yes, we fitted it' : 'No, new customer'),
        }
      : {
          name: k.name || '',
          phone: telOf(k) || '',
          email: mailOf(k) || '',
          address: addrOf(k) || '',
          town: k.town || '',
          pc: callPostcode({}, k),
          contract: k.id || '',
          priority: 'Normal',
          status: 'Open',
          takenBy: USER,
          takenAt: today(),
          takenTime: new Date().toTimeString().slice(0, 5),
          guarantee: k.id ? 'Yes' : '',
          existing: k.id ? 'Yes, we fitted it' : 'No, new customer',
          /* (v19.18.33) a call started from a day on the calendar has its visit on that day */
          ...(pre || {}),
        },
    steps,
    check: (st, v) => {
      if (st == 0) {
        if (/^Yes/.test(v.existing)) {
          const x = state.contracts.find((z) => z.id == String(v.contract || '').trim());
          /* a contract number that is no longer on the system (deleted since) says so, or the person is stuck here */
          if (!x)
            return String(v.contract || '').trim()
              ? 'Contract ' +
                  String(v.contract).trim() +
                  ' is not on the system: pick another, or choose No, new customer'
              : 'Pick the contract for this customer';
          v.contract = x.id;
        } else {
          v.contract = '';
          if (!v.phone) return 'Add a phone number for a new customer';
          if (!v.address) return 'Add the address for a new customer';
          if (!v.town) return 'Add the town for a new customer';
        }
        /* a postcode is tidied to "NR6 5DR"; one that cannot be a postcode is pointed out */
        if (v.pc) {
          const p = pcNorm(v.pc);
          if (!p) return 'That postcode does not look right (for example NR6 5DR)';
          v.pc = p;
        }
      }
      if (c && st == at('Work Done') && v.status == 'Complete' && !v.doneAt)
        return 'Enter the date the work was completed';
      return '';
    },
    save: (v) => {
      engTidy(v);
      const photos = tmp.slice();
      if (c) {
        if (v.status != 'Complete') v.doneAt = '';
        if (v.visit && v.status == 'Open') v.status = 'Booked';
        repos.calls.changed(Object.assign(c, v, { photos }));
        audit('Service call edited', c.id, v.status);
        return;
      }
      const n = { id: numNext('call'), ...v, status: v.visit ? 'Booked' : 'Open', photos };
      repos.calls.add(n, { first: true });
      celebrate('Service Call Created', [n.id, n.name].filter(Boolean).join(' - '));
      audit('Service call added', n.id, n.name);
    },
  });
}
/** a new call, or change one: the same steps either way (with Work Done when changing one) */
export function editCall(id, cid) {
  return callWizard(cid, id);
}
/** the photos a service report can include: the call's own, then the linked contract's (with their tags) */
export function callPhotos(c) {
  const k = c.contract && state.contracts.find((x) => x.id == c.contract),
    own = (c.photos || []).filter(SAFE.img).map((p, i) => ({ p, from: 'Service call', tag: 'Photo ' + (i + 1) })),
    job = k
      ? (k.photos || [])
          .filter(SAFE.img)
          .map((p, i) => ({ p, from: 'Contract ' + k.id, tag: ((k.phTags || [])[i] || 'Photo') + ' ' + (i + 1) }))
      : [];
  return [...own, ...job];
}
/* step two of a report: tick the photos to print (the call's own are ticked to start with) */
export function reportPhotos(id, mode) {
  const c = state.calls.find((x) => x.id == id);
  if (!c) return;
  const L = callPhotos(c),
    groups = [...new Set(L.map((x) => x.from))];
  openModal(
    String(html`<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><h2>Photos For The Report</h2>
    <p class="muted">Tick the photos to print with the ${mode == 'c' ? 'customer copy' : 'internal sheet'}.</p>
    ${groups.map(
      (g) =>
        html`<h3 class="fsec">${g}<button type="button" class="mini rp-all" ${raw(onClick('reportPhotosAll', g))}>Tick All</button></h3><div class="rp-g">${L.map(
          (x, i) =>
            x.from == g
              ? html`<label class="rp-ph"><input type="checkbox" class="rp-ck" data-i="${i}" data-g="${g}" ${raw(x.from == 'Service call' ? 'checked' : '')}><img src="${SAFE.img(x.p)}" alt="${x.tag}"><span>${x.tag}</span></label>`
              : ''
        )}</div>`
    )}
    <div class="mact"><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn" ${raw(onClick('reportCallGo', id, mode))}>Print Report</button></div>`),
    'md'
  );
}
/* Tick All / untick all in one group */
export function reportPhotosAll(g) {
  const B = [...document.querySelectorAll('#mbox .rp-ck')].filter((b) => b.dataset.g == g),
    on = !B.every((b) => b.checked);
  B.forEach((b) => (b.checked = on));
}
export function reportCallGo(id, mode) {
  const c = state.calls.find((x) => x.id == id);
  if (!c) return;
  const L = callPhotos(c),
    pick = [...document.querySelectorAll('#mbox .rp-ck:checked')].map((b) => L[+b.dataset.i]).filter(Boolean);
  closeModal();
  reportCall(
    id,
    mode,
    pick.map((x) => x.p)
  );
}
/** print a service report: customer copy ('c') or internal sheet ('i'). When the call (or its contract) has photos,
    the person ticks which to include first (reportPhotos); photos is that list. */
export function reportCall(id, mode, photos) {
  const c = state.calls.find((x) => x.id == id);
  if (!c) return;

  if (!mode) {
    docChoice('Service Call ' + c.id, ['reportCall', id, 'c'], ['reportCall', id, 'i']);
    return;
  }
  if (!Array.isArray(photos)) {
    if (callPhotos(c).length) return reportPhotos(id, mode);
    photos = [];
  }

  const when = c.visit ? fdl(c.visit) + (c.visitTime ? ' at ' + c.visitTime : '') : 'To be arranged',
    onsite = c.arrived ? c.arrived + (c.left ? ' to ' + c.left : '') : '';
  if (mode == 'c') {
    printDoc(
      'Service Visit Report',
      c.status == 'Complete' ? 'Work completed' : 'Visit ' + when,
      [
        ['Your contract', c.contract],
        ['Problem reported', c.issue],
        ['Type of problem', c.cat],
        ['Visit', when],
        [callTeam(c).length > 1 ? 'Engineers' : 'Engineer', callTeam(c).join(', ') || 'To be confirmed'],
        ['Work carried out', c.notes || 'To be completed on the visit'],
        ['Parts', c.parts],
        ['Another visit', c.followUp == 'Yes' ? c.followNote || 'Yes, we will be in touch to book it' : ''],
        ['Charge', +c.charge > 0 ? money(c.charge) : c.guarantee == 'Yes' ? 'Covered by your guarantee' : ''],
        ['Status', c.status],
      ],
      photos,
      {
        customer: { name: c.name, address: [c.address, c.town].filter(Boolean).join(', ') },
        kind: 'Service visit',
        ref: c.id,
        sign: true,
        thanks: 'If the problem comes back or anything else needs attention, call us and quote reference ' + c.id + '.',
      }
    );
    return;
  }
  printDoc(
    c.contract ? jobTitle(c.contract, c.name) : 'Service Call ' + c.id,
    (c.contract ? 'Service call ' + c.id + ' · ' : '') + c.name + (c.town ? ' · ' + c.town : ''),
    [
      ['Phone', c.phone],
      ['Address', [c.address, c.town].filter(Boolean).join(', ')],
      ['Contract', c.contract],
      [
        'Call taken',
        [c.takenAt ? fd(c.takenAt) : '', c.takenTime, c.takenBy ? 'by ' + c.takenBy : ''].filter(Boolean).join(' '),
      ],
      ['Type of problem', c.cat],
      ['Problem', c.issue],
      ['Under guarantee', c.guarantee],
      ['Visit', when],
      [callTeam(c).length > 1 ? 'Engineers' : 'Engineer', callTeam(c).join(', ')],
      ['On site', onsite],
      ['Work done', c.notes],
      ['Parts', c.parts],
      ['Another visit', c.followUp == 'Yes' ? c.followNote || 'Yes' : c.followUp],
      ['Charge', +c.charge > 0 ? money(c.charge) : ''],
      ['Customer signed off', c.signed],
      ['Completed', c.doneAt ? fd(c.doneAt) : ''],
    ],
    photos,
    {
      kind: 'Service sheet',
      ref: c.id,
      kpis: [
        ['Priority', c.priority],
        ['Status', c.status],
        ['Engineer', callTeam(c).join(', ') || '-'],
      ],
      sign: true,
      barcode: c.id,
    }
  );
}
/* printable list of every visit on a day, one table per engineer */
export function svcDaySheet(d) {
  d = SAFE.date(d) || today();
  const V = state.calls
    .filter((c) => c.visit == d && svcOpen(c))
    .sort((a, b) => String(a.visitTime || '99').localeCompare(String(b.visitTime || '99')));
  if (!V.length) {
    toast('No service visits booked for ' + fd(d));
    return;
  }
  const G = {};
  V.forEach((c) => {
    /* a visit with two or more engineers is on each one's sheet */
    (callTeam(c).length ? callTeam(c) : ['No engineer yet']).forEach((e) => (G[e] = G[e] || []).push(c));
  });
  printDoc('Engineer Day Sheet', fdl(d), [], [], {
    kind: 'Day sheet',
    sections: Object.entries(G).map(([e, L]) => ({
      t: e + ' (' + L.length + ' visit' + (L.length > 1 ? 's' : '') + ')',
      kpis: [],
      bars: [],
      tables: [
        {
          t: 'Visits',
          h: ['Time', 'Ref', 'Customer', 'Address', 'Phone', 'Problem', 'Priority', 'Parts'],
          r: L.map((c) => [
            c.visitTime || '-',
            c.id,
            c.name,
            [c.address, c.town].filter(Boolean).join(', '),
            c.phone || '',
            c.issue,
            c.priority,
            c.parts || '',
          ]),
        },
      ],
    })),
  });
  audit('Day sheet printed', 'Service', fd(d));
}
export function svcReport() {
  const d = R.service();
  printDoc(
    'Service Report',
    new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    [],
    [],
    { kind: 'Report', doc: 'Service report', sections: [d] }
  );
}

/* ---- the map: an outline of Norfolk with a pin per town (approximate, drawn here: nothing is looked up
   online). The pin's size is the number of calls; its colour the most pressing one. Click a pin to list
   that town's calls under the map. ---- */
const pinCol = (L) =>
  L.some((c) => svcOpen(c) && c.priority == 'Urgent')
    ? 'u'
    : L.some((c) => svcOpen(c) && !c.visit)
      ? 'o'
      : L.some(svcOpen)
        ? 'b'
        : 'd';
export function svcMap(L) {
  const U = uiState.svc,
    { towns, off } = groupByTown(L, (c) => c.town),
    sel = towns.find((t) => t.key == U.town),
    list = sel ? sel.items : [],
    /* a pin for each town with calls: bigger with more calls, the number inside */
    pinR = (n) => Math.min(26, 11 + Math.sqrt(n) * 4),
    pins = towns
      .slice()
      .reverse()
      .map((t) => {
        const n = t.items.length,
          r = pinR(n);
        return html`<g class="pin ${pinCol(t.items)} ${t.key == U.town ? 'on' : ''}" transform="translate(${t.x} ${t.y})" ${raw(onClick('svcTown', t.key))} role="button" tabindex="0" aria-label="${t.name}: ${n} call${n == 1 ? '' : 's'}"><circle class="halo" r="${r + 9}"/><circle r="${r}"/><text dy="5">${n}</text><title>${t.name}: ${n} call${n == 1 ? '' : 's'}</title></g>`;
      }),
    labels = towns.map(
      (t) => html`<text class="tl" x="${t.x}" y="${t.y + pinR(t.items.length) + 20}">${t.name}</text>`
    ),
    /* the map underneath: roads, rivers and broads, and the main towns as landmarks */
    has = new Set(towns.map((t) => t.key)),
    /* a landmark right beside a pin would only fight its label: leave it out */
    clear = (k) => {
      const [x, y] = project(TOWNS[k]);
      return towns.every((t) => Math.hypot(t.x - x, t.y - y) > 62);
    },
    marks = LANDMARKS.filter((k) => !has.has(k) && clear(k)).map((k) => {
      const [x, y] = project(TOWNS[k]);
      return html`<g class="lm"><circle cx="${x}" cy="${y}" r="3.2"/><text x="${x}" y="${y - 9}">${k.replace(/(^|[\s-])\S/g, (c) => c.toUpperCase()).replace('-Next-The-Sea', '')}</text></g>`;
    }),
    /* roads as on a road map: a darker edge under each, primary routes wider and yellow, minor ones white */
    roads = [
      ...ROADS.map((r) => html`<path class="rdc ${r.m ? 'mj' : ''}" d="${smoothPath(r.p)}"/>`),
      ...ROADS.map(
        (r) => html`<path class="rd ${r.m ? 'mj' : ''}" d="${smoothPath(r.p)}"><title>${r.n}</title></path>`
      ),
    ],
    signs = ROADS.filter((r) => r.m).map((r) => {
      const [x, y] = roadSign(r),
        w = 10 + r.n.length * 8;
      return html`<g class="rsg" transform="translate(${x} ${y})"><rect x="${-w / 2}" y="-9" width="${w}" height="18" rx="3"/><text dy="4.5">${r.n}</text></g>`;
    }),
    rivers = RIVERS.map((r) => html`<path class="rv" d="${smoothPath(r)}"/>`),
    broads = BROADS.map(([lon, lat, w, h]) => {
      const [x, y] = project([lon, lat]);
      return html`<ellipse class="br" cx="${x}" cy="${y}" rx="${w / 2}" ry="${h / 2}"/>`;
    });
  const row = (c) =>
    html`<div class="row clk-r" ${raw(rowClick('editCall', c.id))}><span><b>${c.id}</b> ${c.name}<br><span class="muted">${c.issue || ''}</span></span><span class="acts">${raw(prTag(c.priority))}${raw(svcTag(c.status))}${c.visit ? html`<span class="tag">${fd(c.visit)}</span>` : ''}</span></div>`;
  const [bx, by] = project(BASE.at),
    zoneR = Math.round(FIT_MILES * MILE),
    zx = (a) => Math.round(bx + zoneR * Math.cos(a)),
    zy = (a) => Math.round(by + zoneR * Math.sin(a));
  return String(html`<div class="smap">
    <div class="panel smap-m">
      <svg viewBox="-20 -20 ${MAP_W + 40} ${MAP_H + 40}" role="img" aria-label="Map of Norfolk and its borders with service calls by town. The shaded circle is the ${FIT_MILES}-mile area we fit in, from ${BASE.postcode}.">
        <defs><clipPath id="smLand"><path d="${landPath()}"/></clipPath><clipPath id="smView"><rect x="-20" y="-20" width="${MAP_W + 40}" height="${MAP_H + 40}" rx="14"/></clipPath></defs>
        <g clip-path="url(#smView)">
        <rect class="seabg" x="-20" y="-20" width="${MAP_W + 40}" height="${MAP_H + 40}"/>
        <path class="land out" d="${landPath()}"/>
        <circle class="zone" clip-path="url(#smLand)" cx="${bx}" cy="${by}" r="${zoneR}"/>
        <g clip-path="url(#smLand)">${rivers}${broads}${roads}${signs}</g>
        <path class="county" d="${outlinePath()}"/>
        <path class="coast" d="${landPath()}"/>
        <circle class="zone-e" cx="${bx}" cy="${by}" r="${zoneR}"/>
        <text class="zone-t" x="${zx(1.95)}" y="${zy(1.95) - 16}">${FIT_MILES} miles from ${BASE.postcode}</text>
        </g>
        <text class="sea" x="${MAP_W - 170}" y="160">North Sea</text><text class="sea mid" x="${project([0.27, 53.02])[0]}" y="${project([0.27, 53.02])[1]}">The Wash</text>
        <text class="nb" x="${project([1.05, 52.27])[0]}" y="${project([1.05, 52.27])[1]}">Suffolk</text><text class="nb" x="${project([0.02, 52.47])[0]}" y="${project([0.02, 52.47])[1]}">Cambs</text><text class="nb" x="${project([-0.01, 53.05])[0]}" y="${project([-0.01, 53.05])[1]}">Lincs</text>
        <g class="base" transform="translate(${bx} ${by})"><rect x="-7" y="-7" width="14" height="14" rx="3" transform="rotate(45)"/><title>${BASE.name}, ${BASE.postcode}</title></g>
        ${marks}${labels}${pins}
        <g class="scale" transform="translate(${MAP_W - 150} ${MAP_H - 14})"><path d="M0 0v6h${Math.round(10 * MILE)}v-6"/><text x="${Math.round(5 * MILE)}" y="-4">10 miles</text></g>
      </svg>
      <div class="smap-key"><span><i class="u"></i>Urgent</span><span><i class="o"></i>Not booked</span><span><i class="b"></i>Booked</span><span><i class="d"></i>Complete</span><span><i class="zk"></i>Our ${FIT_MILES}-mile area</span><span><i class="bk"></i>Yard (${BASE.postcode})</span><span class="muted">Drawn map: pins are placed by town</span></div>
    </div>
    <div class="panel smap-l">
      <h2><span>${sel ? sel.name : 'Towns'}</span>${sel ? html`<button class="mini" ${raw(onClick('svcTown', ''))}>All Towns</button>` : ''}</h2>
      ${
        sel
          ? list.map(row)
          : towns.length
            ? towns.map(
                (t) =>
                  html`<button type="button" class="row smap-t" ${raw(onClick('svcTown', t.key))}><span><i class="dot ${pinCol(t.items)}"></i>${t.name}</span><b>${t.items.length}</b></button>`
              )
            : html`<p class="empty">No calls to show.</p>`
      }
      ${
        off.length
          ? html`<details class="smap-off"><summary>${off.length} not on the map (town missing or not known)</summary>${off.map(row)}</details>`
          : ''
      }
    </div>
  </div>`);
}
export function svcTown(k) {
  uiState.svc.town = k || '';
  render(true);
}
