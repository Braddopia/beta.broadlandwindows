/* features/finance/finance: The Finance page: money owed, bills and payroll. */
import { onClick, rowClick } from '../../core/actions.js';
import { fd, iso, today } from '../../core/dates.js';
import { $ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { m0, money, sum } from '../../core/format.js';
import { shortId } from '../../core/ids.js';
import { SAFE } from '../../data/sanitize.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { state } from '../../data/state.js';
import { staffName } from '../../domain/people.js';
import { can } from '../../domain/permissions.js';
import { need } from '../auth/session.js';
import { openContract } from '../contracts/contracts.js';
import { payOpen } from '../contracts/finance-step.js';
import { recTab } from '../records/record-window.js';
import { stTag } from '../../ui/components/tags.js';
import { form } from '../../ui/forms/form.js';
import { render } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';
import { uiState } from '../../ui/ui-state.js';
import * as repos from '../../data/repository.js';
import { celebrate } from '../../ui/success.js';

/* ==========================================================================
   13 · Finance (admin/finance) and Admin console (owner accounts)
   ========================================================================== */
export function vFinance() {
  if (!can('money')) return '<p class="empty">Finance is for administrators only.</p>';
  const td = today(),
    F = uiState.fin,
    deb = state.contracts.filter((c) => c.value - c.paid > 0),
    owed = sum(deb, (c) => c.value - c.paid),
    bills = state.fin.filter((b) => b.status == 'Unpaid'),
    n = new Date(),
    mo = new Date(n.getFullYear(), n.getMonth() + F.pm, 1),
    mk = iso(mo).slice(0, 7),
    pr = sum(state.staff, (x) => x.salary / 12),
    paid = state.pay[mk] || {},
    Own = can('manage');
  const K = [
    ['Owed By Customers', m0(owed)],
    ['Bills To Pay', m0(sum(bills, (b) => b.amount))],
    ['Overdue Bills', bills.filter((b) => b.due < td).length],
    ['Monthly Payroll', m0(pr)],
    ['Net Outlook', m0(owed - sum(bills, (b) => b.amount) - pr)],
  ];
  const remind = (c) =>
    'mailto:' +
    c.email +
    '?subject=' +
    encodeURIComponent('Balance due on contract ' + c.id) +
    '&body=' +
    encodeURIComponent(
      'Hello ' +
        c.name +
        ', our records show ' +
        money(c.value - c.paid) +
        ' is outstanding on contract ' +
        c.id +
        '. Please let us know when payment will be made. Thank you, Broadland'
    );
  const tabs = {
    debtors: html`<div class="tw"><table><thead><tr><th>Contract</th><th>Customer</th><th class="c-sm">Stage</th><th class="n c-md">Value</th><th class="n c-md">Paid</th><th class="n">Balance</th><th class="ac"></th></tr></thead><tbody>${
      deb.map(
        (c) =>
          html`<tr class="clk-r" ${raw(rowClick('openContract', c.id))}><td><b>${c.id}</b></td><td>${c.name}</td><td class="c-sm">${raw(stTag(c.stage))}</td><td class="n c-md">${m0(c.value)}</td><td class="n c-md">${m0(c.paid)}</td><td class="n"><b>${m0(c.value - c.paid)}</b></td><td class="ac"><div class="acts r"><button class="mini pri" ${raw(onClick('addPay', c.id))}>Record Payment</button>${c.email && SAFE.email(c.email) ? html`<a class="mini" href="${remind(c)}">Remind</a>` : ''}<button class="mini" ${raw(onClick('openContract', c.id))}>Open</button></div></td></tr>`
      ) || ''
    }${deb.length ? '' : raw('<tr><td colspan="7" class="empty">Nobody owes you anything.</td></tr>')}</tbody></table></div>`,
    payables: html`<div class="tw"><table><thead><tr><th>Payee</th><th class="c-md">Type</th><th class="c-sm">Ref</th><th class="c-md">Job</th><th>Due</th><th class="n">Amount</th><th>Status</th><th class="ac"></th></tr></thead><tbody>${state.fin
      .slice()
      .sort((a, b) => (a.status == 'Paid') - (b.status == 'Paid') || a.due.localeCompare(b.due))
      .map(
        (b) =>
          html`<tr class="clk-r" ${raw(rowClick('editBill', b.id))}><td><b>${b.payee}</b></td><td class="c-md">${b.type}</td><td class="c-sm">${b.ref}</td><td class="c-md">${b.job || '-'}</td><td>${fd(b.due)}</td><td class="n">${money(b.amount)}</td><td><span class="tag ${b.status == 'Paid' ? 'g' : b.due < td ? 'r' : 'y'}">${b.status == 'Paid' ? 'Paid ' + fd(b.paidOn) : b.due < td ? 'Overdue' : 'Unpaid'}</span></td><td class="ac"><div class="acts r">${b.status == 'Unpaid' ? html`<button class="mini pri" ${raw(onClick('payBill', b.id))}>Mark Paid</button>` : ''}<button class="mini" ${raw(onClick('editBill', b.id))}>Edit</button><button class="mini del" ${raw(onClick('del', 'fin', b.id))}>Delete</button></div></td></tr>`
      )}${state.fin.length ? '' : raw('<tr><td colspan="8" class="empty">No bills yet.</td></tr>')}</tbody></table></div>`,
    payroll: Own
      ? html`<div class="tw"><table><thead><tr><th>Employee</th><th class="c-sm">Role</th><th class="n">Monthly Gross</th><th>Status</th><th class="ac"></th></tr></thead><tbody>${state.staff.map((x) => html`<tr><td><b>${x.name}</b></td><td class="c-sm">${x.role}</td><td class="n">${money(x.salary / 12)}</td><td><span class="tag ${paid[x.id] ? 'g' : 'y'}">${paid[x.id] ? 'Paid ' + fd(paid[x.id]) : 'Due'}</span></td><td class="ac"><button class="mini ${paid[x.id] ? '' : 'pri'}" ${raw(onClick('payStaff', x.id, mk))}>${paid[x.id] ? 'Undo' : 'Mark Paid'}</button></td></tr>`)}</tbody></table></div><p class="muted">Gross pay only (annual salary / 12). Tax, NI and pension are not calculated here.</p>`
      : html`<p class="empty">Payroll is visible to administrators only.</p>`,
  };
  const chips = [
    ['debtors', 'Money Owed To Us'],
    ['payables', 'Suppliers & Job Costs'],
    ['payroll', 'Employees'],
  ];
  return String(html`<div class="head"><h1>Finance</h1><div class="tools">${F.t == 'payables' ? raw('<button class="btn" data-act="editBill">New Bill</button>') : ''}${F.t == 'payroll' && Own ? html`<button class="btn" ${raw(onClick('payAll', mk))}>Pay Everyone</button>` : ''}</div></div>
  <div class="kpis">${K.map((k) => html`<div class="kpi"><small>${k[0]}</small><b>${k[1]}</b></div>`)}</div>
  <div class="chips">${chips.map(([k, t]) => html`<button class="chip ${F.t == k ? 'on' : ''}" ${raw(onClick('setUI', 'fin.t', k))}>${t}</button>`)}${F.t == 'payroll' ? html`<span style="margin-left:auto;display:flex;gap:.4rem;align-items:center"><button class="mini" aria-label="Previous month" ${raw(onClick('setUI', 'fin.pm', F.pm - 1))}>&lsaquo;</button><b>${mo.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b><button class="mini" aria-label="Next month" ${raw(onClick('setUI', 'fin.pm', F.pm + 1))}>&rsaquo;</button></span>` : ''}</div>${tabs[F.t]}`);
}
/* 'Record Payment' on Money Owed To Us: open the contract on its Finance step with the payment box ready */
export function addPay(id) {
  if (!need('money', 'Taking payments')) return;
  openContract(id);
  recTab('finance');
  setTimeout(() => {
    if ($('#finPay') && $('#finPay').hidden) payOpen();
  }, 80);
}
export function payBill(id) {
  if (!need('money', 'Paying bills')) return;
  const b = state.fin.find((x) => x.id == id);
  if (!b) return;
  b.status = 'Paid';
  b.paidOn = today();
  repos.bills.changed(b);
  audit('Bill paid', b.payee, money(b.amount) + ' ' + b.ref);
  store();
  render();
  toast('Marked as paid');
}
export function payStaff(id, mk) {
  if (!need('manage', 'Payroll')) return;
  state.pay[mk] = state.pay[mk] || {};
  if (state.pay[mk][id]) delete state.pay[mk][id];
  else state.pay[mk][id] = today();
  audit('Payroll updated', staffName(id), mk);
  store();
  render();
}
export function payAll(mk) {
  if (!need('manage', 'Payroll')) return;
  state.pay[mk] = state.pay[mk] || {};
  state.staff.forEach((x) => {
    state.pay[mk][x.id] = state.pay[mk][x.id] || today();
  });
  audit('Payroll paid', 'Everyone', mk);
  store();
  render();
  toast('Payroll marked as paid');
}
export function editBill(id) {
  if (!need('money', 'Bills')) return;
  const b = state.fin.find((x) => x.id == id);
  form(
    b ? 'Edit Bill' : 'New Bill',
    [
      { k: 'payee', l: 'Payee', w: 'full', req: 1 },
      { k: 'type', l: 'Type', t: 'select', o: ['Supplier', 'Job cost', 'Subcontractor', 'Utilities', 'Other'] },
      { k: 'ref', l: 'Invoice / reference', max: 60 },
      { k: 'job', l: 'Job / contract no.', max: 30 },
      { k: 'amount', l: 'Amount (£)', t: 'number', req: 1, pos: 1, max: 1e7 },
      { k: 'due', l: 'Due date', t: 'date', req: 1 },
    ],
    b || { type: 'Supplier', due: today() },
    (o) => {
      if (b) repos.bills.changed(Object.assign(b, o));
      else {
        repos.bills.add({ id: shortId('B'), status: 'Unpaid', ...o });
        celebrate('Bill Added', o.payee);
      }
      audit(b ? 'Bill edited' : 'Bill added', o.payee, money(o.amount));
    }
  );
}
