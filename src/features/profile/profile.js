/* features/profile/profile: My Details: name, contact numbers and emergency contacts. */
import { ROLES } from '../../config/roles.js';
import { $, esc } from '../../core/dom.js';
import { initials } from '../../core/format.js';
import { ICONS, svg } from '../../core/icons.js';
import { SAFE } from '../../data/sanitize.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { state } from '../../data/state.js';
import { me, renamePerson } from '../../domain/people.js';
/* (v19.18.35, the owner's rule) the picture in My Details has the same colour as in the side menu and Messages */
import { avColour } from '../messages/messages.js';
import { ROLE } from '../../data/session.js';
import { can } from '../../domain/permissions.js';
import { MARK, fieldErr } from '../../ui/forms/form.js';
import { doneIn, openModal } from '../../ui/modal.js';
import { render } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';

/* ---- my details: name, contact info. Job role, team, start date are admin-only ---- */
export function editProfile() {
  const p = state.profile,
    m = me() || {},
    adm = can('manage'),
    nm = nameParts(p),
    lk = (t) => MARK(0, 1);
  openModal(
    `<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><div class="pf"><span class="av2 mav ${esc(avColour(p.name || USER))}">${esc(initials(p.name || USER))}</span><div><h2 style="margin:0">My Details</h2><span class="muted">${esc(ROLES[ROLE].n)}</span></div></div>
  <div class="grid">
   <div class="ff"><label for="p_first">First Name${MARK(1)}</label><input id="p_first" maxlength="40" autocomplete="given-name" value="${esc(nm.first)}"></div>
   <div class="ff"><label for="p_last">Last Name${MARK(1)}</label><input id="p_last" maxlength="40" autocomplete="family-name" value="${esc(nm.last)}"></div>
   <div class="ff"><label for="p_email">Email${MARK(1)}</label><input id="p_email" class="nocap" type="email" maxlength="120" value="${esc((window.SSO && SSO.email) || p.email || m.email || '')}" ${window.SSO && SSO.email ? 'readonly' : ''}>${window.SSO && SSO.email ? '<span class="hint">From your Microsoft 365 sign-in</span>' : ''}</div>
   <div class="ff"><label for="p_phone">Mobile${MARK(1)}</label><input id="p_phone" type="tel" maxlength="30" autocomplete="tel" value="${esc(p.mobile || p.phone || m.phone || '')}"></div>
   <details class="full pfe" id="p_emd"><summary><span class="pfe-t">Emergency Contacts <span class="muted">(Up To 2)</span></span><span class="pfe-s">${esc(emerSum(emerList(p)))}</span><span class="pfe-c" aria-hidden="true"></span></summary><div id="p_emer">${emerRows(emerList(p))}</div></details>
   <div class="ff full"><label for="p_sig">Email Signature / Sign-Off</label><textarea id="p_sig" rows="2" maxlength="400">${esc(p.signature || '')}</textarea></div>
   <div class="ff full pf4w">
   <div class="ff"><label for="p_role">Job Role ${adm ? '' : lk('Admin only')}</label><input id="p_role" maxlength="60" value="${esc(m.role || '')}" ${adm ? '' : 'readonly'}></div>
   <div class="ff"><label for="p_team">Team ${adm ? '' : lk('Admin only')}</label>${adm ? `<select id="p_team">${['', 'Team A', 'Team B'].map((t) => `<option ${t == (m.team || '') ? 'selected' : ''} value="${esc(t)}">${esc(t || 'None')}</option>`).join('')}</select>` : `<input id="p_team" readonly value="${esc(m.team || 'None')}">`}</div>
   <div class="ff"><label for="p_start">Start Date ${adm ? '' : lk('Admin only')}</label><input id="p_start" type="date" value="${esc(m.start || '')}" ${adm ? '' : 'readonly'}></div>
   <div class="ff"><label for="p_allow">Holiday Allowance ${adm ? '' : lk('Admin only')}</label><input id="p_allow" type="number" min="0" max="60" value="${esc(m.allow ?? '')}" ${adm ? '' : 'readonly'}></div>
   </div>
  </div>
  ${m.id ? '' : '<p class="warn">Your name is not linked to a staff record yet. An administrator can add you under Staff.</p>'}
  <div class="mact"><button class="btn ghost l" data-act="swRole">${svg(ICONS.switch)}Switch Account</button><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn" data-act="saveProfile">Save Details</button></div>`,
    'md'
  );
}
/** first and last name: kept apart since v19.3; older details only had one name, split at the first space */
export const nameParts = (p) => {
  if (p.first != null || p.last != null) return { first: p.first || '', last: p.last || '' };
  const w = String(p.name || '')
    .trim()
    .split(/\s+/);
  return { first: w[0] || '', last: w.slice(1).join(' ') };
};
/* (v19.18.96, the owner's request) emergency contacts: two people, always shown, each with a first and last name,
   how they know you and a number. Older details kept one name ("n"); it is split at the first space. */
export const EMER_MAX = 2;
export const emerList = (p) =>
  (Array.isArray(p.emer) ? p.emer : p.emergency ? [{ n: p.emergency, r: '', t: '' }] : [])
    .slice(0, EMER_MAX)
    .map((e) => {
      if (e.f != null || e.l != null) return e;
      const w = String(e.n || '')
        .trim()
        .split(/\s+/);
      return { ...e, f: w[0] || '', l: w.slice(1).join(' ') };
    });
/** (v19.18.100, the owner's request) the closed dropdown says who is set: "Sample Person, Sample Two" */
export const emerSum = (L) => {
  const n = L.map((e) => [e.f, e.l].filter(Boolean).join(' ') || e.n).filter(Boolean);
  return n.length ? n.join(', ') : 'None Added';
};
export const emerRows = (L) =>
  Array.from({ length: EMER_MAX }, (_, i) => L[i] || {})
    .map(
      (e, i) =>
        `<div class="emr"><span class="ff"><input id="pe_f${i}" maxlength="40" placeholder="First Name" aria-label="Emergency Contact ${i + 1} First Name" value="${esc(e.f || '')}"></span><span class="ff"><input id="pe_l${i}" maxlength="40" placeholder="Last Name" aria-label="Emergency Contact ${i + 1} Last Name" value="${esc(e.l || '')}"></span><span class="ff"><input id="pe_r${i}" maxlength="40" placeholder="Relationship" aria-label="Emergency Contact ${i + 1} Relationship" value="${esc(e.r || '')}"></span><span class="ff"><input id="pe_t${i}" type="tel" maxlength="30" placeholder="Phone Number" aria-label="Emergency Contact ${i + 1} Phone Number" value="${esc(e.t || '')}"></span></div>`
    )
    .join('');
/** the emergency contacts typed in; a row left empty is not kept */
export function emerRead() {
  const o = [];
  for (let i = 0; i < EMER_MAX; i++) {
    const g = (k) => SAFE.text(($('#pe_' + k + i) || {}).value, 60),
      e = { f: g('f'), l: g('l'), r: g('r'), t: g('t'), i };
    e.n = [e.f, e.l].filter(Boolean).join(' ');
    if (e.n || e.r || e.t) o.push(e);
  }
  return o;
}
export function saveProfile() {
  const v = (i) => SAFE.text(($('#' + i) || {}).value, i == 'p_sig' ? 400 : 120),
    p = state.profile,
    m = me();
  const first = SAFE.text(($('#p_first') || {}).value, 40),
    last = SAFE.text(($('#p_last') || {}).value, 40),
    name = [first, last].filter(Boolean).join(' '),
    bad = (id, m) => {
      /* a mistake in an emergency contact opens the dropdown so the box can be seen */
      if (/^pe_/.test(id) && $('#p_emd')) $('#p_emd').open = true;
      const e = $('#' + id);
      if (e) fieldErr(e, m);
      else toast(m);
    };
  if (!first) {
    bad('p_first', 'Enter your first name');
    return;
  }
  if (!last) {
    bad('p_last', 'Enter your last name');
    return;
  }
  const em = (window.SSO && SSO.email) || v('p_email');
  if (!em) {
    bad('p_email', 'Enter your work email');
    return;
  }
  if (!SAFE.email(em)) {
    bad('p_email', 'That email address does not look right');
    return;
  }
  const ph = v('p_phone');
  if (!ph) {
    bad('p_phone', 'Enter your mobile number');
    return;
  }
  const E = emerRead();
  for (const e of E) {
    if (!e.f) {
      bad('pe_f' + e.i, 'Enter the first name of emergency contact ' + (e.i + 1));
      return;
    }
    if (!e.t) {
      bad('pe_t' + e.i, 'Enter a phone number for ' + e.n);
      return;
    }
  }
  const old = p.name;
  Object.assign(p, {
    name,
    first,
    last,
    email: em,
    phone: ph,
    mobile: ph,
    emer: E.map(({ i, ...e }) => e),
    emergency: E.map((x) => [x.n, x.r ? '(' + x.r + ')' : '', x.t].filter(Boolean).join(' ')).join('; '),
    signature: v('p_sig'),
  });
  if (m) {
    p.sid = m.id;
    Object.assign(m, { name, email: em || m.email, phone: p.phone || m.phone });
    if (can('manage')) {
      m.role = v('p_role') || m.role;
      m.team = v('p_team') == 'None' ? '' : v('p_team');
      m.start = SAFE.date(v('p_start')) || m.start;
      const al = SAFE.num(v('p_allow'), { max: 60, dp: 0 });
      if (al != null) m.allow = al;
    }
  }
  if (old != name) renamePerson(old, name);
  audit('Profile updated', name, old != name ? 'Renamed from ' + old : '');
  store();
  render();
  doneIn('Your details are saved');
}
