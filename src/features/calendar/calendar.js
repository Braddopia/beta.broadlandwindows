/* features/calendar/calendar: The Calendar: fittings, service visits, deliveries and holidays. */
import { onClick, onEvent, rowClick } from '../../core/actions.js';
import { jobTitle } from '../../domain/job-title.js';
import { html, raw } from '../../core/html.js';
import { siteOf } from '../../domain/customers.js';
import { askIn, closeAllModals, openModal } from '../../ui/modal.js';
import { fieldControl } from '../../ui/forms/fields.js';
import { SAFE } from '../../data/sanitize.js';
import { store } from '../../data/persistence.js';
import { toast } from '../../ui/toast.js';
import { openContract } from '../contracts/contracts.js';
import { BH, fd, isWk, iso, isoWeek, today } from '../../core/dates.js';
import { esc } from '../../core/dom.js';
import { state } from '../../data/state.js';
import { FITL, forPerson, me, staffName, staffNames } from '../../domain/people.js';
import { ATYPES } from '../../config/constants.js';
import { audit } from '../../data/audit.js';
import * as repos from '../../data/repository.js';
import { closeFpop, openFpop } from '../../ui/components/popover.js';
import { form } from '../../ui/forms/form.js';
import { need } from '../auth/session.js';
import { editDel } from '../deliveries/deliveries.js';
import { holBook } from '../holidays/holidays.js';
import { callWizard } from '../service/service.js';
import { can, canSee } from '../../domain/permissions.js';
import { holBody } from '../home/home.js';
import { emptyArt } from '../../ui/components/art.js';
import { setUI, uiState } from '../../ui/ui-state.js';
import { go, render } from '../../ui/shell/router.js';

/* ---------------- calendar ---------------- */
/* what can be shown, each with its colour; a layer only shows to accounts that may open what it lists */
export const CAL_LAYERS = [
  ['fit', 'Fittings', '#034ea2', () => true],
  ['surv', 'Surveys', '#0e7490', () => canSee('contracts') || canSee('leads')],
  ['appt', 'Appointments', '#b33a0a', () => canSee('leads')],
  ['svc', 'Service Visits', '#e08a00', () => true],
  ['del', 'Deliveries', '#7a4fd0', () => canSee('deliveries') || canSee('contracts')],
  ['fol', 'Follow-Ups', '#a3216b', () => canSee('leads')],
  ['hol', 'Holidays', '#12794c', () => true],
];
/** a contract's own colour (Contract Colour on its Details tab, v19.18) as a bar down the left of its entry */
export const ccolStyle = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? `style="box-shadow:inset 4px 0 0 ${c}"` : '');
const LAYER_ON = { fit: 1, surv: 1, appt: 1, svc: 1, del: 1, fol: 0, hol: 1 };
export const layerOn = (k) => {
  const L = uiState.cal.ly,
    x = CAL_LAYERS.find((y) => y[0] == k);
  return !!x && !!(L[k] ?? LAYER_ON[k]) && x[3]();
};
const open = (l) => !['Won', 'Lost'].includes(l.stage);
/** everything on one day, as { c: colour class, t: title, s: small print, f: action, k: kind, p: who it is for } */
export function evs(k) {
  const e = [],
    Ad = can('manage'),
    m = me(),
    mine = (x) => Ad || (m && forPerson(m, x));
  if (layerOn('fit'))
    state.contracts
      /* every fitting shows for everyone, so the calendar matches the Next Fitting card on the overview */
      .filter((c) => c.fit == k && c.stage != 'Complete')
      .forEach((c) =>
        e.push({
          c: 'fit' + (Ad || mine(c.fitter) ? '' : ' oth'),
          t: jobTitle(c.id, c.name),
          s: c.product + ' (' + (c.fitter || 'no fitter') + ')',
          f: ['calFit', c.id],
          k: 'Fitting',
          p: c.fitter,
          col: c.ccol,
        })
      );
  if (layerOn('surv')) {
    if (canSee('contracts'))
      state.contracts
        .filter((c) => c.survey == k && c.stage != 'Complete')
        .forEach((c) =>
          e.push({
            c: 'surv',
            t: 'Survey: ' + jobTitle(c.id, c.name),
            s: [c.town, c.surveyor ? 'surveyor ' + c.surveyor : 'no surveyor yet'].filter(Boolean).join(', '),
            f: ['openContract', c.id],
            k: 'Survey',
            p: c.surveyor,
          })
        );
    if (canSee('leads')) leadVisits(k, true).forEach((x) => e.push(x));
  }
  if (layerOn('appt')) leadVisits(k, false).forEach((x) => e.push(x));
  if (layerOn('svc'))
    state.calls
      .filter((c) => c.visit == k && c.status != 'Complete' && (Ad || canSee('service') || mine(c.fitter)))
      .forEach((c) =>
        e.push({
          c: 'svc',
          t:
            (c.visitTime ? c.visitTime + ' ' : '') + 'Service: ' + (c.contract ? jobTitle(c.contract, c.name) : c.name),
          s: c.issue + (c.fitter ? ' (' + c.fitter + ')' : ''),
          f: ['editCall', c.id],
          k: 'Service visit',
          p: c.fitter,
        })
      );
  if (layerOn('del')) {
    if (canSee('deliveries'))
      state.deliveries
        .filter((d) => d.due == k && d.status != 'Received')
        .forEach((d) =>
          e.push({
            c: 'del',
            t: 'Delivery in: ' + d.supplier,
            s: d.items,
            f: ['calDel', d.id],
            k: 'Delivery',
            p: '',
          })
        );
    if (canSee('contracts'))
      state.contracts
        .filter((c) => c.delDate == k && c.stage != 'Complete')
        .forEach((c) =>
          e.push({
            c: 'del',
            t: 'Delivery to site: ' + jobTitle(c.id, c.name),
            s: [c.product, c.town].filter(Boolean).join(', '),
            f: ['openContract', c.id],
            k: 'Delivery to site',
            p: c.fitter,
          })
        );
  }
  if (layerOn('fol'))
    state.leads
      .filter((l) => l.followup == k && open(l))
      .forEach((l) =>
        e.push({
          c: 'fol',
          t: 'Follow up: ' + l.name,
          s: l.next || l.product || '',
          f: ['openLead', l.id],
          k: 'Follow-up',
          p: l.owner,
        })
      );
  if (layerOn('hol') && isWk(k))
    state.hols
      .filter((h) => h.status != 'Rejected' && h.from <= k && h.to >= k && (Ad || (m && h.sid == m.id)))
      .forEach((h) => {
        const n = staffName(h.sid);
        e.push({
          c: 'hol' + (h.status == 'Pending' ? ' pd' : ''),
          t: n.split(' ')[0] + (h.half ? (h.half == 'pm' ? ' off (pm)' : ' off (am)') : ' off'),
          s: n + (h.half ? ' half day off' : ' on holiday') + (h.status == 'Pending' ? ' (pending)' : ''),
          f: ['holEdit', h.id],
          k: 'Holiday',
          p: n,
        });
      });
  /* one person's diary: only what is theirs */
  const who = uiState.cal.who && state.staff.find((x) => x.id == uiState.cal.who);
  return who ? e.filter((x) => forPerson(who, x.p)) : e;
}
/* a lead's visits on a day: the main appointment and any others in its list; surveys (any visit with "survey" in
   its type) or the rest */
function leadVisits(k, surveys) {
  const out = [];
  state.leads.filter(open).forEach((l) => {
    const V = [
      { ty: l.apptType, d: l.apptDate, tm: l.apptTime, w: l.apptWith, st: l.apptStatus },
      ...(Array.isArray(l.appts) ? l.appts : []),
    ];
    const seen = new Set();
    V.filter((a) => {
      if (!a || a.d != k || /cancel/i.test(a.st || '') || /survey/i.test(a.ty || 'Home survey') != surveys)
        return false;
      const key = [a.d, a.tm, a.ty].join('|');
      return !seen.has(key) && seen.add(key);
    }).forEach((a) =>
      out.push({
        c: surveys ? 'surv' : 'appt',
        t: (a.tm ? a.tm + ' ' : '') + (a.ty || 'Visit') + ': ' + l.name,
        s: [l.town, a.w ? 'with ' + a.w : ''].filter(Boolean).join(', '),
        f: ['openLead', l.id],
        k: surveys ? 'Survey' : 'Appointment',
        p: a.w,
      })
    );
  });
  return out;
}
export const evA = (x) => onClick(...x.f);
/** a fitting on the calendar: open the contract, or (for accounts without contracts) show the job in a pop-up */
export function calFit(id) {
  if (canSee('contracts')) return openContract(id);
  const c = state.contracts.find((x) => x.id == id);
  if (!c) return;
  openModal(
    html`<h2>${jobTitle(c.id, c.name)}</h2>
      <dl class="cal-job">
        <dt>Fitting</dt><dd>${fd(c.fit)}</dd>
        <dt>Job</dt><dd>${c.product || '-'}</dd>
        <dt>Where</dt><dd>${siteOf(c) || c.town || '-'}</dd>
        <dt>Fitting Team</dt><dd>${c.fitter || 'Not set'}</dd>
      </dl>
      <div class="mact"><button class="btn" data-act="closeModal">Close</button></div>`,
    'sm'
  );
}
/** a delivery on the calendar: its details in a pop-up, with the way on to the Deliveries page (never straight there) */
export function calDel(id) {
  const d = state.deliveries.find((x) => x.id == id);
  if (!d) return;
  openModal(
    html`<h2>Delivery: ${d.supplier}</h2>
      <dl class="cal-job">
        <dt>Due</dt><dd>${fd(d.due)}</dd>
        <dt>What Is Coming</dt><dd>${d.items || '-'}</dd>
        ${d.contract ? html`<dt>Job</dt><dd>${d.contract}</dd>` : ''}
        <dt>Status</dt><dd>${d.status || 'Due'}</dd>
      </dl>
      <div class="mact"><button class="btn ghost" data-act="closeModal">Close</button>${canSee('deliveries') ? html`<button class="btn" ${raw(onClick('calToPage', 'deliveries'))}>Continue To Deliveries</button>` : ''}</div>`,
    'sm'
  );
}
/** from a calendar pop-up, on to the page it belongs to */
export function calToPage(v) {
  closeAllModals();
  go(v);
}
/** (v19.18.33, the owner's request) click a day on the calendar: a small menu where you clicked, to make something on
    that day (each form opens with the date filled in), or to see the day */
export function calNew(k, el) {
  if (!k) return;
  const L = [
      ['calNewHol', 'Holiday', 'Book time off'],
      ...(canSee('deliveries') ? [['calNewDel', 'Delivery', 'A delivery due this day']] : []),
      ...(canSee('service') ? [['calNewSvc', 'Service Visit', 'A new service call, visit booked']] : []),
      ...(canSee('leads') ? [['calNewAppt', 'Appointment', 'A visit or call for a lead']] : []),
      ...(can('manage') && canSee('contracts') ? [['calNewFit', 'Fitting', 'Set a contract to fit this day']] : []),
    ],
    when = new Date(k + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  openFpop(
    el || document.querySelector('#main .cm'),
    String(
      html`<div class="pm cal-new" role="menu"><p class="pm-h">Add On ${when}</p>${L.map(
        ([fn, t, d]) =>
          html`<button type="button" class="pm-i" role="menuitem" ${raw(onClick(fn, k))}><b>${t}</b><small>${d}</small></button>`
      )}<button type="button" class="pm-i pm-day" role="menuitem" ${raw(onClick('calNewDay', k))}><b>See The Day</b><small>Everything on it</small></button></div>`
    )
  );
}
export function calNewDay(k) {
  closeFpop();
  setUI('cal.sd', k);
  /* (v19.18.36, the owner's request) the day's details are under the calendar: bring them into view */
  const d = document.querySelector('#main .cal-day');
  if (d)
    d.scrollIntoView({
      block: 'start',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
}
/* (v19.18.36, the owner's rule) a holiday booked from the calendar is always your own: the name is locked */
export function calNewHol(k) {
  closeFpop();
  holBook('', k, true);
}
export function calNewDel(k) {
  closeFpop();
  editDel(null, '', '', k);
}
export function calNewSvc(k) {
  closeFpop();
  callWizard('', null, { visit: k });
}
/** an appointment for an open lead on that day: the lead, what kind, the time and who goes */
export function calNewAppt(k) {
  closeFpop();
  if (!canSee('leads')) return toast('Booking appointments needs access to Leads');
  const L = state.leads.filter(open);
  if (!L.length) return toast('There are no open leads to book a visit for');
  const F = [
    {
      k: 'lead',
      l: 'Lead',
      t: 'select',
      o: [['', '-'], ...L.map((l) => [l.id, l.id + ' · ' + l.name])],
      req: 1,
      w: 'full',
    },
    { k: 'ty', l: 'What', t: 'select', o: ATYPES, req: 1 },
    { k: 'd', l: 'Date', t: 'date', req: 1 },
    { k: 'tm', l: 'Time', t: 'time' },
    { k: 'w', l: 'With', t: 'select', o: ['', ...staffNames().filter(Boolean)] },
  ];
  form('New Appointment', F, { d: k, ty: ATYPES[0] }, (o) => {
    const l = state.leads.find((x) => x.id == o.lead);
    if (!l) return false;
    l.appts = Array.isArray(l.appts) ? l.appts : [];
    l.appts.push({ ty: o.ty, d: o.d, tm: o.tm, w: o.w });
    repos.leads.changed(l);
    audit('Appointment booked', l.id + ' ' + l.name, o.ty + ' ' + o.d + (o.tm ? ' ' + o.tm : ''));
  });
}
/** a fitting: pick the contract (and the fitter); its fit date becomes that day */
export function calNewFit(k) {
  closeFpop();
  if (!need('manage', 'Booking fittings')) return;
  const C = state.contracts.filter((c) => c.stage != 'Complete');
  if (!C.length) return toast('There are no open contracts to fit');
  const F = [
    {
      k: 'cid',
      l: 'Contract',
      t: 'select',
      o: [['', '-'], ...C.map((c) => [c.id, jobTitle(c.id, c.name)])],
      req: 1,
      w: 'full',
    },
    { k: 'fit', l: 'Fit date', t: 'date', req: 1 },
    { k: 'fitter', l: 'Fitter', t: 'select', o: ['', ...FITL()] },
  ];
  form('Book A Fitting', F, { fit: k }, (o) => {
    const c = state.contracts.find((x) => x.id == o.cid);
    if (!c) return false;
    c.fit = o.fit;
    if (o.fitter) c.fitter = o.fitter;
    repos.contracts.changed(c);
    audit('Fitting booked', jobTitle(c.id, c.name), o.fit + (o.fitter ? ' · ' + o.fitter : ''));
  });
}
export function calCells(days, full) {
  const td = today();
  return days
    .map(({ k, d, out }) => {
      const e = evs(k),
        bh = BH[k],
        sh = full ? e : e.slice(0, 3);
      /* (v19.18.33, the owner's request) clicking a day offers what can be made on it */
      return `<div class="dc2 ${out ? 'out' : ''} ${k == td ? 'today' : ''} ${k == uiState.cal.sd ? 'sel' : ''} ${isWk(k) ? '' : 'we'} ${bh ? 'bh' : ''}" data-act="calNew" data-args="${esc(JSON.stringify([k, { $: 'this' }]))}" title="Add something on ${esc(fd(k))}"><span class="dn">${d}</span>${bh ? `<span class="more">${esc(bh)}</span>` : ''}<div class="evs">${sh.map((x) => `<span class="ce ${x.c}" ${ccolStyle(x.col)} title="${esc(x.s)}" ${onClick(...x.f)}>${esc(x.t)}</span>`).join('')}${!full && e.length > 3 ? `<span class="more">+${e.length - 3} more</span>` : ''}</div></div>`;
    })
    .join('');
}
export const dRange = (s, n) => {
  const a = [];
  for (let i = 0; i < n; i++) {
    const x = new Date(s);
    x.setDate(x.getDate() + i);
    a.push({ k: iso(x), d: x.getDate(), out: false, x });
  }
  return a;
};
export function calMine() {
  const m = me();
  if (!m)
    return '<div class="panel" style="margin-top:1rem"><p class="empty">Your name is not in the staff list yet.</p></div>';
  const td = today(),
    J = state.contracts
      .filter((c) => c.fit && c.fit >= td && c.stage != 'Complete' && forPerson(m, c.fitter))
      .sort((a, b) => a.fit.localeCompare(b.fit));
  return `<div class="two" style="margin-top:1rem"><div class="panel"><h2><span>My Holiday</span><span class="acts"><button class="btn sm" data-act="bookMine">Book Holiday</button></span></h2>${holBody(m)}</div>
  <div class="panel"><h2>My Jobs</h2>${J.map((c) => `<div class="row clk-r" ${rowClick('calFit', c.id)}><span><b>${fd(c.fit)}</b> ${esc(jobTitle(c.id, c.name))}<br><span class="muted">${esc(c.product)}, ${esc(c.town || '')}</span></span></div>`).join('') || emptyArt('done', 'No fittings booked for you.')}</div></div>`;
}
/** (v19.18.30, the owner's request) the month fills the screen to the bottom, like the Deliveries calendar: the weeks
    share the height left on screen (never less than 5.5rem a week, and a busy day can still grow). The rest of the
    page (holidays, jobs, My Notes) is below, a scroll away. Phones and the Week and Agenda views are left as they are. */
export function calScreenFit() {
  const m = document.querySelector('#main'),
    g = m && m.querySelector('.cm:not(.wk)');
  if (!g) return;
  g.style.removeProperty('--calrow');
  if (innerWidth < 900) return;
  let top = 0;
  for (let e = g; e && e != m; e = e.offsetParent) top += e.offsetTop;
  if (!m.contains(g.offsetParent) && g.offsetParent != m) top -= m.offsetTop;
  const side = document.querySelector('.side'),
    mr = m.getBoundingClientRect(),
    bottom = Math.min(side ? side.getBoundingClientRect().bottom : mr.bottom, mr.bottom),
    head = (g.querySelector('.dh') || {}).offsetHeight || 0,
    weeks = Math.max(1, Math.round(g.querySelectorAll('.dc2').length / 7)),
    room = bottom - (mr.top + top) - head - 2,
    min = 5.5 * parseFloat(getComputedStyle(document.documentElement).fontSize);
  g.style.setProperty('--calrow', Math.max(min, Math.floor(room / weeks)) + 'px');
}
/** start-up step (run once by main.js): fit the month again when the window changes size */
export function watchCalSize() {
  let t = 0;
  addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(() => document.body.dataset.view == 'fitting' && calScreenFit(), 100);
  });
}
export function vCalendar() {
  const n = new Date(),
    C = uiState.cal,
    M = C.m,
    o = C.o,
    WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="dh">${d}</div>`).join('');
  let title, grid;
  if (M == 'month') {
    const b = new Date(n.getFullYear(), n.getMonth() + o, 1),
      off = (b.getDay() + 6) % 7,
      dim = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate(),
      wks = Math.ceil((off + dim) / 7),
      days = dRange(new Date(b.getFullYear(), b.getMonth(), 1 - off), wks * 7).map((x) => ({
        ...x,
        out: x.x.getMonth() != b.getMonth(),
      }));
    title = b.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    grid = `<div class="cm wn"><div class="dh wkh">Wk</div>${WD}${weeks(days, false)}</div>`;
  } else if (M == 'week') {
    const t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + o * 7),
      st = new Date(t.getFullYear(), t.getMonth(), t.getDate() - ((t.getDay() + 6) % 7));
    title =
      'Week ' +
      isoWeek(st) +
      ' · ' +
      st.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    grid = `<div class="cm wk wn"><div class="dh wkh">Wk</div>${WD}${weeks(dRange(st, 7), true)}</div>`;
  } else {
    const st = new Date(n.getFullYear(), n.getMonth(), n.getDate() + o * 28),
      days = dRange(st, 28).filter((x) => evs(x.k).length || BH[x.k]);
    /* a heading each time the week changes */
    days.forEach((x, i) => (x.wk = !i || isoWeek(x.k) != isoWeek(days[i - 1].k) ? isoWeek(x.k) : 0));
    title =
      st.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) +
      ' to ' +
      new Date(st.getFullYear(), st.getMonth(), st.getDate() + 27).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    grid = `<div class="panel"><div class="ag">${
      days
        .map(
          (x) =>
            `${x.wk ? `<p class="ag-wk">Week ${x.wk}</p>` : ''}<b>${new Date(x.k + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</b><div>${BH[x.k] ? `<span class="tag y">${esc(BH[x.k])}</span>` : ''}${evs(
              x.k
            )
              .map(
                (e) =>
                  `<span class="ce ${e.c}" ${ccolStyle(e.col)} ${evA(e)}>${esc(e.t)} <span class="muted">${esc(e.s || '')}</span></span>`
              )
              .join('')}</div>`
        )
        .join('') || '<p class="empty">Nothing scheduled in this period.</p>'
    }</div></div>`;
  }
  const fits = state.contracts.filter((c) => c.fit && c.stage != 'Complete').sort((a, b) => a.fit.localeCompare(b.fit)),
    un = state.contracts.filter((c) => !c.fit && c.stage != 'Complete'),
    sd = C.sd;
  const day = sd
    ? `<div class="panel cal-day" style="margin-top:1rem"><h2><span>${new Date(sd + 'T00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span><span class="acts"><button class="mini pri" ${onClick('holBook', '', sd, true)}>Book Holiday</button><button class="mini" ${onClick('setUI', 'cal.sd', null)}>Close</button></span></h2>${BH[sd] ? `<span class="tag y">${esc(BH[sd])}</span>` : ''}${
        evs(sd)
          .map(
            (e) =>
              `<div class="row"><span><span class="tag">${e.k}</span> <b>${esc(e.t)}</b><br><span class="muted">${esc(e.s || '')}</span></span><button class="mini" ${evA(e)}>Open</button></div>`
          )
          .join('') || '<p class="empty">Nothing scheduled.</p>'
      }</div>`
    : '';
  return `<div class="head"><div><h1>${can('manage') ? 'Calendar' : 'My Calendar'}</h1>${can('manage') ? '' : '<span class="muted">Your holidays and your jobs</span>'}</div><div class="tools">${can('manage') ? '' : '<button class="btn" data-act="bookMine">Book Holiday</button>'}<div class="seg">${[
    ['month', 'Month'],
    ['week', 'Week'],
    ['agenda', 'Agenda'],
  ]
    .map(([k, t]) => `<button class="${M == k ? 'on' : ''}" ${onClick('calMode', k)}>${t}</button>`)
    .join(
      ''
    )}</div><button class="btn ghost" aria-label="Previous" ${onClick('setUI', 'cal.o', o - 1)}>&lsaquo;</button><button class="btn ghost" ${onClick('setUI', 'cal.o', 0)}>Today</button><button class="btn ghost" aria-label="Next" ${onClick('setUI', 'cal.o', o + 1)}>&rsaquo;</button></div></div>
  <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:.6rem;margin-bottom:.6rem;align-items:center"><h2 style="margin:0">${esc(title)}</h2><div class="cal-f">${can('manage') ? `<label class="cal-who"><span>Person</span><select aria-label="Show one person's diary" ${onEvent('onchange', 'setUI', 'cal.who', 'this.value')}><option value="">Everyone</option>${state.staff.map((x) => `<option value="${esc(x.id)}" ${uiState.cal.who == x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}</div></div>${layerBar()}${grid}${day}
  ${
    can('manage')
      ? html`<div class="two" style="margin-top:1rem"><div class="panel"><h2>Upcoming Fittings</h2>${fits.length ? fits.map((c) => html`<div class="row"><span><b>${fd(c.fit)}</b> ${jobTitle(c.id, c.name)}<br><span class="muted">${c.product}, ${c.town} (${c.fitter || 'no fitter'})</span></span><button class="mini pri" ${raw(onClick('markFit', c.id))}>Mark Fitted</button></div>`) : raw('<p class="empty">No fittings booked.</p>')}</div>
  <div class="panel"><h2>Needs A Fit Date</h2>${un.length ? un.map((c) => html`<div class="row"><span><b>${jobTitle(c.id, c.name)}</b><br><span class="muted">${c.product}</span></span><button class="mini" ${raw(onClick('editContract', c.id))}>Set Date</button></div>`) : raw('<p class="empty">Everything has a date.</p>')}</div></div>`
      : calMine()
  }
  ${calNotesH()}`;
}
/* ---- My Notes: a note pad at the bottom of the calendar, private to whoever is signed in. It saves as you type
   (a "Saved" tick shows straight away) and stays until it is cleared or changed. ---- */
const noteOf = () => (state.calNotes || {})[USER] || { t: '', at: 0 };
function calNotesH() {
  const n = noteOf(),
    when = n.at
      ? 'Saved ' +
        new Date(n.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
      : 'Only you can see these';
  return String(html`<div class="panel cal-notes"><h2><span>My Notes</span><span class="acts"><span class="cn-st nocap" id="calNoteSt">${when}</span><button class="mini" ${raw(onClick('calNoteClear'))} ${raw(n.t ? '' : 'disabled')}>Clear</button></span></h2>
    <div class="cn-box" data-oninput="calNoteType" data-args-input="[{&quot;$&quot;:&quot;event&quot;}]">${raw(fieldControl({ k: 'calnote', t: 'area', max: 4000 }, n.t, { id: 'calNote', rows: 12, ariaLabel: 'My notes' }))}</div></div>`);
}
let noteT = 0;
/** typing in My Notes: saved half a second after the last key, with the time shown beside the heading */
export function calNoteType(e) {
  const el = e && e.target;
  if (!el || el.id != 'calNote') return;
  const st = document.getElementById('calNoteSt');
  if (st) {
    st.textContent = 'Saving...';
    st.classList.remove('ok');
  }
  clearTimeout(noteT);
  noteT = setTimeout(() => {
    state.calNotes = state.calNotes || {};
    const t = SAFE.text(el.value, 4000);
    state.calNotes[USER] = { t, at: Date.now() };
    store();
    const s2 = document.getElementById('calNoteSt');
    if (s2) {
      s2.textContent = 'Saved';
      s2.classList.add('ok');
    }
    const c = document.querySelector('.cal-notes .mini');
    if (c) c.disabled = !t;
  }, 500);
}
/** empty My Notes (after asking), with Undo on the banner */
export function calNoteClear() {
  const was = noteOf();
  if (!was.t) return;
  askIn('Clear your notes?', 'Everything in My Notes is removed.', 'Clear Notes', () => {
    state.calNotes = state.calNotes || {};
    state.calNotes[USER] = { t: '', at: Date.now() };
    store();
    render();
    toast('Notes cleared', {
      action: {
        label: 'Undo',
        run: () => {
          state.calNotes[USER] = was;
          store();
          render();
        },
      },
    });
  });
}
/* the layers in the order of the menu on the left: Leads (surveys, appointments, follow-ups), Contracts
   (fittings), Deliveries, Service Calls, Holiday Planner */
const NAV_ORDER = ['surv', 'appt', 'fol', 'fit', 'del', 'svc', 'hol'];
/* the layer buttons: hidden ones at the start, the ones showing to the right, each group in menu order */
function layerBar() {
  const L = NAV_ORDER.map((k) => CAL_LAYERS.find((x) => x[0] == k)).filter((x) => x && x[3]()),
    btn = ([k, t, c]) =>
      `<button class="lay ${layerOn(k) ? 'on' : ''}" data-ly="${k}" style="--lc:${c}" aria-pressed="${layerOn(k) ? 'true' : 'false'}" title="${layerOn(k) ? 'Showing: click to hide' : 'Hidden: click to show'}" ${onClick('calLayer', k)}><span class="lck" aria-hidden="true"></span>${t}</button>`,
    off = L.filter((x) => !layerOn(x[0])),
    on = L.filter((x) => layerOn(x[0]));
  return `<div class="lays-bar">${off.length ? `<span class="lays-l">Hidden</span><div class="lays lays-off">${off.map(btn).join('')}</div>` : ''}<span class="lays-l lays-r">Showing</span><div class="lays lays-on">${on.map(btn).join('')}</div></div>`;
}
/** turn one kind of event on or off; the button glides to its new place (hidden ones to the start, shown to the right) */
export function calLayer(k) {
  const before = {};
  document.querySelectorAll('#main .lay[data-ly]').forEach((b) => (before[b.dataset.ly] = b.getBoundingClientRect()));
  uiState.cal.ly[k] = layerOn(k) ? 0 : 1;
  render();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('#main .lay[data-ly]').forEach((b) => {
    const a = before[b.dataset.ly];
    if (!a || !b.animate) return;
    const r = b.getBoundingClientRect(),
      dx = a.left - r.left,
      dy = a.top - r.top;
    if (!dx && !dy) return;
    /* a smooth glide to its new place (slow in, slow out), the moved button a touch lifted on the way */
    const moved = b.dataset.ly == k;
    b.animate(
      [
        { transform: `translate(${dx}px,${dy}px)`, zIndex: moved ? 2 : 0 },
        moved
          ? { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 3}px) scale(1.04)`, offset: 0.55, zIndex: 2 }
          : { transform: `translate(${dx * 0.45}px,${dy * 0.45}px)`, offset: 0.55 },
        { transform: 'none', zIndex: moved ? 2 : 0 },
      ],
      { duration: moved ? 340 : 280, easing: 'cubic-bezier(.25,.8,.25,1)' }
    );
  });
}
/* the month and week grids: a week number at the start of each row */
function weeks(days, full) {
  let h = '';
  for (let i = 0; i < days.length; i += 7)
    h +=
      `<div class="wkn" title="Week ${isoWeek(days[i].k)}">${isoWeek(days[i].k)}</div>` +
      calCells(days.slice(i, i + 7), full);
  return h;
}
export function calMode(k) {
  uiState.cal.o = 0;
  setUI('cal.m', k);
}
