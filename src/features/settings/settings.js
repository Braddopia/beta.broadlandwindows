/* features/settings/settings: The Settings page. */
import { appState, appVersion, installHow, updChecked, updWaiting } from '../app/desktop-app.js';
import { SAVER_CHOICES, saverMinutes } from '../app/screen-saver.js';
import { fieldControl } from '../../ui/forms/fields.js';
import { docCard } from './doc-builder.js';
import { company } from '../../data/company.js';
import { ROLES } from '../../config/roles.js';
import { onClick, onEvent } from '../../core/actions.js';
import { today } from '../../core/dates.js';
import { esc } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { stars } from '../../ui/components/tags.js';
import { reviewFeedLine } from '../home/reviews.js';
import { csvDownload } from '../../ui/download.js';
import { ICONS, svg } from '../../core/icons.js';
import { SAFE } from '../../data/sanitize.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { phRefs, phTidy } from '../../data/photos.js';
import { state } from '../../data/state.js';
import { mailOf, telOf } from '../../domain/customers.js';
import { dAuto } from '../../domain/deliveries.js';
import { numNext } from '../../domain/numbering.js';
import { products, unitOf } from '../../domain/stock.js';
import { ROLE } from '../../data/session.js';
import { can } from '../../domain/permissions.js';
import { need } from '../auth/session.js';
import { leadCsv } from '../leads/leads.js';
import { form } from '../../ui/forms/form.js';
import { lookPop } from '../../ui/shell/looks.js';
import { render } from '../../ui/shell/router.js';
import { setTh, themePick } from '../../ui/shell/theme.js';
import { toast } from '../../ui/toast.js';

/* ==========================================================================
   20 · Settings: my settings (everyone) and company settings (administrators)
   Company details live in S.co and are copied over the CO defaults at start-up,
   so printed documents, invoices and VAT sums all use them.
   ========================================================================== */
export const SET_CO = [
  { k: 'name', l: 'Business name', req: 1, w: 'full', max: 120 },
  { k: 'addr', l: 'Business address', w: 'full', max: 200 },
  { k: 'hours', l: 'Opening hours', w: 'full', max: 160, hint: 'For example: Mon to Fri 9am to 5pm, Sat 10am to 2pm' },
  { k: 'tel', l: 'Main phone', t: 'tel', max: 30 },
  { k: 'web', l: 'Website', t: 'url', max: 120 },
  { k: 'em', l: 'Sales email', t: 'email', max: 120 },
  { k: 'em2', l: 'Second email', t: 'email', max: 120 },
  { k: 'vatNo', l: 'VAT number', max: 30 },
  { k: 'coNo', l: 'Company number', max: 30 },
  { k: 'fensa', l: 'FENSA number', max: 30 },
];
export const SET_MONEY = [
  { k: 'vat', l: 'VAT rate for new contracts (%)', t: 'select', o: ['20', '5', '0'], show: (v) => v + '%' },
  { k: 'depRes', l: 'Deposit for home jobs (% of contract)', t: 'number', max: 100, dp: 0, show: (v) => v + '%' },
  {
    k: 'depCom',
    l: 'Deposit for commercial jobs (% of contract)',
    t: 'number',
    max: 100,
    dp: 0,
    show: (v) => v + '%',
  },
  {
    k: 'terms',
    l: 'Balance due (days after fitting)',
    t: 'number',
    max: 365,
    dp: 0,
    show: (v) => v + ' day' + (v == 1 ? '' : 's') + ' after fitting',
  },
  { k: 'invPrefix', l: 'Invoice number starts with', max: 12 },
  { k: 'bank', l: 'Bank account name', max: 80, w: 'full' },
  { k: 'sort', l: 'Sort code', max: 12 },
  { k: 'acct', l: 'Account number', max: 12 },
];
export function coEdit(title, F) {
  if (!need('manage', 'Company settings')) return;
  form(title, F, { ...company }, (o) => {
    Object.keys(o).forEach((k) => {
      if (typeof o[k] == 'string') o[k] = SAFE.text(o[k], 200);
    });
    state.co = Object.assign(state.co || {}, o);
    Object.assign(company, o);
    audit('Company settings changed', title, F.map((f) => f.l.replace(/ \(.*\)/, '')).join(', '));
    toast(title + ' saved');
  });
}
export function motionSet(on) {
  try {
    localStorage.setItem('bb_rm', on ? '1' : '');
  } catch (e) {}
  document.body.classList.toggle('rm', !!on);
}
/* (v19.18.83, the owner's request: lots of options, not clear enough) one page in plain groups: yours, this
   computer's, the company's set-up, and data and security. Each tool lives in one place only: Account PINs, backups
   and the review scores moved here from the Admin Console. */
const CSV_KINDS = [
  ['leads', 'Leads'],
  ['contracts', 'Contracts'],
  ['calls', 'Service Calls'],
  ['deliveries', 'Deliveries'],
  ['contacts', 'Contact Book'],
  ['stock', 'Stock'],
];
/* a row: its name, a short note (markup the app built) and its buttons (markup the app built) */
const row = (t, s, act) =>
  html`<div class="set-r"><span><b>${t}</b>${s ? html`<small>${raw(s)}</small>` : ''}</span><span class="set-a">${raw(act)}</span></div>`;
const card = (icon, title, body, btn = '', wide = false) =>
  html`<section class="panel set-c${wide ? ' set-w' : ''}"><h2><span class="set-ic">${raw(svg(ICONS[icon]))}</span><span>${title}</span>${raw(btn)}</h2>${raw(body)}</section>`;
const group = (title, note, cards) =>
  html`<h2 class="set-g">${title}<small>${note}</small></h2><div class="set">${cards.filter(Boolean)}</div>`;
/* only what is filled in is shown; the rest is named once underneath so it can be added */
function dl(F) {
  const has = (f) => String(company[f.k] ?? '').trim() !== '',
    lab = (f) => f.l.replace(/ \(.*\)/, ''),
    empty = F.filter((f) => !has(f));
  return html`<dl class="set-dl">${F.filter(has).map((f) => html`<div class="${f.w == 'full' ? 'full' : ''}"><dt>${lab(f)}</dt><dd class="${/em|web/.test(f.k) ? 'nocap' : ''}">${f.show ? f.show(company[f.k]) : String(company[f.k])}</dd></div>`)}</dl>${empty.length ? html`<p class="muted set-n">Not filled in yet: ${empty.map(lab).join(', ')}</p>` : ''}`;
}
const btn = (label, act, ghost = true) =>
  `<button class="btn${ghost ? ' ghost' : ''} sm" data-act="${act}">${label}</button>`;
const fileBtn = (label, act) =>
  `<label class="btn ghost sm" style="cursor:pointer">${label}<input type="file" accept=".json,application/json" hidden data-onchange="${act}" data-args-change="[{&quot;$&quot;:&quot;this&quot;}]"></label>`;

function meCard() {
  const p = state.profile || {};
  return card(
    'user',
    'Me',
    html`${row('My Details', esc([p.name, p.phone || p.mobile].filter(Boolean).join(' · ')) || 'Name and phone', btn('Edit', 'editProfile'))}
    ${row('Account', 'Signed in as ' + esc(ROLES[ROLE].n), btn('Switch', 'swRole'))}
    ${row('Help Tour', 'A short guide to the site', btn('Start', 'startTour'))}
    ${row('Report A Problem', 'Something not working or looking wrong? Tell us here', btn('Report', 'bugReport', false))}`
  );
}
function computerCard() {
  const pick = themePick(),
    rm = document.body.classList.contains('rm'),
    st = appState(),
    ver = updWaiting()
      ? /* (v19.18.10) says whether a new version is waiting, rather than only offering to check */
        row(
          'Version',
          String(
            html`<b class="upd-new">Version <span class="nocap">${updWaiting()}</span> is ready</b> · you have ${appVersion()}`
          ),
          btn('Change Log', 'changeLog') + btn('Update Now', 'updRestart', false)
        )
      : row(
          'Version',
          String(
            html`This is version <b class="nocap">${appVersion() || 'unknown'}</b>${updChecked() ? ', the latest' : ''}`
          ),
          btn('Change Log', 'changeLog') + btn('Check Again', 'updCheck')
        );
  return card(
    'layout',
    'This Computer',
    html`${row('Light Or Dark', "How the site looks on this screen. Match Device follows this computer's own setting", `<span class="seg"><button class="${pick == 'auto' ? 'on' : ''}" ${onClick('setThR', 'auto')}>Match Device</button><button class="${pick == 'light' ? 'on' : ''}" ${onClick('setThR', 'light')}>Light</button><button class="${pick == 'dark' ? 'on' : ''}" ${onClick('setThR', 'dark')}>Dark</button></span>`)}
    ${row('Page Background And Greeting Box', 'Patterns and colours', '<button class="btn ghost sm" data-act="lookOpen" data-stop="1">Change</button>')}
    ${row('Fewer Animations', 'Turns off movement and glow effects', `<label class="tsw"><input type="checkbox" aria-label="Fewer animations" ${rm ? 'checked' : ''} ${onEvent('onchange', 'motionSet', 'this.checked')}><span></span></label>`)}
    ${row(
      /* (v19.17.6) one drop-down the size of the other buttons, so the row is no taller than the rest */
      'Screen Saver',
      'Starts when this computer is left idle · <button type="button" class="sv-pv" data-act="saverTry">Preview</button>',
      `<span class="sv-sel" ${onEvent('onchange', 'saverPick', 'event')}>${fieldControl({ k: 'saver', t: 'select', o: SAVER_CHOICES }, String(saverMinutes()), { id: 'saverSel', ariaLabel: 'Screen saver after' })}</span>`
    )}
    ${row(
      'Desktop App',
      esc(
        {
          installed: 'You are using the desktop app. It updates itself with the website.',
          ready:
            'Open the CRM in its own window from the Start menu, taskbar or Dock. It updates itself with the website.',
          browser: installHow(),
          file: 'Open the website (not a downloaded file) in Edge, Chrome or Safari to install the desktop app.',
        }[st]
      ),
      st == 'ready' ? btn('Install', 'installApp') : st == 'installed' ? '<span class="tag g">Installed</span>' : ''
    )}
    ${ver}`
  );
}
function companyCards(own) {
  return [
    card(
      'contacts',
      'Company Details',
      html`${dl(SET_CO)}<p class="muted set-n">${own ? 'Used on printed contracts, invoices and guarantees.' : 'Our company details, such as the VAT number and email addresses, for you to refer to. Only an administrator can change them.'}</p>`,
      own ? `<button class="btn sm" ${onClick('coEditK', 'co')}>Edit</button>` : ''
    ),
    own &&
      card(
        'finance',
        'Money And Invoices',
        dl(SET_MONEY),
        `<button class="btn sm" ${onClick('coEditK', 'money')}>Edit</button>`
      ),
    own &&
      card(
        'contracts',
        'Numbering',
        NUMS.map(([k, n]) =>
          row(
            n,
            String(
              html`Next one will be <b class="nocap">${numNext(k)}</b>${state.num[k] ? ' (set by hand)' : ' (automatic)'}`
            ),
            state.num[k] ? `<button class="btn ghost sm" ${onClick('numReset', k)}>Reset</button>` : ''
          )
        ).join(''),
        '<button class="btn sm" data-act="numEdit">Change</button>'
      ),
    own && raw(docCard()),
  ];
}
function dataCards() {
  const defPins = Object.entries(state.sec.pins || {})
      .filter(([, p]) => p.def)
      .map(([k]) => (ROLES[k] || {}).n || k),
    b = state.brand || {},
    score = (x, of) => html`<b>${(+(x || {}).score || 0).toFixed(1)}</b> / ${of}`;
  return [
    card(
      'lock',
      'Security And Backups',
      html`${row(
        'Account PINs',
        defPins.length
          ? String(html`<span class="set-warn">${defPins.join(', ')} still on the default PIN</span>`)
          : 'Every account has its own PIN',
        btn('Change', 'chPin', !defPins.length)
      )}
      ${row('Backup', 'Everything, with photos, as one file. Keep it safe: it holds customer and staff details.', btn('Download', 'backupDl'))}
      ${row('Restore', 'Load a backup file in place of what is in this browser', fileBtn('Choose File', 'backupLoad'))}
      ${row('Spreadsheet', 'One list as a CSV file to open in Excel', `<span class="sv-sel">${fieldControl({ k: 'csvKind', t: 'select', o: CSV_KINDS }, 'leads', { id: 'csvKind', ariaLabel: 'Which list to export' })}</span>${btn('Export', 'csvPick')}`)}
      ${row('Photo Storage', `${phRefs().length} photos kept in their own store, so years of jobs stay quick`, btn('Tidy Up', 'phTidyGo'))}`
    ),
    card(
      'messages',
      'Reviews',
      html`${row('Trustpilot', '', String(html`${raw(stars((b.tp || {}).score, '#e0a800', '#d9e1ee'))} <b>${(+(b.tp || {}).score || 0).toFixed(1)}</b>`))}
      ${row('Google', '', String(html`${raw(stars((b.g || {}).score, '#e0a800', '#d9e1ee'))} <b>${(+(b.g || {}).score || 0).toFixed(1)}</b>`))}
      ${row('Trusted Trader', '', String(score(b.tt, 5)))}
      ${row('ReferenceLine', '', String(score(b.rl, 10)))}
      <p class="muted set-n">Shown on the overview, the office board and customer documents.</p>${raw(reviewFeedLine())}
      <h3 class="set-sub">Review Quotes <button class="btn ghost sm" data-act="addQuote">Add Quote</button></h3>
      ${(b.quotes || []).map((x, i) => html`<div class="set-r set-q"><span><b>“${x.t.length > 90 ? x.t.slice(0, 90) + '…' : x.t}”</b><small>${x.src}</small></span><span class="set-a"><button class="btn ghost sm" ${raw(onClick('delQuote', i))} aria-label="Remove quote">Remove</button></span></div>`)}
      ${(b.quotes || []).length ? '' : raw('<p class="muted">No quotes yet.</p>')}`,
      '<button class="btn sm" data-act="editRatings">Update Scores</button>'
    ),
  ];
}
function problemsCard() {
  const when = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  return card(
    'service',
    'Reported Problems',
    state.bugs.length
      ? state.bugs
          .map((x) => {
            const n = (x.photos || []).length;
            return row(
              x.what.length > 90 ? x.what.slice(0, 90) + '…' : x.what,
              esc([x.id, x.where, x.sev, x.by, when(x.at)].filter(Boolean).join(' · ')) +
                (n ? ' · ' + n + ' photo' + (n > 1 ? 's' : '') : ''),
              String(
                html`<span class="tag ${x.status == 'Fixed' ? 'g' : x.status == 'Open' ? 'y' : 'n'}">${x.status}</span>`
              ) + `<button class="btn ghost sm" ${onClick('bugView', x.id)}>Open</button>`
            );
          })
          .join('')
      : '<p class="muted">Nothing reported. Everyone can report a problem from Settings, Me.</p>',
    state.bugs.length ? `<button class="btn ghost sm" ${onClick('csvAll', 'bugs')}>Export</button>` : '',
    true
  );
}
export function vSettings() {
  const own = can('manage');
  return String(html`<div class="head"><h1>Settings</h1></div>
  ${group('Just For You', 'Your account, and how the site works on this computer', [meCard(), computerCard()])}
  ${group('Company', own ? 'Used across the CRM and on printed documents' : 'Only an administrator can change these', companyCards(own))}
  ${own ? group('Data And Security', 'PINs, backups, spreadsheets and the review scores', dataCards()) : ''}
  ${own ? group('Reported Problems', 'What the team has reported, newest first', [problemsCard()]) : ''}`);
}
/** (v19.18.83) Backup And Export: the list picked in the drop-down as a spreadsheet */
export function csvPick() {
  const s = document.getElementById('csvKind');
  csvAll(s && CSV_KINDS.some(([k]) => k == s.value) ? s.value : 'leads');
}
/* ---- numbering: set where new leads, contracts and service calls start from ---- */
export const NUMS = [
  ['lead', 'Lead numbers'],
  ['contract', 'Contract numbers'],
  ['call', 'Service call numbers'],
];
export function numEdit() {
  if (!need('manage', 'Numbering')) return;
  form(
    'Numbering',
    [
      {
        k: 'lead',
        l: 'Next lead number',
        t: 'number',
        max: 9999,
        dp: 0,
        hint: 'e.g. 50 gives L0050. Leave at 0 for automatic',
      },
      {
        k: 'contract',
        l: 'Next contract number',
        t: 'number',
        max: 9999999,
        dp: 0,
        hint: 'e.g. 2500001. Leave at 0 for automatic',
      },
      {
        k: 'call',
        l: 'Next service call number',
        t: 'number',
        max: 9999,
        dp: 0,
        hint: 'e.g. 1000 gives S-1000. Leave at 0 for automatic',
      },
    ],
    { ...state.num },
    (o) => {
      const u = state.num;
      ['lead', 'contract', 'call'].forEach((k) => {
        if (+o[k] > 0) u[k] = +o[k];
        else delete u[k];
      });
      audit('Numbering changed', 'Settings', NUMS.map(([k, n]) => n + ': ' + (u[k] || 'auto')).join(', '));
    }
  );
}
export function numReset(k) {
  if (!need('manage', 'Numbering')) return;
  delete state.num[k];
  audit('Numbering reset', k, '');
  store();
  render();
  toast('Back to automatic numbering');
}
export function phTidyGo() {
  if (!need('manage', 'Photo storage')) return;
  phTidy().then((n) => {
    toast(n ? n + ' unused photo' + (n > 1 ? 's' : '') + ' removed' : 'Nothing to tidy');
    render(true);
  });
}
/* ---- export any list as a spreadsheet ---- */
export function csvAll(k) {
  if (!need('manage', 'Exporting data')) return;
  const d = today();
  const T = {
    leads: () => {
      leadCsv();
      return null;
    },
    contracts: () => [
      [
        'Contract',
        'Date',
        'Customer',
        'Phone',
        'Email',
        'Address',
        'Town',
        'Postcode',
        'Type',
        'Stage',
        'Value',
        'Paid',
        'Balance',
        'Sold by',
        'Fit date',
        'Fitters',
      ],
      ...state.contracts.map((c) => [
        c.id,
        c.cdate || '',
        c.name,
        telOf(c),
        mailOf(c),
        c.homeAddr || c.address || '',
        c.town || '',
        c.homePc || '',
        c.contractType || '',
        c.stage || '',
        +c.value || 0,
        +c.paid || 0,
        (+c.value || 0) - (+c.paid || 0),
        c.soldBy || '',
        c.fit || '',
        c.fitter || '',
      ]),
    ],
    calls: () => [
      [
        'Ref',
        'Taken',
        'Taken by',
        'Customer',
        'Phone',
        'Town',
        'Contract',
        'Problem',
        'Type',
        'Priority',
        'Status',
        'Visit',
        'Engineer',
        'Completed',
        'Work done',
      ],
      ...state.calls.map((c) => [
        c.id,
        c.takenAt || '',
        c.takenBy || '',
        c.name,
        c.phone || '',
        c.town || '',
        c.contract || '',
        c.issue,
        c.cat || '',
        c.priority,
        c.status,
        c.visit || '',
        c.fitter || '',
        c.doneAt || '',
        c.notes || '',
      ]),
    ],
    deliveries: () => [
      ['Supplier', 'Items', 'Due', 'Status', 'Job', 'Received', 'Checked by', 'QC', 'Damaged', 'Damage'],
      ...state.deliveries.map((x) => [
        x.supplier,
        x.items,
        x.due,
        dAuto(x),
        x.contract || '',
        x.recvDate || '',
        x.checkedBy || '',
        x.qc || '',
        x.damaged || '',
        x.damage || '',
      ]),
    ],
    contacts: () => [
      ['Company', 'Name', 'Type', 'Job title', 'Phone', 'Email', 'Address', 'Town', 'Postcode'],
      ...state.contacts.map((c) => [
        c.co,
        c.name || '',
        c.type,
        c.role || '',
        c.phone || '',
        c.email || '',
        c.addr || '',
        c.town || '',
        c.pc || '',
      ]),
    ],
    stock: () => [
      ['Stock ID', 'Item', 'Length', 'Colour in', 'Colour out', 'Unit', 'Stock', 'Location', 'Supplier', 'Cost'],
      ...products().map((r) => [
        r.pid,
        r.item,
        r.length,
        r.cInName,
        r.cOutName,
        unitOf(r),
        r.stock,
        r.location || '',
        r.supplier || '',
        r.cost || 0,
      ]),
    ],
    bugs: () => [
      ['Ref', 'Reported', 'By', 'Where', 'How bad', 'Status', 'What', 'Before', 'Notes'],
      ...state.bugs.map((b) => [
        b.id,
        new Date(b.at).toISOString().slice(0, 10),
        b.by,
        b.where,
        b.sev,
        b.status,
        b.what,
        b.steps || '',
        b.reply || '',
      ]),
    ],
  };
  const rows = T[k] && T[k]();
  if (!rows) return;
  csvDownload('broadland-' + k + '-' + d + '.csv', rows);
  audit('Data exported', k, rows.length - 1 + ' rows');
}
export function coEditK(k) {
  if (k == 'co') coEdit('Company Details', SET_CO);
  else coEdit('Money And Invoices', SET_MONEY);
}
export function setThR(t) {
  setTh(t);
  render(true);
}
export function lookOpen() {
  lookPop(true);
}

export function restoreMotionSetting() {
  try {
    if (localStorage.getItem('bb_rm')) document.body.classList.add('rm');
  } catch (e) {}
}
