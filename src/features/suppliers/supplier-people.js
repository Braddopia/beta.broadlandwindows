/* features/suppliers/supplier-people: (v19.18.108, the owner's request) as many people at a supplier as needed, each
   with a role (CEO, Area Sales Rep, Technical, Support...), name, phone and email. Typed on Edit Supplier, People, and
   shown on the supplier window's People tab as a contact tree, top of the company first. */
import { SUP_ROLES, SUP_TIERS } from '../../config/constants.js';
import { onClick } from '../../core/actions.js';
import { $, $$ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { SAFE } from '../../data/sanitize.js';
import { fieldControl } from '../../ui/forms/fields.js';
import { WZ } from '../../ui/forms/wizard.js';

export const PPL_MAX = 40;
const blank = () => ({ role: '', name: '', tel: '', email: '' });

/** the supplier's people; (v19.18.112, the owner's request) the first is the main contact. Older suppliers kept the
    main contact in boxes of its own, one Area Sales Rep and an Alternative Contact: they become people until saved */
export function supPeople(x) {
  let L = Array.isArray(x.people) ? x.people : [];
  if (!Array.isArray(x.people)) {
    if (x.rep || x.repTel) L.push({ role: 'Area Sales Rep', name: x.rep || '', tel: x.repTel || '', email: '' });
    if (x.altContact) L.push({ role: 'Other', name: x.altContact, tel: '', email: '' });
  }
  const nm = String(x.contact || '').toLowerCase();
  if (nm && !L.some((p) => String(p.name || '').toLowerCase() == nm))
    L = [{ role: SUP_ROLES.includes(x.role) ? x.role : 'Other', name: x.contact, tel: '', email: x.email || '' }, ...L];
  return withEmails(L, x);
}
/** the main contact's name, role and email, kept on the supplier too: the supplier cards, search, reports and the
    Contact Book use them */
export function pplMain(L) {
  const p = L[0] || {};
  return { contact: p.name || '', role: p.role || '', email: p.email || '' };
}
/* (v19.18.111, the owner's request) the old Other Emails box is gone: each email kept there is a person until saved */
function withEmails(L, x) {
  const have = new Set(L.map((p) => String(p.email || '').toLowerCase()));
  const extra = String(x.emails || '')
    .split(/\n/)
    .map((e) => e.trim())
    .filter((e) => e && !have.has(e.toLowerCase()) && e.toLowerCase() != String(x.email || '').toLowerCase());
  return extra.length ? [...L, ...extra.map((e) => ({ role: 'Other', name: '', tel: '', email: e }))] : L;
}

/** the rows typed so far, cleaned; rows with nothing in them are left out */
export function pplRead() {
  return $$('#supPpl .ppl-r')
    .map((r) => {
      const v = (f) => (r.querySelector('[data-f="' + f + '"]') || {}).value || '';
      const role = SUP_ROLES.includes(v('role')) ? v('role') : v('role') ? 'Other' : '';
      return {
        role,
        name: SAFE.text(v('name'), 60),
        tel: SAFE.text(v('tel'), 30),
        email: SAFE.text(v('email'), 120),
      };
    })
    .filter((p) => p.name || p.tel || p.email)
    .slice(0, PPL_MAX);
}
/** the step's check: every person has a role and a name (or at least an email), and emails look like emails */
export function pplCheck(L) {
  const i = L.findIndex((p) => !p.name && !p.email);
  if (i > -1) return 'Person ' + (i + 1) + ' needs a name';
  const j = L.findIndex((p) => !p.role);
  if (j > -1) return 'Pick a role for ' + (L[j].name || L[j].email);
  const e = L.find((p) => p.email && !SAFE.email(p.email));
  if (e) return e.email + ' does not look like an email address';
  return '';
}

function rowH(p, i) {
  const n = i + 1,
    box = (f, val, label) =>
      raw(
        fieldControl(f, val, { id: 'ppl_' + f.k + '_' + i, ariaLabel: label + ', person ' + n }).replace(
          /^<(input|select)/,
          '<$1 data-f="' + f.k + '"'
        )
      );
  return html`<div class="ppl-r">${box({ k: 'role', t: 'select', o: [['', 'Role'], ...SUP_ROLES] }, p.role, 'Role')}${box({ k: 'name', max: 60, ph: 'Name' }, p.name, 'Name')}${box({ k: 'tel', t: 'tel', max: 30, ph: 'Phone' }, p.tel, 'Phone')}${box({ k: 'email', t: 'email', max: 120, ph: 'Email' }, p.email, 'Email')}<button type="button" class="mini del" aria-label="Remove person ${n}" ${raw(onClick('supPplDel', i))}>&times;</button></div>`;
}
/** Edit Supplier, People: the list of people under the main contact */
export function pplEditH(v) {
  const P = Array.isArray(v.people) ? v.people : supPeople(v),
    L = P.length ? P : [blank()];
  return String(
    html`<div class="ppl"><p class="hint ppl-n">The first person is the main contact. Add the CEO, Area Sales Rep, Technical, Support and anyone else.</p><div class="ppl-h" aria-hidden="true"><span>Role</span><span>Name</span><span>Phone</span><span>Email</span><span></span></div><div id="supPpl">${L.map(rowH)}</div><button type="button" class="mini" ${raw(onClick('supPplAdd'))}>+ Add Person</button></div>`
  );
}
function redraw(L) {
  WZ.v.people = L;
  const el = $('#supPpl');
  if (el) el.innerHTML = String(html`${(L.length ? L : [blank()]).map(rowH)}`);
}
export function supPplAdd() {
  if (!WZ) return;
  const L = $$('#supPpl .ppl-r').map((r) => {
    const v = (f) => (r.querySelector('[data-f="' + f + '"]') || {}).value || '';
    return { role: v('role'), name: v('name'), tel: v('tel'), email: v('email') };
  });
  if (L.length >= PPL_MAX) return;
  redraw([...L, blank()]);
  const last = $$('#supPpl .ppl-r select');
  if (last.length) last[last.length - 1].focus();
}
export function supPplDel(i) {
  if (!WZ) return;
  const L = $$('#supPpl .ppl-r').map((r) => {
    const v = (f) => (r.querySelector('[data-f="' + f + '"]') || {}).value || '';
    return { role: v('role'), name: v('name'), tel: v('tel'), email: v('email') };
  });
  L.splice(i, 1);
  redraw(L);
}

/** the supplier window's People tab: the main contact, then each level of the company with its people */
export function pplTreeH(x) {
  const L = supPeople(x),
    tel = (t) => String(t || '').replace(/[^\d+]/g, ''),
    card = (p) =>
      html`<div class="ptr-p"><small>${p.role || 'Main Contact'}</small><b>${p.name || p.email}</b>${p.tel ? html`<a href="${'tel:' + tel(p.tel)}">${p.tel}</a>` : ''}${p.email && SAFE.email(p.email) ? html`<a class="nocap" href="${'mailto:' + p.email}">${p.email}</a>` : ''}</div>`;
  /* the first person is the main contact; with no phone of their own, the company's number from the Contact Book */
  const rest = L.slice(1),
    levels = SUP_TIERS.map(([t, roles]) => [t, rest.filter((p) => roles.includes(p.role))]).filter(([, P]) => P.length);
  const main = L[0]
    ? html`<div class="ptr-l ptr-main"><h4>Main Contact</h4><div class="ptr-row">${card({ ...L[0], tel: L[0].tel || x.phone })}</div></div>`
    : '';
  return String(
    html`<div class="ptr">${main}${levels.map(([t, P]) => html`<div class="ptr-l"><h4>${t}</h4><div class="ptr-row">${P.map(card)}</div></div>`)}${
      !L.length
        ? html`<p class="empty">No people yet. Add the CEO, Area Sales Rep, Technical, Support and others in Edit Supplier, People.</p>`
        : ''
    }</div>`
  );
}
