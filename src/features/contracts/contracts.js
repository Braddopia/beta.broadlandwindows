/* features/contracts/contracts: The Contracts page, new contract wizard and contract actions. */
import { plugInCombo } from '../../ui/components/pickers.js';
import { company } from '../../data/company.js';
import { jobTitle } from '../../domain/job-title.js';
import { ccolStyle } from '../calendar/calendar.js';
import { CSTAGES, CTYPES, SOURCES } from '../../config/constants.js';
import { onClick } from '../../core/actions.js';
import { fd, iso, today, weekRange } from '../../core/dates.js';
import { html, raw } from '../../core/html.js';
import { m0, sum } from '../../core/format.js';
import { SAFE } from '../../data/sanitize.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { state } from '../../data/state.js';
import { PHONES, addrOf, custCompat, siteOf } from '../../domain/customers.js';
import { numNext } from '../../domain/numbering.js';
import { OWNERS, RANDOM_SP, spResolve } from '../../domain/people.js';
import { can, canSee } from '../../domain/permissions.js';
import { fitSync } from './finance-step.js';
import { stDots, stgPipe, yrSel } from '../records/list-parts.js';
import { RECORDS, recOpen } from '../records/record-window.js';
import { emptyArt } from '../../ui/components/art.js';
import { cmp, pagerH, paginate, thS } from '../../ui/components/table.js';
import { wizard } from '../../ui/forms/wizard.js';
import { hit, render } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';
import { uiState } from '../../ui/ui-state.js';
import * as repos from '../../data/repository.js';
import { need } from '../auth/session.js';
import { celebrate } from '../../ui/success.js';
import { custPick, custToBook, wzCustomer } from '../contacts/customer-book.js';

export function ckpi(L) {
  const v = sum(L, (c) => c.value),
    p = sum(L, (c) => c.paid),
    wc = L.filter((c) => c.cost),
    mg = wc.length ? Math.round(100 * (1 - sum(wc, (c) => c.cost) / sum(wc, (c) => c.value))) : '-',
    K = [
      ['Contracts', L.length],
      ['Total Value', m0(v)],
      ['Collected', m0(p)],
      ['Outstanding', m0(v - p)],
      ...(can('money') ? [['Avg Margin', mg == '-' ? '-' : mg + '%']] : []),
    ];
  return String(
    html`<div class="kpis">${K.map((k) => html`<div class="kpi"><small>${k[0]}</small><b>${k[1]}</b></div>`)}</div>`
  );
}
export const fensaDue = (c) =>
  ['Fitted', 'Complete'].includes(c.stage) && c.fensaExported != 'Yes' && c.supplyOnly != 'Yes' && c.cancelled != 'Yes';
/* ---- customer details sheet, contact list, fitter job sheet ---- */
export const yn = (v) => (v == 'Yes' ? 'Yes' : v == 'No' ? 'No' : '');
/* project timeline for printed contracts: [label, date, done] */
export function ctrSteps(c) {
  const i = CSTAGES.indexOf(c.stage);
  return [
    ['Contract signed', c.cdate ? fd(c.cdate) : '', true],
    ['Survey', c.survey ? fd(c.survey) : '', i >= 1],
    ['Products ordered', c.order ? fd(c.order) : '', i >= 2],
    ['Fitting', c.fit ? fd(c.fit) : '', i >= 4],
    ['Complete', '', i >= 5],
  ];
}
export function markFit(id) {
  if (!need('manage', 'Marking fittings done')) return;
  const c = state.contracts.find((x) => x.id == id);
  if (!c) return;
  c.stage = 'Fitted';
  repos.contracts.changed(c);
  audit('Marked fitted', id, '');
  store();
  render();
  toast('Contract ' + id + ' marked as fitted');
}
export function openContract(id) {
  recOpen('contract', id);
}
export function editContract(id) {
  if (id) recOpen('contract', id);
  else contractWizard();
}
/* a new contract in a few plain steps, like a new lead, then the full contract opens */
export function depPct(c) {
  return +(c && c.contractType == 'Commercial' ? (company.depCom ?? 25) : (company.depRes ?? 20)) || 0;
}
export function contractWizard() {
  if (!canSee('contracts')) {
    toast('Your account cannot create contracts');
    return;
  }
  const nx = numNext('contract');
  wizard({
    title: 'New Contract ' + nx,
    saveLabel: 'Create contract',
    v: { title: '', contractType: CTYPES[0], soldBy: RANDOM_SP, cdate: today() },
    steps: [
      {
        t: 'Customer',
        d: 'Who is the customer?',
        after: wzCustomer,
        f: [
          custPick(),
          { k: 'title', l: 'Title', t: 'select', o: ['', 'Mr', 'Mrs', 'Miss', 'Ms', 'Mr & Mrs', 'Dr', 'Company'] },
          { k: 'name', l: 'Name', req: 1 },
          { k: 'mob1', l: 'Mobile', t: 'tel', max: 30, hint: 'This or a home phone' },
          { k: 'home1', l: 'Home phone', t: 'tel', max: 30 },
          { k: 'email1', l: 'Email', t: 'email', w: 'full', req: 1 },
          { k: 'company', l: 'Company (if business)', w: 'full' },
        ],
      },
      {
        t: 'Address',
        d: 'Where is the work being done?',
        f: [
          { k: 'homeAddr', l: 'Address line 1', w: 'full', max: 120, req: 1 },
          { k: 'homeAddr2', l: 'Address line 2', w: 'full', max: 120 },
          { k: 'town', l: 'Town / city', max: 60, req: 1 },
          { k: 'homePc', l: 'Postcode', max: 10, req: 1 },
        ],
      },
      {
        t: 'The Job',
        d: 'What is being supplied and fitted?',
        f: [
          { k: 'contractType', l: 'Contract type', t: 'select', o: CTYPES, req: 1 },
          { k: 'product', l: 'Work / products', t: 'area', w: 'full', max: 300, req: 1 },
          { k: 'value', l: 'Contract value, including VAT (£)', t: 'number' },
          { k: 'cdate', l: 'Contract date', t: 'date' },
          { k: 'soldBy', l: 'Salesperson', t: 'select', o: [RANDOM_SP, ...OWNERS()] },
          { k: 'source', l: 'How did they find us?', t: 'select', o: ['', ...SOURCES] },
        ],
      },
      { t: 'Review', d: 'Check and create', review: 1 },
    ],
    check: (st, v) => {
      if (st == 0 && !v.name) return 'Please enter the customer name';
      if (st == 0 && !PHONES.some((k) => v[k])) return 'Add at least one phone number';
      if (st == 0 && !SAFE.email(v.email1 || '')) return 'Enter a real email address';
    },
    save: (v) => {
      const c = {
        ...RECORDS.contract.blank(),
        ...v,
        id: numNext('contract'),
        createdBy: USER,
        addrType: v.company ? 'Business' : 'Home',
        vatRate: String(company.vat ?? '20'),
      };
      c.soldBy = spResolve(c.soldBy);
      c.value = +c.value || 0;
      c.paid = 0;
      if (c.value) c.deposit = Math.round(c.value * depPct(c)) / 100;
      fitSync(c);
      custCompat(c);
      repos.contracts.add(c, { first: true });
      custToBook(c);
      audit('Contract added', c.id, c.name + ' · ' + c.soldBy);
      celebrate('Contract Created', c.id + ' - ' + c.name);
      setTimeout(() => openContract(c.id), 80);
    },
  });
}
export function ctrList() {
  const U = uiState.ctr,
    [ws, we] = weekRange(),
    nws = iso(new Date(new Date(ws + 'T00:00').getTime() + 7 * 864e5)),
    nwe = iso(new Date(new Date(we + 'T00:00').getTime() + 7 * 864e5));
  const dd = (c) => c.delDate || '',
    cur = (c) => c.stage != 'Complete' && c.cancelled != 'Yes';
  const V =
    {
      cur,
      delw: (c) => dd(c) >= ws && dd(c) <= we,
      deln: (c) => dd(c) >= nws && dd(c) <= nwe,
      bal: (c) => c.value - c.paid > 0,
      uninv: (c) => cur(c) && c.invoiced != 'Yes',
      sf: (c) => cur(c) && c.supplyOnly != 'Yes',
      so: (c) => cur(c) && c.supplyOnly == 'Yes',
      hold: (c) => c.onHold == 'Yes',
      fensa: fensaDue,
      comp: (c) => c.stage == 'Complete',
      all: () => true,
    }[U.f] || (() => true);
  const val =
    {
      id: (c) => c.id,
      name: (c) => c.name,
      addr: (c) => addrOf(c),
      sold: (c) => c.soldBy || '',
      office: (c) => c.officeRef || '',
      site: siteOf,
      stage: (c) => CSTAGES.indexOf(c.stage),
      fit: (c) => c.fit || '9999',
      value: (c) => +c.value,
      bal: (c) => c.value - c.paid,
    }[U.sort] || ((c) => c.id);
  return state.contracts
    .filter(
      (c) =>
        V(c) &&
        (!U.yr || U.yr == 'all' || String(c.cdate || '').startsWith(U.yr)) &&
        (!U.st || (c.stage || 'Deposit due') == U.st) &&
        hit(c)
    )
    .sort((a, b) => cmp(val(a), val(b)) * U.dir || cmp(a.id, b.id));
}
export const CVIEWS = [
  ['cur', 'All Current'],
  ['delw', 'Deliveries This Week'],
  ['deln', 'Deliveries Next Week'],
  ['bal', 'Balances Outstanding'],
  ['uninv', 'Uninvoiced'],
  ['sf', 'Supply & Fit'],
  ['so', 'Supply Only'],
  ['hold', 'On Hold'],
  ['fensa', 'FENSA To Notify'],
  ['comp', 'Complete'],
  ['all', 'All'],
];
export function vContracts() {
  const U = uiState.ctr,
    L = ctrList(),
    pg = paginate(U, L),
    tv = sum(L, (c) => c.value),
    bal = sum(L, (c) => c.value - c.paid),
    cnt = (k) => {
      const f = U.f;
      U.f = k;
      const n = ctrList().length;
      U.f = f;
      return n;
    };
  const tog = html`<div class="seg2"><button class="${U.v == 'list' ? 'on' : ''}" ${raw(onClick('setUI', 'ctr.v', 'list'))}>List</button><button class="${U.v == 'board' ? 'on' : ''}" ${raw(onClick('setUI', 'ctr.v', 'board'))}>Board</button></div>`;
  const card = (c) =>
    html`<div class="lc"><div class="lt"><b ${raw(onClick('openContract', c.id))}>${c.name} <small class="muted">${c.id}</small></b><span>${m0(c.value)}</span></div><p>${c.product}</p><p class="muted">${c.town || ''}${c.fit ? ', fit ' + fd(c.fit) : ''}</p>${c.value - c.paid > 0 ? html`<p class="muted">Balance ${m0(c.value - c.paid)}</p>` : raw('<p><span class="tag g">Paid</span></p>')}</div>`;
  const board = html`<div class="kan" style="grid-template-columns:repeat(${CSTAGES.length},minmax(11rem,1fr))">${CSTAGES.map(
    (s) => {
      const B = L.filter((c) => c.stage == s);
      return html`<div class="col"><div class="colh"><b>${s}</b><span>${B.length}, ${m0(sum(B, (c) => c.value))}</span></div>${B.length ? B.map(card) : raw('<p class="empty">Nothing here.</p>')}</div>`;
    }
  )}</div>`;
  const row = (c) =>
    html`<tr ${raw(onClick('openContract', c.id))} class="clk-r"><td ${raw(ccolStyle(c.ccol))}><b class="lref">${c.id}</b>${c.lead ? html`<br><span class="muted" style="font-size:.7rem">From ${c.lead}</span>` : ''}</td><td><b>${jobTitle('', c.name)}</b>${c.flash ? html`<br><span class="flash">${c.flash}</span>` : ''}</td><td class="stcol">${raw(stDots('contract', c.stage))}</td><td class="c-md wrapc">${addrOf(c) || '-'}</td><td class="c-sm">${c.soldBy || '-'}</td><td class="c-xl">${c.officeRef || ''}</td><td class="c-xl wrapc">${siteOf(c) || '-'}</td><td class="c-sm">${fd(c.fit)}</td><td class="n">${m0(c.value)}</td><td class="n c-sm">${m0(c.value - c.paid)}</td></tr>`;
  const th = (...a) => raw(thS('ctr', ...a));
  const list = html`<div class="tw"><table class="ptb abt ctb fx t-ctr"><thead><tr>${th('id', 'Contract No')}${th('name', 'Cust Name')}<th class="stcol" data-col="stage"><span class="srt" ${raw(onClick('sortBy', 'ctr', 'stage'))} style="cursor:pointer">Stage${U.sort == 'stage' ? html`<span class="ar">${U.dir > 0 ? '▲' : '▼'}</span>` : ''}</span></th>${th('addr', 'Address', 'c-md')}${th('sold', 'Sold By', 'c-sm')}${th('office', 'Office Ref', 'c-xl')}${th('site', 'Site Address', 'c-xl')}${th('fit', 'Fit Date', 'c-sm')}${th('value', 'Value', 'n')}${th('bal', 'Balance', 'n c-sm')}</tr></thead><tbody>
   ${pg.rows.length ? pg.rows.map(row) : html`<tr><td colspan="10" class="empty">${raw(emptyArt('files', 'No contracts in this view.'))}</td></tr>`}</tbody></table></div>${raw(pagerH('ctr', pg, 'contracts'))}`;
  return String(html`<div class="head"><div><h1>Contracts</h1><span class="muted">${(CVIEWS.find((x) => x[0] == U.f) || ['', 'All'])[1]}: ${L.length} records, ${m0(tv)} total, ${m0(bal)} to collect</span></div><div class="tools"><button class="mini" data-act="contactList" data-args="[&quot;contract&quot;]">Contact List</button><button class="btn" data-act="editContract">New Contract</button></div></div>
  <div class="subbar"><span class="sb-l">Show</span><div class="views">${CVIEWS.map(([k, t]) => html`<button class="chip ${U.f == k ? 'on' : ''}" ${raw(onClick('setUI', 'ctr.f', k))}>${t} <i>${cnt(k)}</i></button>`)}<span class="vs"></span>${raw(
    yrSel(
      'ctr',
      state.contracts.map((c) => c.cdate)
    )
  )}</div><span class="sb-sp"></span>${tog}</div>
  ${raw(stgPipe('contract'))}${raw(ckpi(L))}${U.v == 'board' ? board : list}`);
}

/* start-up step (run once by main.js): the job lists that drop down under a Job Number or Contract Number box.
   'contracts' is every contract (service calls and deliveries); 'jobs' only for accounts that can open contracts */
export function plugJobPickers() {
  const rows = () =>
    state.contracts.map((c) => ({
      v: c.id,
      t: jobTitle(c.id, c.name),
      s: [c.town, c.homePc, c.stage].filter(Boolean).join(' · '),
    }));
  plugInCombo('contracts', rows);
  plugInCombo('jobs', () => (canSee('contracts') ? rows() : []));
}
