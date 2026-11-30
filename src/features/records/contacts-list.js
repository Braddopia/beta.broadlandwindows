/* features/records/contacts-list: the people to deal with for a customer, as AdminBase lists them (v19.18.23, the
   owner's choice): name, position or role, email and phone, with one of them the default. Shown in the Customer And
   Addresses window of a lead or contract and saved with it (`contacts`). A building company, for example, has a site
   manager, a buyer and accounts. */
import { onClick } from '../../core/actions.js';
import { $, $$ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { SAFE } from '../../data/sanitize.js';
import { recordWin } from './record-window.js';
import { toast } from '../../ui/toast.js';

const F = [
  ['name', 'Contact Name', 60],
  ['role', 'Position / Role', 40],
  ['email', 'Email Address', 80],
  ['tel', 'Phone', 30],
];
export function ctCard(W) {
  return String(html`<section class="rg wide ct-card"><div id="abCts">${ctGrid(W)}</div></section>`);
}
function ctGrid(W) {
  const L = (W.v.contacts = W.v.contacts || []);
  const inp = (x, i, [f, h, max]) =>
    html`<td><input class="ct" data-i="${i}" data-f="${f}" ${raw(f == 'email' ? 'type="email"' : f == 'tel' ? 'type="tel"' : '')} maxlength="${max}" value="${x[f] || ''}" aria-label="${h}, contact ${i + 1}"></td>`;
  return html`<h4><span>Contacts</span><small class="muted">${L.length ? L.length + ' contact' + (L.length == 1 ? '' : 's') : ''}</small></h4>
  <div class="abt" role="toolbar" aria-label="Contacts"><button type="button" class="abt-w" data-act="ctAdd">+ New Contact</button><span class="abt-n">The default contact is the one to deal with first</span></div>
  <div class="abgrid ctg"><table class="plt"><thead><tr>${F.map(([, h]) => html`<th>${h}</th>`)}<th class="c">Default</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${
    L.length
      ? L.map(
          (x, i) =>
            html`<tr class="${x.def ? 'ct-def' : ''}">${F.map((f) => inp(x, i, f))}<td class="c"><input type="radio" name="ctDef" class="ct" data-i="${i}" data-f="def" aria-label="Default contact, ${x.name || 'contact ' + (i + 1)}"${x.def ? raw(' checked') : ''}></td><td class="ct-a">${SAFE.email(x.email) ? html`<a class="mini" href="mailto:${x.email}">Email</a>` : ''}<button type="button" class="mini del" ${raw(onClick('ctDel', i))} aria-label="Remove contact ${i + 1}">&times;</button></td></tr>`
        )
      : raw(
          `<tr><td colspan="${F.length + 2}" class="empty">No named contacts. Press New Contact to add a site manager, buyer or anyone else to deal with.</td></tr>`
        )
  }</tbody></table></div>`;
}
/** the contacts as typed; exactly one is the default when there are any */
export function readCts() {
  const L = (recordWin.v.contacts || []).map((x) => ({ ...x }));
  $$('#mbox .ct').forEach((e) => {
    const x = L[+e.dataset.i];
    if (!x) return;
    const f = e.dataset.f;
    if (f == 'def') x.def = e.checked;
    else if (f == 'email') x.email = SAFE.text(e.value, 80).replace(/\s+/g, '');
    else if (f == 'tel') x.tel = SAFE.text(e.value, 30);
    else x[f] = SAFE.text(e.value, (F.find((y) => y[0] == f) || [])[2] || 60);
  });
  const K = L.filter((x) => x.name || x.email || x.tel);
  if (K.length && !K.some((x) => x.def)) K[0].def = true;
  return L;
}
function redraw() {
  const p = $('#abCts');
  if (p) p.innerHTML = String(ctGrid(recordWin));
  recordWin.dirty = 1;
}
export function ctAdd() {
  const L = (recordWin.v.contacts = readCts());
  L.push({ name: '', role: '', email: '', tel: '', def: !L.length });
  redraw();
  const e = $$('#abCts .ct[data-f=name]').pop();
  if (e) e.focus();
}
export function ctDel(i) {
  const L = readCts(),
    gone = L[i];
  if (!gone) return;
  L.splice(i, 1);
  if (gone.def && L.length) L[0].def = true;
  recordWin.v.contacts = L;
  redraw();
  toast('Contact removed', {
    action: {
      label: 'Undo',
      run: () => {
        const M = readCts();
        if (gone.def) M.forEach((x) => (x.def = false));
        M.splice(i, 0, gone);
        recordWin.v.contacts = M;
        redraw();
      },
    },
  });
}
/** picking the default contact moves the highlight to that row */
export function ctChange(e) {
  const t = e.target;
  if (!(t.classList && t.classList.contains('ct') && t.dataset.f == 'def')) return;
  $$('#abCts tbody tr').forEach((r) => r.classList.toggle('ct-def', !!r.querySelector('input[data-f=def]:checked')));
}
