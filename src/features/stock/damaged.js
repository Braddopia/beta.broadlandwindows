/* features/stock/damaged: (v19.18.44, the owner's request) Inventory, Damaged: every damaged item reported from the
   phone (Report Damaged Item For Job), kept to look back on. Open reports first; the office marks one Sorted when it
   is dealt with (it leaves the bell then), and can open it again. Reports are their own list (state.damage), never
   stock movements. */
import { onClick } from '../../core/actions.js';
import { html, raw } from '../../core/html.js';
import { fd } from '../../core/dates.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { damage as damageRepo } from '../../data/repository.js';
import { state } from '../../data/state.js';
import { can } from '../../domain/permissions.js';
import { need } from '../auth/session.js';
import { pagerH, paginate } from '../../ui/components/table.js';
import { gallery } from '../../ui/forms/photos.js';
import { askYes } from '../../ui/modal.js';
import { render } from '../../ui/shell/router.js';
import { uiState } from '../../ui/ui-state.js';
import { toast } from '../../ui/toast.js';

/** (v19.18.90, the owner's request) a report's Complaint Number, counted like the Stock ID with R for Report: R-0001,
    R-0002, ... (the few made as "1-0001" on v19.18.89 read as R-0001; reports made before numbers began have none) */
export const complaintNo = (d) => String((d && d.no) || '').replace(/^1-/, 'R-');
export function nextComplaintNo() {
  const n = Math.max(0, ...(state.damage || []).map((d) => +((/^R-(\d+)$/.exec(complaintNo(d)) || [])[1] || 0)));
  return 'R-' + String(n + 1).padStart(4, '0');
}
/** the reports, newest first, with the filter applied: 'open', 'done' or 'all' */
export function dmgList(f = uiState.dmg.f) {
  return (state.damage || [])
    .filter((d) => f == 'all' || (f == 'done' ? !!d.done : !d.done))
    .slice()
    .sort((a, b) => (+b.at || 0) - (+a.at || 0));
}
const when = (d) => {
  const t = +d.at ? new Date(+d.at).toISOString().slice(0, 10) : '';
  return [t ? fd(t) : '', d.time || ''].filter(Boolean).join(' ');
};
/** the Damaged tab; `nav` is Inventory's bar (Products / Movements / Stock Take / Damaged) */
export function vDamaged(nav, tools) {
  const F = uiState.dmg,
    all = state.damage || [],
    open = all.filter((d) => !d.done).length,
    L = dmgList(),
    pg = paginate(F, L),
    office = can('money');
  const ch = (v, t, n) =>
    html`<button class="chip ${F.f == v ? 'on' : ''}" ${raw(onClick('setUI', 'dmg.f', v))}>${t}${n != null ? html` <i>${n}</i>` : ''}</button>`;
  return String(html`<div class="head"><div><h1>Inventory</h1><span class="muted">Damaged items reported for jobs</span></div><div class="tools">${raw(tools)}</div></div>${raw(nav)}
  <div class="invbar"><div class="inv-chips">${ch('open', 'Open', open)}${ch('done', 'Sorted', all.length - open)}${ch('all', 'All', all.length)}</div></div>
  <div class="tw"><table class="ptb fx t-inv t-dmg"><thead><tr><th class="m-when">Reported</th><th class="d-no">Complaint No</th><th class="i-item">Product</th><th class="d-job">Job</th><th class="d-qty">Qty</th><th class="d-why">What Is Wrong</th><th class="m-by c-sm">By</th><th class="m-st">Status</th><th class="ac"><span class="sr">Actions</span></th></tr></thead><tbody>${
    pg.rows.length
      ? pg.rows.map(
          (d) =>
            html`<tr class="${d.done ? 'm-faded' : ''}"><td class="m-when">${when(d)}</td><td class="d-no">${complaintNo(d) || '-'}</td><td class="i-item"><b>${d.code}</b>${d.cIn || d.cOut ? html`<small>${[d.cIn && 'In ' + d.cIn, d.cOut && 'Out ' + d.cOut].filter(Boolean).join(' · ')}</small>` : ''}</td><td class="d-job">${d.jobName ? html`<b>${d.jobName}</b><small>${d.job}</small>` : d.job}</td><td class="d-qty">${String(d.qty)}</td><td class="d-why" title="${d.why || ''}"><span>${d.why}</span>${(d.photos || []).length ? raw(gallery(d.photos)) : ''}</td><td class="m-by c-sm">${d.by}</td><td class="m-st">${d.done ? html`<span class="tag g" title="${d.doneBy ? 'By ' + d.doneBy : ''}">Sorted</span>` : html`<span class="tag r">Open</span>`}</td><td class="ac"><div class="acts r">${
              office
                ? d.done
                  ? html`<button class="mini" ${raw(onClick('dmgDone', d.id, 0))}>Reopen</button>`
                  : html`<button class="mini ok" ${raw(onClick('dmgDone', d.id, 1))}>Mark Sorted</button>`
                : ''
            }${can('manage') ? html`<button class="mini del" ${raw(onClick('dmgDel', d.id))} aria-label="Delete report">&times;</button>` : ''}</div></td></tr>`
        )
      : html`<tr><td colspan="9" class="empty">${F.f == 'open' ? 'No open damage reports.' : 'No damage reports here.'}</td></tr>`
  }</tbody></table></div>${raw(pagerH('dmg', pg, 'reports'))}`);
}
/** mark a report Sorted (it leaves the bell) or open it again */
export function dmgDone(id, on) {
  if (!need('money', 'Sorting damage reports')) return;
  const d = (state.damage || []).find((x) => x.id == id);
  if (!d) return;
  d.done = !!+on;
  if (d.done) {
    d.doneBy = typeof USER == 'string' ? USER : '';
    d.doneAt = Date.now();
  } else {
    delete d.doneBy;
    delete d.doneAt;
  }
  damageRepo.changed(d);
  audit(d.done ? 'Damage report sorted' : 'Damage report reopened', d.code, 'Job ' + d.job);
  store();
  render(true);
  toast(d.done ? 'Marked sorted: ' + d.code + ' for job ' + d.job : 'Reopened: ' + d.code);
}
export function dmgDel(id) {
  if (!need('manage', 'Deleting damage reports')) return;
  const d = (state.damage || []).find((x) => x.id == id);
  if (!d) return;
  askYes('Delete this damage report?', d.qty + ' × ' + d.code + ' for job ' + d.job, 'Delete', () => {
    damageRepo.remove((x) => x.id == id);
    audit('Damage report deleted', d.code, 'Job ' + d.job);
    store();
    render(true);
  });
}
