/* features/staff/staff: The Staff page. */
import { SCATS } from '../../config/constants.js';
import { onClick, rowClick } from '../../core/actions.js';
import { fd, today } from '../../core/dates.js';
import { html, raw } from '../../core/html.js';
import { m0, sum } from '../../core/format.js';
import { shortId } from '../../core/ids.js';
import { audit } from '../../data/audit.js';
import { state } from '../../data/state.js';
import { allowTot, hu } from '../../domain/holidays.js';
import { callsOf, jobsOf, renamePerson } from '../../domain/people.js';
import { can } from '../../domain/permissions.js';
import { need } from '../auth/session.js';
import { form } from '../../ui/forms/form.js';
import { hit } from '../../ui/shell/router.js';
import { uiState } from '../../ui/ui-state.js';
import * as repos from '../../data/repository.js';
import { holWaiting } from '../../ui/components/tags.js';
import { celebrate } from '../../ui/success.js';

/* ---------------- staff ---------------- */
export function vStaff() {
  const td = today(),
    Ad = can('manage'),
    U = uiState.staff,
    L = state.staff.filter((s) => hit(s) && (U.c == 'all' || s.cat == U.c)),
    off = state.hols.filter((h) => h.status == 'Approved' && h.from <= td && h.to >= td).length,
    pend = state.hols.filter(holWaiting);
  const kpis = [
    ['Headcount', state.staff.length],
    ['On Holiday Today', off],
    ['Holiday Requests', pend.length],
    ['Jobs On Hand', sum(state.staff, (s) => jobsOf(s).length)],
  ];
  const chips = [['all', 'All Staff'], ...SCATS.map((c) => [c, c])];
  const catTag = { Salespeople: '', Fitters: 'g', Office: '', Factory: 'y' };
  const row = (s) => {
    const left = allowTot(s) - hu(s),
      p = Math.max(0, Math.round((100 * left) / (allowTot(s) || 1)));
    return html`<tr class="clk-r" ${raw(rowClick('editStaff', s.id))}><td><b>${s.name}</b><br><span class="muted">${s.role}${s.team ? raw(' &middot; ') : ''}${s.team || ''}</span></td><td><span class="tag ${catTag[s.cat] || ''}">${s.cat || '-'}</span></td><td class="c-sm nocap"><a href="tel:${s.phone}">${s.phone}</a><br><a href="mailto:${s.email}">${s.email}</a></td><td class="c-md">${fd(s.start)}</td><td><b>${left}</b> of ${allowTot(s)} days<div class="bar"><i style="width:${p}%"></i></div></td><td class="n c-sm st-n">${jobsOf(s).length}</td><td class="n c-md st-n">${callsOf(s).length}</td>${Ad ? html`<td class="n c-md">${m0(s.salary)}</td>` : ''}<td class="ac"><div class="acts r"><button class="mini pri" ${raw(onClick('holBook', s.id))}>Book Holiday</button>${Ad ? html`<button class="mini" ${raw(onClick('editStaff', s.id))}>Edit</button><button class="mini del" ${raw(onClick('del', 'staff', s.id))}>Delete</button>` : ''}</div></td></tr>`;
  };
  return String(html`<div class="head"><h1>Staff</h1><div class="tools">${Ad ? raw('<button class="btn" data-act="editStaff">Add Staff Member</button>') : ''}</div></div>
  <div class="kpis">${kpis.map((k) => html`<div class="kpi"><small>${k[0]}</small><b>${k[1]}</b></div>`)}</div>
  <div class="views">${chips.map(([k, n]) => html`<button class="chip ${U.c == k ? 'on' : ''}" ${raw(onClick('setUI', 'staff.c', k))}>${n} <i>${k == 'all' ? state.staff.length : state.staff.filter((s) => s.cat == k).length}</i></button>`)}</div>
  <div class="tw"><table><thead><tr><th>Name</th><th>Category</th><th class="c-sm">Contact</th><th class="c-md">Started</th><th>Holiday Left</th><th class="n c-sm st-n">Jobs</th><th class="n c-md st-n">Open Calls</th>${Ad ? raw('<th class="n c-md">Salary</th>') : ''}<th class="ac"></th></tr></thead><tbody>${L.length ? L.map(row) : raw('<tr><td colspan="9" class="empty">No staff match.</td></tr>')}</tbody></table></div>`);
}
export function editStaff(id) {
  if (!need('manage', 'Editing staff')) return;
  const x = state.staff.find((u) => u.id == id);
  form(
    x ? 'Edit ' + x.name : 'Add Staff Member',
    [
      { k: 'name', l: 'Name', req: 1 },
      { k: 'cat', l: 'Category', t: 'select', o: SCATS, req: 1 },
      { k: 'role', l: 'Job Title' },
      { k: 'team', l: 'Team', t: 'select', o: [['', 'None'], 'Team A', 'Team B'] },
      { k: 'start', l: 'Start Date', t: 'date' },
      { k: 'phone', l: 'Phone', t: 'tel', max: 30 },
      { k: 'email', l: 'Email', t: 'email' },
      {
        k: 'allow',
        l: 'Base Holiday Allowance (Days)',
        t: 'number',
        max: 60,
        dp: 0,
        hint: '25 is standard. Service days are added automatically.',
      },
      { k: 'pension', l: 'Pension Extra (Days)', t: 'number', max: 10, dp: 0 },
      { k: 'carry', l: 'Carried Over From Last Year (Days)', t: 'number', max: 20, dp: 1 },
      { k: 'salary', l: 'Annual Salary (£)', t: 'number', max: 1e6 },
    ],
    x || { allow: 25, pension: 0, carry: 0, team: '', cat: uiState.staff.c != 'all' ? uiState.staff.c : 'Office' },
    (o) => {
      const old = x && x.name;
      if (x) repos.staff.changed(Object.assign(x, o));
      else {
        repos.staff.add({ id: shortId('U'), ...o });
        celebrate('Staff Member Added', o.name);
      }
      if (old && old != o.name) renamePerson(old, o.name);
      audit(x ? 'Staff edited' : 'Staff added', o.name, old && old != o.name ? 'Renamed from ' + old : '');
    }
  );
}
