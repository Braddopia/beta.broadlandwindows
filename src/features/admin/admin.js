/* features/admin/admin: The Admin Console. */
import { IDLE_MIN, ROLES } from '../../config/roles.js';
import { onClick, onEvent } from '../../core/actions.js';
import { fd, today } from '../../core/dates.js';
import { holSpan } from '../../domain/holidays.js';
import { html, raw } from '../../core/html.js';
import { csvDownload } from '../../ui/download.js';
import { kb, m0, money, pc, sum } from '../../core/format.js';
import { savedSize, store, whenSaved } from '../../data/persistence.js';
import { seed } from '../../data/seed.js';
import { askYes } from '../../ui/modal.js';
import { replaceState, state } from '../../data/state.js';
import { allLeads } from '../../domain/leads.js';
import { staffName } from '../../domain/people.js';
import { unitOf } from '../../domain/stock.js';
import { can } from '../../domain/permissions.js';
import { need } from '../auth/session.js';
import { authPanel } from '../sign-in/sign-in.js';
import { tourTest } from '../tour/tour.js';
import { pagerH, paginate } from '../../ui/components/table.js';
import { holWaiting, ordTag } from '../../ui/components/tags.js';
import { hit, render } from '../../ui/shell/router.js';
import { audit } from '../../data/audit.js';
import { toast } from '../../ui/toast.js';
import { uiState } from '../../ui/ui-state.js';

/* ---------------- admin console ---------------- */
export function vAdmin() {
  if (!can('manage')) return '';
  const td = today(),
    owed = sum(state.contracts, (c) => Math.max(0, c.value - c.paid)),
    bills = state.fin.filter((b) => b.status == 'Unpaid'),
    pr = sum(state.staff, (x) => x.salary / 12),
    pend = state.hols.filter(holWaiting),
    od = bills.filter((b) => b.due < td),
    won = allLeads().filter((l) => l.stage == 'Won').length,
    lost = allLeads().filter((l) => l.stage == 'Lost').length,
    tot = won + lost || 1,
    rev = sum(state.contracts, (c) => c.value),
    paid = sum(state.contracts, (c) => c.paid),
    reqs = state.items.filter((r) => r.type == 'request' && r.reqStatus == 'Pending');
  const size = savedSize() || JSON.stringify(state).length;
  const ph = Object.values(state.pphotos).reduce((a, x) => a + x.length, 0),
    defPins = Object.entries(state.sec.pins)
      .filter(([, p]) => p.def)
      .map(([k]) => ROLES[k].n);
  const AU = uiState.audit,
    pg = paginate(AU, state.audit.filter(hit));
  const kpis = [
    ['Contract Value', m0(rev)],
    ['Collected', m0(paid)],
    ['Owed To Us', m0(owed)],
    ['Bills Unpaid', m0(sum(bills, (b) => b.amount))],
  ];
  const empty = (t) => html`<p class="empty">${t}</p>`;
  const reqRow = (r) =>
    html`<div class="row"><span><b>${raw(ordTag(r))} ${r.qty} ${unitOf(r)} x ${r.item}</b><br><small class="muted">${r.user}, ${r.time}${r.note ? ', ' + r.note : ''}</small></span><span class="acts"><button class="mini pri" ${raw(onClick('reqApprove', r.uid))}>Approve</button><button class="mini del" ${raw(onClick('reqReject', r.uid))}>Reject</button></span></div>`;
  const holRow = (h) =>
    html`<div class="row"><span><b>${staffName(h.sid)}</b><br><small class="muted">${holSpan(h, fd)}${h.cancelReq ? ' · wants to cancel' : ''}</small></span><span class="acts"><button class="mini pri" ${raw(onClick('holSet', h.id, 'Approved'))}>${h.cancelReq ? 'Approve Cancel' : 'Approve'}</button><button class="mini" ${raw(onClick('holSet', h.id, 'Rejected'))}>${h.cancelReq ? 'Keep Holiday' : 'Decline'}</button></span></div>`;
  const billRow = (b) =>
    html`<div class="row"><span><b>${b.payee}</b><br><small class="muted">Due ${fd(b.due)}</small></span><b>${money(b.amount)}</b></div>`;
  const auditRow = (e) =>
    html`<tr><td>${new Date(e.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${e.by}</td><td class="c-sm">${(ROLES[e.role] || {}).n || e.role}</td><td><b>${e.a}</b></td><td>${e.t}${e.d ? html` <span class="muted">${e.d}</span>` : ''}</td></tr>`;
  const secure = window.isSecureContext;
  return String(html`<div class="head"><h1>Admin Console</h1><div class="tools"><button class="btn ghost" ${raw(onClick('setRole', 'staff'))}>Leave Admin Mode</button><button class="btn" ${raw(onClick('go', 'finance'))}>Open Finance</button></div></div>
  <div class="kpis">${kpis.map((k) => html`<div class="kpi"><small>${k[0]}</small><b>${k[1]}</b></div>`)}</div>
  <div class="two">
   <div class="panel"><h2>Stock Requests To Approve</h2>${reqs.length ? reqs.map(reqRow) : empty('No requests waiting.')}</div>
   <div class="panel"><h2>Holiday Requests</h2>${pend.length ? pend.map(holRow) : empty('Nothing waiting for approval.')}</div>
   <div class="panel"><h2>Overdue Bills</h2>${od.length ? od.map(billRow) : empty('No overdue bills.')}</div>
   <div class="panel"><h2>Sales Health</h2><div class="row"><span>Lead win rate</span><b>${Math.round((won / tot) * 100)}%</b></div><div class="bar"><i style="width:${(won / tot) * 100}%"></i></div><div class="row" style="margin-top:.6rem"><span>Collected vs contract value</span><b>${pc(paid, rev)}</b></div><div class="bar"><i style="width:${rev ? (paid / rev) * 100 : 0}%"></i></div><div class="row" style="margin-top:.6rem"><span>Monthly payroll</span><b>${m0(pr)}</b></div></div>
   <div class="panel"><h2>Security Check</h2>
    <div class="row"><span>Account PINs<br><small class="muted">${defPins.length ? defPins.join(', ') + ' still on the default PIN' : 'All accounts have their own PIN'}</small></span>${defPins.length ? raw('<span class="tag r">Action Needed</span>') : raw('<span class="tag g">OK</span>')}</div>
    <div class="row"><span>Idle sign-out<br><small class="muted">Privileged accounts return to Standard user after ${IDLE_MIN} minutes</small></span><span class="tag g">On</span></div>
    <div class="row"><span>Connection<br><small class="muted">${secure ? 'Secure (https or local file)' : 'Not secure: use https'}</small></span><span class="tag ${secure ? 'g' : 'r'}">${secure ? 'OK' : 'Check'}</span></div>
    <div class="row"><span>Browser storage used<br><small class="muted">${ph} product photos stored</small></span><b>${kb(size)} used</b></div>
    <p class="muted" style="font-size:.78rem;margin:.2rem 0 0">Saved in the browser database on this device, room for hundreds of MB. Download a backup regularly.</p>
    <div class="acts" style="margin-top:.8rem"><button class="mini${defPins.length ? ' pri' : ''}" ${raw(onClick('go', 'settings'))}>PINs And Backups In Settings</button></div></div>
   ${raw(authPanel())}
   <div class="panel"><h2>Testing Tools</h2><label class="tsw"><input type="checkbox" ${tourTest() ? 'checked' : ''} ${raw(onEvent('onchange', 'tourToggle', 'this.checked'))}><span>Show the welcome tour every time the site opens</span></label><p class="muted" style="font-size:.82rem;margin:.4rem 0 .7rem">For testing. Turn it off before the team starts using the site, so the tour only shows once per browser.</p><button class="btn ghost sm" data-act="startTour">Start The Tour Now</button><h3 class="fsec" style="margin-top:1.2rem">Sample Data</h3><p class="muted" style="font-size:.82rem;margin:.2rem 0 .7rem">Wipes everything saved in this browser and loads fresh sample records, with every required box filled in. For testing only: download a backup in Settings first if you want to keep anything.</p><button class="btn red sm" data-act="resetSample">Start Again With Fresh Sample Data</button><h3 class="fsec" style="margin-top:1.2rem">Real Stock</h3><p class="muted" style="font-size:.82rem;margin:.2rem 0 .7rem">Empties Inventory (products, movements, requests and stock takes) and Suppliers, so the real stock can be typed in. Contracts, leads, staff and everything else stay.</p><button class="btn red sm" data-act="clearSampleStock">Clear Sample Stock &amp; Suppliers</button></div>
  </div>
  <div class="panel" style="margin-top:1rem;padding:0"><h2 style="padding:1rem 1.1rem 0"><span>Audit Trail <span class="muted" style="font:500 .78rem var(--body)">who changed what, and when</span></span><span class="acts"><button class="mini" data-act="auditCsv">Export CSV</button></span></h2>
   <div class="tw" style="border:0;box-shadow:none;border-radius:0"><table class="audit"><thead><tr><th>When</th><th>Who</th><th class="c-sm">Account</th><th>Action</th><th>Detail</th></tr></thead><tbody>${pg.rows.length ? pg.rows.map(auditRow) : raw('<tr><td colspan="5" class="empty">Nothing logged yet. Changes made from now on are recorded here.</td></tr>')}</tbody></table></div><div style="padding:0 1rem 1rem">${raw(pagerH('audit', pg, 'entries'))}</div></div>`);
}
export function auditCsv() {
  if (!need('manage', 'The audit log')) return;
  csvDownload('broadland-audit-' + today() + '.csv', [
    ['When', 'Who', 'Account', 'Action', 'Target', 'Detail'],
    ...state.audit.map((e) => [new Date(e.at).toISOString(), e.by, e.role, e.a, e.t, e.d]),
  ]);
}

/** (v19.18.60, the owner's request) empty the stock and suppliers so the real ones can be typed in: products,
    movements, requests, stock takes, damage reports, suppliers and their Contact Book cards. The sample suppliers
    and stock never come back on this device. */
export function clearSampleStock() {
  if (!need('manage', 'Clearing the stock')) return;
  askYes(
    'Clear Sample Stock & Suppliers?',
    'Every product, movement, request, stock take, damage report and supplier in this browser is removed, so the real ones can be added. Contracts, leads, staff and settings stay. This cannot be undone. Download a backup first if you want to keep anything.',
    'Clear Stock',
    () => {
      const n = state.items.length + (state.suppliers || []).length;
      state.items = [];
      state.stakes = [];
      state.damage = [];
      state.suppliers = [];
      state.contacts = (state.contacts || []).filter((c) => !c || c.type != 'Supplier');
      state.noSampleStock = 1;
      store();
      audit('Stock and suppliers cleared', 'Inventory', n + ' lines removed');
      toast('Stock and suppliers cleared');
      render();
    },
    true
  );
}

/** testing: throw away this browser's data and start again from the sample records */
export function resetSample() {
  if (!need('manage', 'Resetting the data')) return;
  askYes(
    'Start Again With Fresh Sample Data?',
    'Everything saved in this browser is replaced with the sample records: leads, contracts, stock, staff, holidays, settings and PINs. This cannot be undone. Download a backup first if you want to keep anything.',
    'Wipe And Reload',
    () => {
      replaceState(seed());
      store({ replace: true });
      whenSaved().then(() => setTimeout(() => location.reload(), 300));
    },
    true
  );
}
