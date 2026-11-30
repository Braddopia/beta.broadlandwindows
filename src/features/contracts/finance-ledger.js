/* features/contracts/finance-ledger: the Finance tab's full list of charges and payments, laid out like AdminBase
   (v19.18.23, the owner's choice). Charges are typed here (`fin`); payments are added with Make A Payment and show
   in the list on their own. Beside the list are AdminBase's totals: net, VAT, gross, paid, outstanding, invoiced,
   deposit due, and the value reported once lines marked "excl from reports" are taken off.
   Once a contract has charge lines, its contract value is their gross total (set on saving). */
import { onClick } from '../../core/actions.js';
import { fd, today } from '../../core/dates.js';
import { $, $$ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { initials, money } from '../../core/format.js';
import { SAFE } from '../../data/sanitize.js';
import { company } from '../../data/company.js';
import { can } from '../../domain/permissions.js';
import { VAT_CODES, ledgerLines, ledgerTotals } from '../../domain/ledger.js';
import { recordWin } from '../records/record-window.js';
import { finSum } from './finance-step.js';
import { toast } from '../../ui/toast.js';

const std = (v) => +(v.vatRate ?? company.vat ?? 20) || 20;
const fv = (k) => {
  const e = $('#f_' + k);
  return e ? e.value : recordWin && recordWin.v[k];
};

export function ledgerTab(W) {
  return String(html`<section class="rg wide fin-led"><div id="abFin">${ledgerGrid(W)}</div></section>`);
}
function ledgerGrid(W) {
  const v = W.v,
    F = (v.fin = v.fin || []),
    s = std(v),
    L = ledgerLines(F, v.pay, s),
    T = ledgerTotals(F, v.pay, {
      val: +fv('value') || +v.value || 0,
      std: s,
      dep: +fv('deposit') || 0,
      paidSoFar: fv('paid') != null && fv('paid') !== '' ? +fv('paid') : null,
    }),
    adm = can('money');
  const sel = (x) =>
    html`<select class="fl" data-i="${x.i}" data-f="vc" aria-label="VAT code, line ${x.i + 1}">${VAT_CODES.map(([c, l]) => html`<option value="${c}"${c == (x.vc || 'T1') ? raw(' selected') : ''}>${c} ${l}</option>`)}</select>`;
  const inp = (x, f, w, type) =>
    html`<input class="fl${type == 'number' ? ' n' : ''}" data-i="${x.i}" data-f="${f}" ${raw(type ? `type="${type}"` : `maxlength="${w}"`)}${type == 'number' ? raw(' step="any" min="0"') : ''} value="${x[f] ?? ''}" aria-label="${f}, line ${x.i + 1}">`;
  const tick = (x, f, label) =>
    html`<input class="fl" type="checkbox" data-i="${x.i}" data-f="${f}" aria-label="${label}, line ${x.i + 1}"${x[f] ? raw(' checked') : ''}>`;
  const row = (x, n) =>
    x.kind == 'payment'
      ? html`<tr class="fl-pay"><td class="ln">${n}</td><td>${fd(x.date)}</td><td>${initials(x.ini)}</td><td><span class="tag g">Paid</span> ${x.det}</td><td class="n"></td><td class="n">${money(x.paid)}</td><td>T9</td><td class="n">0</td><td class="n">${money(0)}</td><td class="n">${money(x.gross)}</td><td>${x.inv}</td><td></td><td></td><td class="c"></td><td class="c"></td><td>${adm ? html`<button type="button" class="mini del" ${raw(onClick('recPayDel', x.i))} aria-label="Remove this payment">&times;</button>` : ''}</td></tr>`
      : html`<tr><td class="ln">${n}</td><td><input class="fl" type="date" data-i="${x.i}" data-f="date" value="${x.date || ''}" aria-label="Date, line ${x.i + 1}"></td><td>${inp(x, 'ini', 6)}</td><td>${inp(x, 'det', 120)}</td><td>${inp(x, 'chg', 0, 'number')}</td><td class="n"></td><td>${sel(x)}</td><td class="n">${x.pct}</td><td class="n">${money(x.vat)}</td><td class="n"><b>${money(x.gross)}</b></td><td>${inp(x, 'inv', 20)}</td><td>${inp(x, 'nom', 10)}</td><td>${inp(x, 'dept', 20)}</td><td class="c">${tick(x, 'xr', 'Excl from reports')}</td><td class="c">${tick(x, 'xc', 'Excl from commission')}</td><td><button type="button" class="mini del" ${raw(onClick('finDel', x.i))} aria-label="Remove line">&times;</button></td></tr>`;
  const k = (l, val, cls) => html`<div class="${cls || ''}"><dt>${l}</dt><dd>${val}</dd></div>`;
  return html`<h4><span>Finance Lines</span><small class="muted">${L.length} line${L.length == 1 ? '' : 's'}</small></h4>
  <dl class="fl-tot">${k('Net Contract Value', money(T.net))}${k('VAT Total', money(T.vat))}${k('Gross Contract Value', money(T.gross), 'b')}${k('Amount Paid (' + T.paidPct + '%)', money(T.paid))}${k('Amount Outstanding', money(T.outstanding), T.outstanding > 0 ? 'b r' : 'b')}${k('Total Amount Invoiced (Gross)', money(T.invoiced))}${k('Deposit Due', money(T.depositDue))}${k('Excl From Reports Only', money(T.excl))}${k('Reported Value', money(T.reported))}</dl>
  <div class="abt" role="toolbar" aria-label="Finance lines"><button type="button" class="abt-w" data-act="finAdd">+ Add Charge</button><button type="button" class="abt-w" data-act="finDefault"${F.length ? raw(' disabled') : ''}>Default</button><span class="abt-n">${T.fromLines ? 'The contract value is the gross total of the charges' : 'No charges yet: Default adds the contract value as one charge'}</span></div>
  <div class="abgrid flg"><table class="plt"><thead><tr><th>Line No</th><th>Date</th><th>Initials</th><th>Details</th><th class="n">£ Charged</th><th class="n">£ Paid</th><th>VAT Code</th><th class="n">% VAT</th><th class="n">£ VAT</th><th class="n">£ Gross</th><th>Inv No / Ref</th><th>Nom Code</th><th>Dept</th><th class="c">Excl From Reports</th><th class="c">Excl From Comms</th><th><span class="sr">Remove</span></th></tr></thead><tbody>${
    L.length
      ? L.map((x, n) => row(x, n + 1))
      : raw('<tr><td colspan="16" class="empty">No charges or payments yet.</td></tr>')
  }</tbody></table></div>`;
}

/** the charge lines as typed */
export function readFin() {
  const F = (recordWin.v.fin || []).map((x) => ({ ...x }));
  $$('#mbox .fl').forEach((e) => {
    const x = F[+e.dataset.i];
    if (!x) return;
    const f = e.dataset.f;
    x[f] =
      f == 'xr' || f == 'xc'
        ? e.checked
        : f == 'chg'
          ? (SAFE.num(e.value, { min: -1e7, max: 1e7, dp: 2 }) ?? 0)
          : f == 'date'
            ? SAFE.date(e.value) || ''
            : f == 'vc'
              ? VAT_CODES.some((c) => c[0] == e.value)
                ? e.value
                : 'T1'
              : SAFE.text(e.value, f == 'det' ? 120 : 20);
  });
  return F;
}
/** the contract value from its charge lines (gross), or null when it has none */
export function finValue(fin, vatRate) {
  const T = ledgerTotals(fin, [], { std: +vatRate || 20 });
  return T.fromLines ? T.gross : null;
}
export function finRedraw() {
  const p = $('#abFin');
  if (!p) return;
  recordWin.v.fin = readFin();
  const a = document.activeElement,
    sel = a && p.contains(a) && a.dataset.f ? `.fl[data-i="${a.dataset.i}"][data-f="${a.dataset.f}"]` : '';
  /* the contract value follows the charges straight away, so the totals at the top agree */
  const g = finValue(recordWin.v.fin, fv('vatRate')),
    vb = $('#f_value');
  if (g != null && vb && +vb.value != g) {
    vb.value = g;
    finSum();
  }
  p.innerHTML = String(ledgerGrid(recordWin));
  if (sel && p.querySelector(sel)) p.querySelector(sel).focus();
}
export function finAdd() {
  recordWin.v.fin = readFin();
  recordWin.v.fin.push({ date: today(), ini: initials(USER), det: '', chg: 0, vc: 'T1' });
  recordWin.dirty = 1;
  finRedraw();
  const e = $$('#abFin .fl[data-f=det]').pop();
  if (e) e.focus();
}
/** one charge for the contract value before VAT, as AdminBase's Default does */
export function finDefault() {
  const v = recordWin.v,
    val = +fv('value') || +v.value || 0,
    s = std(v);
  if (!val) return toast('Put the contract value on the Money card first');
  recordWin.v.fin = [
    {
      date: today(),
      ini: initials(USER),
      det: 'Contract Value',
      chg: Math.round((val / (1 + s / 100)) * 100) / 100,
      vc: 'T1',
    },
  ];
  recordWin.dirty = 1;
  finRedraw();
}
export function finDel(i) {
  const F = readFin(),
    gone = F[i];
  if (!gone) return;
  F.splice(i, 1);
  recordWin.v.fin = F;
  recordWin.dirty = 1;
  finRedraw();
  toast('Line removed', {
    action: {
      label: 'Undo',
      run: () => {
        const G = readFin();
        G.splice(i, 0, gone);
        recordWin.v.fin = G;
        finRedraw();
      },
    },
  });
}
/** a charge or VAT code changed: the VAT, gross and totals follow */
export function finChange(e) {
  const t = e.target;
  if (t.classList && t.classList.contains('fl') && /chg|vc|xr|inv/.test(t.dataset.f)) finRedraw();
}
