/* ui/shell/router: The pages, the side menu and drawing the current page. */
import { stockMatch } from '../../domain/stock-search.js';
import { emit } from '../../core/events.js';
import { nlq } from '../../features/search/questions.js';
import { factsFor } from '../../features/search/facts.js';
import { siteKnows } from '../../features/search/site-index.js';
import { vBars } from '../../features/bars/bars.js';
import { tagFit, vTags } from '../../features/tags/tags.js';
import { ROLES } from '../../config/roles.js';
import { markExact } from '../../features/search/exact-rows.js';
import { previewNotice } from '../../features/records/preview-notice.js';
import { onClick } from '../../core/actions.js';
import { $, $$, esc } from '../../core/dom.js';
import { initials } from '../../core/format.js';
import { ICONS, svg } from '../../core/icons.js';
import { state } from '../../data/state.js';
import { me } from '../../domain/people.js';
import { products } from '../../domain/stock.js';
import { vAdmin } from '../../features/admin/admin.js';
import { ROLE } from '../../data/session.js';
import { can, canSee } from '../../domain/permissions.js';
import { HOME, setPendView, swRole } from '../../features/auth/session.js';
import { calScreenFit, vCalendar } from '../../features/calendar/calendar.js';
import { vContacts } from '../../features/contacts/contacts.js';
import { vContracts } from '../../features/contracts/contracts.js';
import { vDeliveries, delCalFit } from '../../features/deliveries/deliveries.js';
import { loadMan, vFiles } from '../../features/files/files.js';
import { vFinance } from '../../features/finance/finance.js';
import { vHolidays } from '../../features/holidays/holidays.js';
import { vHome } from '../../features/home/home.js';
import { vLeads } from '../../features/leads/leads.js';
import { liveAfter, vLive } from '../../features/live-boards/live-boards.js';
import { avColour, msgUnread, msnAfter, vMessages } from '../../features/messages/messages.js';
import { ncCount, ncDraw } from '../../features/notifications/notifications.js';
import { vReports } from '../../features/reports/reports.js';
import { sbSync, srchMatch, srchText } from '../../features/search/search.js';
import { vService } from '../../features/service/service.js';
import { svcMapMount } from '../../features/service/service-map.js';
import { vCutting } from '../../features/cutting/cutting.js';
import { tabTour } from '../../features/tour/tour.js';
import { vSettings } from '../../features/settings/settings.js';
import { vStaff } from '../../features/staff/staff.js';
import { vStock } from '../../features/stock/stock.js';
import { vSuppliers } from '../../features/suppliers/suppliers.js';
import { countUp } from '../components/kpi.js';
import { closeFpop } from '../components/popover.js';
import { morph } from '../morph.js';
import { holWaiting } from '../components/tags.js';
import { askIn } from '../modal.js';

/* the search text typed in the top bar */
export function setQuery(v) {
  q = v;
}
export function setView(v) {
  view = v;
}
/** (v19.18.83) a link straight to a page, `./?open=stock`: the desktop app's shortcuts (right-click its icon) use it.
    The address is tidied afterwards so a reload does not keep jumping back there. */
export function openFromLink() {
  const v = new URLSearchParams(location.search).get('open');
  if (!v) return;
  try {
    history.replaceState(history.state, '', location.pathname + location.hash);
  } catch (e) {
    /* opened from a file: the address stays as it is */
  }
  if (VIEWS[v] && canSee(v) && (v != 'admin' || can('manage'))) view = v;
}
/* ---- views: key -> title, page function, optional after-render hook ---- */
export const VIEWS = {
  home: { t: 'Overview', fn: vHome },
  messages: { t: 'Messages', fn: vMessages, after: msnAfter },
  live: { t: 'Floor Boards', fn: vLive, after: liveAfter },
  deliveries: { t: 'Deliveries', fn: vDeliveries, after: delCalFit },
  suppliers: { t: 'Suppliers', fn: vSuppliers },
  leads: { t: 'Leads', fn: vLeads },
  contracts: { t: 'Contracts', fn: vContracts },
  fitting: { t: 'Calendar', fn: vCalendar, after: calScreenFit },
  service: { t: 'Service Calls', fn: vService, after: svcMapMount },
  cutting: { t: 'Panel Optimiser', fn: vCutting },
  bars: { t: 'Cutting Optimiser', fn: vBars },
  tags: { t: 'Job Stock Tags', fn: vTags, after: tagFit },
  stock: { t: 'Inventory', fn: vStock },
  contacts: { t: 'Contact Book', fn: vContacts },
  staff: { t: 'Staff', fn: vStaff },
  holidays: { t: 'Holiday Planner', fn: vHolidays },
  reports: { t: 'Reports', fn: vReports },
  downloads: { t: 'Files', fn: vFiles, after: loadMan },
  finance: { t: 'Finance', fn: vFinance },
  admin: { t: 'Admin Console', fn: vAdmin },
  settings: { t: 'Settings', fn: vSettings },
};
export const NG = [
  ['Workspace', ['home', 'messages', 'fitting']],
  ['Sales', ['contacts', 'leads', 'contracts', 'service']],
  ['Operations', ['live', 'deliveries']],
  ['Stock', ['stock', 'suppliers']],
  ['Processing', ['cutting', 'bars', 'tags']],
  ['Insights', ['downloads']],
  /* (v19.18.83, the owner's request: the admin pages were spread over People, Insights and Admin) every page only an
     administrator has, together, the Admin Console first; Reports joins them, Files stays in Insights for everyone
     (Reports is administrators only, so a Standard user's menu is as before) */
  ['Admin', ['admin', 'finance', 'reports', 'staff', 'holidays']],
  ['You', ['settings']],
];
/* (v19.18.83) what each page is for, shown when the mouse rests on it in the side menu */
const NAV_TIP = {
  home: 'Your day at a glance: numbers, holiday and what is coming up',
  messages: 'Chats with the team',
  fitting: 'Fittings, service visits, deliveries and holidays',
  contacts: 'Customers, suppliers and sub-contractors',
  leads: 'Enquiries, from first call to won',
  contracts: 'Jobs from deposit to invoice',
  service: 'Call-outs and repairs after fitting',
  live: 'Big boards for the shop-floor TV',
  deliveries: 'What is due in, and checking it off',
  stock: 'Products, stock in and out, requests and stock takes',
  suppliers: 'Companies we buy from',
  cutting: 'Plan cuts from sheets and boards',
  bars: 'Plan cuts from full-length bars',
  tags: 'Print job tags for stock kept for a job',
  reports: 'Printed reports on sales, contracts, service and stock',
  downloads: 'Brochures and files to send customers',
  admin: 'Approvals, health checks and who changed what',
  finance: 'Money owed to us, bills and payroll',
  staff: 'The team, their roles and details',
  holidays: 'Who is off, and holiday requests',
  settings: 'Your details, this computer, and company set-up',
};
/* the logo in the side menu goes back to the first page */
export function goHome() {
  go(HOME());
}
export let view = '',
  q = '',
  lastView = '';
/* render() opens the right first page for the account */

/* page filter: same matching as the top-bar search (19-search.js), so phone lists and spacing differences match too */
/* A question the search box understands filters a list page the same way it is answered:
     "jobs in norwich", "overdue deliveries", and on its own page just "balance outstanding" or "urgent".
   A question about something else ("stock value" typed on Contracts) leaves the page as it is, so a list
   never goes empty just because the words are not in its rows. Worked out once per draw. */
const PAGE_KIND = { leads: 'lead', contracts: 'con', service: 'call', deliveries: 'del', stock: 'stock' },
  PAGE_ROWS = {
    leads: () => state.leads,
    contracts: () => state.contracts,
    service: () => state.calls,
    deliveries: () => state.deliveries,
    contacts: () => state.contacts,
    staff: () => state.staff,
    stock: () => state.items,
  };
let hitFn = null,
  hitFor = '';
function pageHit() {
  /* (v19.18.81) stock is matched the way the office talks: sizes, codes, colour names, inside and outside */
  const plain = (o) => (view == 'stock' && o.item ? stockMatch(o, q, srchText(o)) : srchMatch(srchText(o), q)),
    asSet = (N) => {
      const S = new Set(N.L),
        ids = new Set(N.L.map((r) => r.pid).filter(Boolean));
      return (o) => S.has(o) || (!!o.pid && ids.has(o.pid));
    };
  let N = null,
    D = null,
    rows = null;
  try {
    N = nlq(q);
    if (N && N.n && N.E.v == view) return asSet(N);
    rows = PAGE_ROWS[view] ? PAGE_ROWS[view]() : null;
    if (!rows || rows.some(plain)) return plain;
    D = PAGE_KIND[view] ? nlq(q, PAGE_KIND[view]) : null;
    if (D && D.n && D.E.v == view) return asSet(D);
    if ((N && N.n) || factsFor(q).length || siteKnows(q)) return () => true;
  } catch (e) {
    /* anything going wrong here falls back to plain matching */
  }
  return plain;
}
export const hit = (o) => {
  if (!q) return true;
  const k = view + '|' + q;
  if (hitFor != k || !hitFn) {
    hitFor = k;
    hitFn = pageHit();
  }
  return hitFn(o);
};
export function badges() {
  return {
    messages: msgUnread(),
    leads: state.leads.filter((l) => !['Won', 'Lost'].includes(l.stage)).length,
    service: state.calls.filter((c) => c.status != 'Complete').length,
    fitting: can('manage') ? state.contracts.filter((c) => c.fit && c.stage != 'Complete').length : 0,
    stock: state.items.filter((r) => r.type == 'request' && r.reqStatus == 'Pending').length,
    staff: can('manage') ? state.hols.filter(holWaiting).length : 0,
    holidays: can('manage') ? state.hols.filter(holWaiting).length : 0,
  };
}
/* pages that sit under another in the side menu, always shown, a step in (v19.17.4): a service call is nearly always
   for a contract we fitted */
const NAV_SUB = { service: 'contracts' };
/* (v19.18.12) side-menu groups that fold away under their heading, like a drop-down: closed until opened, remembered
   in this browser, and opened by itself when one of its pages is shown */
const NAV_FOLD = ['Processing'];
const foldKey = (g) => 'bb_nav_open_' + g.toLowerCase();
function foldOpen(g) {
  try {
    return localStorage.getItem(foldKey(g)) == '1';
  } catch (e) {
    return false;
  }
}
function setFoldOpen(g, on) {
  try {
    localStorage.setItem(foldKey(g), on ? '1' : '0');
  } catch (e) {
    /* private window: the group simply starts closed next time */
  }
}
/** open or close a folding side-menu group (the Processing heading) */
export function navFold(g) {
  if (!NAV_FOLD.includes(g)) return;
  const on = !foldOpen(g);
  setFoldOpen(g, on);
  const h = document.querySelector(`.nlf[data-g="${g}"]`);
  if (!h) return;
  h.classList.toggle('open', on);
  h.setAttribute('aria-expanded', on ? 'true' : 'false');
  const box = h.nextElementSibling;
  if (box) {
    box.classList.toggle('open', on);
    box.querySelectorAll('.nav').forEach((b) => (b.tabIndex = on ? 0 : -1));
  }
}
export function navHtml(b) {
  let n = 0;
  return NG.map(([g, keys]) => {
    const ks = keys.filter((k) => canSee(k) && (k != 'admin' || can('manage')));
    if (!ks.length) return '';
    const items = ks
      .map(
        (k) =>
          `<button class="nav ${k == view ? 'on' : ''} ${NAV_SUB[k] && ks.includes(NAV_SUB[k]) ? 'sub' : ''}" style="--n:${n++}" title="${esc(VIEWS[k].t + (NAV_TIP[k] ? ': ' + NAV_TIP[k] : ''))}" ${onClick('go', k)} ${k == view ? 'aria-current="page"' : ''}>${svg(ICONS[k])}<span>${esc(VIEWS[k].t)}</span>${b[k] ? `<i>${b[k]}</i>` : ''}</button>`
      )
      .join('');
    if (!NAV_FOLD.includes(g)) return `<div class="nl">${esc(g)}</div>` + items;
    if (ks.includes(view) && !foldOpen(g)) setFoldOpen(g, true);
    const on = foldOpen(g),
      badge = ks.some((k) => b[k]) && !on ? '<i class="nlf-dot" aria-hidden="true"></i>' : '';
    return (
      `<button class="nl nlf ${on ? 'open' : ''}" data-g="${esc(g)}" aria-expanded="${on}" ${onClick('navFold', g)}><span>${esc(g)}</span>${badge}${svg(ICONS.chevron)}</button>` +
      `<div class="nfold ${on ? 'open' : ''}"><div>${on ? items : items.replace(/<button class="nav /g, '<button tabindex="-1" class="nav ')}</div></div>`
    );
  }).join('');
}
/** go to another page, asking first ("Go to Deliveries?"): used wherever a click would otherwise take the person
    off the page they are on without warning (the Overview's tiles and panels, calendar events) */
export function goAsk(v, prep) {
  /* prep: set up what the page shows first (a filter), only once the person goes */
  const to = () => {
    if (typeof prep == 'function') prep();
    go(v);
  };
  if (!VIEWS[v] || v == view) return to();
  const t = VIEWS[v].t;
  /* the page's own icon, a plain question, and a 5 second countdown on the Go button: Stay Here or Esc stops it */
  askIn(
    'Go to ' + t + '?',
    'You are leaving ' + ((VIEWS[view] || {}).t || 'this page') + '.',
    'Go To ' + t,
    to,
    false,
    { count: 5, no: 'Stay Here', icon: svg(ICONS[v] || ICONS.chevron) }
  );
}
export function go(v) {
  document.body.classList.remove('sopen');
  closeFpop();
  if (!VIEWS[v]) return;
  if (!canSee(v) || (v == 'admin' && !can('manage'))) {
    setPendView(v);
    swRole();
    return;
  }
  view = v;
  q = '';
  $('#q').value = '';
  sbSync();
  render();
  emit('view-changed', v);
  /* the Work In Progress notice, as soon as the Leads or Contracts tab opens */
  if (v == 'leads' || v == 'contracts') previewNotice(v == 'leads' ? 'lead' : 'contract');
  /* the first visit to a tab plays its own short tour */
  tabTour(v);
}
let drawing = false;
export function render(soft) {
  /* a redraw asked for while one is under way (a change event fired by it) waits until it has finished */
  if (drawing) {
    setTimeout(() => render(soft), 0);
    return;
  }
  drawing = true;
  try {
    draw(soft);
  } finally {
    drawing = false;
  }
}
function draw(soft) {
  hitFn = null;
  if (!canSee(view) || (view == 'admin' && !can('manage'))) view = HOME();
  const V = VIEWS[view];
  $('#nav').innerHTML = navHtml(badges());
  let h;
  try {
    h = V.fn();
  } catch (e) {
    console.error(e);
    h = `<div class="panel"><h2>Something Went Wrong</h2><p class="muted">${esc(e.message)}</p></div>`;
  }
  const m = $('#main');
  /* drawing the same page again (after a save here or in another tab) must not replay the entrance animations,
     or the greeting box looks as if it keeps refreshing */
  m.classList.toggle('still', view == lastView);
  if (soft && view == lastView) morph(m, h);
  else m.innerHTML = h;
  document.body.dataset.view = view;
  /* (v19.18.34) the warehouse screen on a phone: a plain top bar (menu and bell only) */
  document.body.classList.toggle('pda-on', !!m.querySelector('.pda-w'));
  document.body.classList.toggle('lv', view == 'live');
  document.body.classList.toggle('vmsg', view == 'messages');
  requestAnimationFrame(() =>
    $$('#main .kpi>b').forEach((b) => b.style.setProperty('--n', Math.max(2, b.textContent.trim().length)))
  );
  document.body.classList.toggle('isadm', can('money'));
  shellSync();
  $$('#main .kpi,#main .panel,#main .col,#main .bc,#main .cc,#main .dlane,#main .supc').forEach((e, i) =>
    e.style.setProperty('--i', Math.min(i, 14))
  );
  if (view != lastView) {
    countUp();
    lastView = view;
    m.classList.remove('enter');
    void m.offsetWidth;
    m.classList.remove('again');
    if (view != 'live') m.classList.add('enter');
    clearTimeout(render.t);
    render.t = setTimeout(() => m.classList.remove('enter', 'again'), 1200);
    m.scrollTop = 0;
  } else if (m.classList.contains('enter')) {
    /* (v19.18.26) a redraw on the same page (a tab, a filter) must not play the table rows' entrance again: that was
       the flash on Inventory, Movements */
    m.classList.add('again');
  }
  try {
    V.after && V.after();
  } catch (e) {
    console.error(e);
  }
  markExact(view, q);
}
/* ---- sidebar footer, top bar, bell ---- */
export function shellSync() {
  const m = me();
  $('#av').textContent = initials(USER);
  /* (v19.18.32, the owner's choice) the same colour as this person's picture in Messages, picked from their name (their
     Microsoft 365 name once they sign in with it), so it is theirs from the first day */
  $('#av').className = 'av2 mav ' + avColour(USER);
  $('#whoN').textContent = USER;
  $('#whoR').textContent = (m && m.role ? m.role + ' · ' : '') + ROLES[ROLE].n;
  $('#acct').innerHTML = svg(ICONS.switch) + '<span>' + esc(ROLES[ROLE].n) + '</span>';
  $('#adminbar').textContent = ROLES[ROLE].n + ' account: ' + ROLES[ROLE].d;
  const sec = $('#secbar'),
    dp = can('manage') && Object.values(state.sec.pins).some((p) => p.def);
  sec.classList.toggle('on', !!(dp || !window.isSecureContext));
  sec.textContent = !window.isSecureContext
    ? 'This page is not on a secure (https) connection: the camera scanner and some protections will not work.'
    : dp
      ? 'Some accounts still use the default PIN 1234. Change them in Settings, Data And Security.'
      : '';
  $$('#nwm button').forEach((b) => (b.style.display = canSee(b.dataset.v) ? '' : 'none'));
  const c = ncCount(),
    bn = $('#bellN');
  bn.textContent = c > 99 ? '99+' : c;
  bn.style.display = c ? '' : 'none';
  if ($('#nc').classList.contains('open')) ncDraw();
  fillLists();
}
/* suggestion lists for item codes, locations and stock-take areas: rebuilt only when they change */
const listSig = {};
function fillList(id, values) {
  const el = $('#' + id);
  if (!el) return;
  const v = [...new Set(values.filter((x) => x && x != '-'))].sort(),
    sig = v.join('|');
  if (listSig[id] === sig) return;
  listSig[id] = sig;
  el.innerHTML = v.map((x) => `<option value="${esc(x)}">`).join('');
}
function fillLists() {
  const P = products();
  fillList(
    'itemCodes',
    P.map((x) => x.item)
  );
  fillList(
    'locs',
    P.map((x) => x.location)
  );
  fillList(
    'areas',
    P.map((x) => x.area)
  );
}
