/* features/suppliers/supplier-people: (v19.18.108, the owner's request) as many people at a supplier as needed, each
   with a role (CEO, Area Sales Rep, Technical, Support...), name, phone and email. Typed on Edit Supplier, People, and
   shown on the supplier window's People tab as a contact tree, top of the company first. */
import { SUP_ROLES, SUP_TIERS } from '../../config/constants.js';
import { onClick, onEvent } from '../../core/actions.js';
import { $, $$ } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { svg } from '../../core/icons.js';
import { SAFE } from '../../data/sanitize.js';
import { BOARD_SHOW } from '../../domain/supplier-board.js';
import { fieldControl } from '../../ui/forms/fields.js';
import { WZ } from '../../ui/forms/wizard.js';

export const PPL_MAX = 40;
/* (v19.18.113) job, note and board are for the printed Contact Board (supplier-board.js) */
const blank = () => ({ role: '', name: '', tel: '', email: '', job: '', note: '', board: '' });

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
        job: SAFE.text(v('job'), 40),
        note: SAFE.text(v('note'), 30),
        board: BOARD_SHOW.includes(v('board')) ? v('board') : BOARD_SHOW[0],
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

const BOARD_LABEL = { Show: 'Show', 'Contact Second': 'Contact Second', 'Leave Off': 'Leave Off' },
  BOARD_TAG = { 'Contact Second': 'Contact Second', 'Leave Off': 'Off Board' };
/* (v19.18.114, the owner's request: the step was cluttered) a person is one quiet line, their name and what they do;
   clicking it opens their boxes, one person at a time */
function lineH(p, i) {
  const what = p.job || p.role,
    tag = i ? BOARD_TAG[p.board] : 'Main Contact';
  return html`<span class="ppl-w"><b class="${p.name ? '' : 'nocap'}">${p.name || p.email || 'New Person'}</b>${what ? html`<small>${what}</small>` : ''}</span>${tag ? html`<span class="${i ? 'tag n' : 'tag'}">${tag}</span>` : ''}${raw(svg('M6 9l6 6 6-6'))}`;
}
function rowH(p, i, open) {
  const n = i + 1,
    box = (f, val) =>
      html`<div class="ff"><label for="${'ppl_' + f.k + '_' + i}">${f.l}</label>${raw(
        fieldControl(f, val, { id: 'ppl_' + f.k + '_' + i }).replace(/^<(input|select)/, '<$1 data-f="' + f.k + '"')
      )}</div>`;
  return html`<details class="ppl-r" name="ppl"${raw(open ? ' open' : '')} ${raw(onEvent('oninput', 'supPplLook', i))}><summary>${lineH(p, i)}</summary><div class="ppl-e"><div class="grid">${box({ k: 'name', l: 'Name', max: 60 }, p.name)}${box({ k: 'role', l: 'Role', t: 'select', o: [['', 'Pick A Role'], ...SUP_ROLES] }, p.role)}${box({ k: 'tel', l: 'Phone', t: 'tel', max: 30 }, p.tel)}${box({ k: 'email', l: 'Email', t: 'email', max: 120 }, p.email)}</div>
    <h4>On The Contact Board</h4><div class="grid ppl-b">${box({ k: 'job', l: 'Contact Them For', max: 40, ph: 'e.g. Orders' }, p.job)}${box({ k: 'note', l: 'Short Note', max: 30, ph: 'e.g. Ext. 415' }, p.note)}${box({ k: 'board', l: 'Show Or Leave Off', t: 'select', o: BOARD_SHOW.map((o) => [o, BOARD_LABEL[o]]) }, p.board || BOARD_SHOW[0])}</div>
    <div class="ppl-a">${i ? html`<button type="button" class="btn ghost sm up" aria-label="Move person ${n} up" ${raw(onClick('supPplUp', i))}>Move Up</button>` : ''}<button type="button" class="btn ghost sm red-t" aria-label="Remove person ${n}" ${raw(onClick('supPplDel', i))}>Remove</button></div></div></details>`;
}
/** Edit Supplier, People: the list of people under the main contact */
export function pplEditH(v) {
  const P = Array.isArray(v.people) ? v.people : supPeople(v),
    L = P.length ? P : [blank()];
  return String(
    html`<div class="ppl"><p class="hint ppl-n">Click a person to change their details.</p><div id="supPpl">${L.map((p, i) => rowH(p, i, !P.length))}</div><button type="button" class="btn ghost sm" ${raw(onClick('supPplAdd'))}>Add Person</button></div>`
  );
}
/** draw the list again with person `open` open (-1: everyone closed) */
function redraw(L, open = -1) {
  WZ.v.people = L;
  const el = $('#supPpl');
  if (el) el.innerHTML = String(html`${(L.length ? L : [blank()]).map((p, i) => rowH(p, i, i == open || !L.length))}`);
}
/** the closed line follows what is typed in the boxes under it */
export function supPplLook(i) {
  const r = $$('#supPpl .ppl-r')[i];
  if (r) r.querySelector('summary').innerHTML = String(lineH(pplTyped()[i], i));
}
/** open the first person the step's check is about */
export function pplOpenBad() {
  const i = pplTyped().findIndex((p) => (p.name || p.tel || p.email) && pplCheck([p]));
  $$('#supPpl .ppl-r').forEach((r, j) => (r.open = j == i));
}
/** every row as typed, empty ones too */
const pplTyped = () =>
  $$('#supPpl .ppl-r').map((r) =>
    Object.fromEntries(
      Object.keys(blank()).map((f) => [f, (r.querySelector('[data-f="' + f + '"]') || {}).value || ''])
    )
  );
export function supPplAdd() {
  if (!WZ) return;
  const L = pplTyped();
  if (L.length >= PPL_MAX) return;
  redraw([...L, blank()], L.length);
  const last = $$('#supPpl .ppl-r [data-f=name]')[L.length];
  if (last) last.focus();
}
export function supPplDel(i) {
  if (!WZ) return;
  const L = pplTyped();
  L.splice(i, 1);
  redraw(L);
}

/** (v19.18.113) move a person up one place: the first person is the main contact, and the board keeps this order */
export function supPplUp(i) {
  if (!WZ || !(i > 0)) return;
  const L = pplTyped();
  if (!L[i]) return;
  L.splice(i - 1, 0, L.splice(i, 1)[0]);
  redraw(L, i - 1);
  const b = $$('#supPpl .ppl-r')[i - 1];
  if (b) (b.querySelector('.up') || b.querySelector('summary')).focus();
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
