/* features/suppliers/supplier-window: the supplier window in the same family as the lead and contract windows
   (v19.18): a large centred window that can go full page, a toolbar (Edit Supplier, New Delivery, Request Low Items,
   Website, Clipboard, first / previous / next / last supplier, Search, Full Page, Close), the title line, and tabs:
   Details (two halves of label / value rows with folding groups), Stock, Deliveries, Requests and Notes.
   Details are changed with Edit Supplier (the supplier form), so the rows here are read-only. */
import { onClick, onEvent, rowClick } from '../../core/actions.js';
import { fd, today } from '../../core/dates.js';
import { $, $$ } from '../../core/dom.js';
import { on } from '../../core/events.js';
import { html, raw } from '../../core/html.js';
import { lines, m0, money } from '../../core/format.js';
import { ICONS, svg } from '../../core/icons.js';
import { SAFE } from '../../data/sanitize.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import * as repos from '../../data/repository.js';
import { state } from '../../data/state.js';
import { can } from '../../domain/permissions.js';
import { colTxt, stockParts, stt } from '../../domain/stock.js';
import { conPhones } from '../contacts/contacts.js';
import { abList } from '../records/ab-list.js';
import { abPlace } from '../records/record-page.js';
import { conOf, supDiscOf, supLastRise, supOrders, supStats } from './suppliers.js';
import { pplTreeH, supPeople } from './supplier-people.js';
import { closeFpop, openFpop } from '../../ui/components/popover.js';
import { copyText } from '../../ui/download.js';
import { dTag, ordTag, reqTag } from '../../ui/components/tags.js';
import { openModal } from '../../ui/modal.js';
import { toast } from '../../ui/toast.js';

const S = { name: '', tab: 'details' };
const sup = () => state.suppliers.find((s) => s.name == S.name);
const order = () =>
  state.suppliers
    .map((s) => s.name)
    .slice()
    .sort((a, b) => a.localeCompare(b));
const fullPage = () => {
  try {
    return localStorage.getItem('bb_rw_full') == '1';
  } catch (e) {
    return false;
  }
};
/* a read-only row: text, or a link (phone, email, web) */
const row = (l, v, g, href) => ({
  k: 'x' + l.replace(/\W+/g, ''),
  l,
  t: 'calc',
  ...(g ? { g } : {}),
  calc: () => v || '',
  ...(href && v ? { href: href } : {}),
});
const phonesOf = (x) => {
  const cc = conOf(x.name);
  return cc
    ? conPhones(cc)
    : [x.phone, ...lines(x.phones)].filter(Boolean).map((n, j) => ({ t: j ? 'Phone ' + (j + 1) : 'Phone', n }));
};
/* (v19.18.111) the other emails belong to people now, on the People tab */
const emailsOf = (x) => [x.email].filter(Boolean);

/** start-up step (run once by main.js): a supplier window brought back after a window on top of it closed (a stock
    request, a delivery, Edit Supplier) is drawn again, so its counts, tabs and Request Low Items are up to date */
export function plugSupplierWindowIn() {
  on('window-back', (k) => k == 'supplier' && supRedraw());
}
/** draw the open supplier window again where it was (same tab and scroll); nothing happens when it is not open */
export function supRedraw() {
  if (!S.name || !$('#mbox > .rw[data-kind="supplier"]') || !state.suppliers.some((s) => s.name == S.name)) return;
  const rb = $('#mbox .rw-b'),
    y = rb ? rb.scrollTop : 0;
  supWin(S.name, S.tab);
  const nb = $('#mbox .rw-b');
  if (nb) nb.scrollTop = y;
}
/** open a supplier by name */
export function supWin(n, tab) {
  const x = state.suppliers.find((s) => s.name == n);
  if (!x) return;
  S.name = x.name;
  S.tab = tab || 'details';
  const i = state.suppliers.indexOf(x),
    s = supStats(x),
    url = SAFE.url(x.url),
    L = order(),
    pos = L.indexOf(x.name),
    last = L.length - 1,
    need = s.need,
    ph = phonesOf(x),
    em = emailsOf(x),
    next = s.D.slice().sort((a, b) => String(a.due).localeCompare(String(b.due)))[0];
  const navB = (d, t, label, dis) =>
    html`<button class="rb1 ic" title="${label}" aria-label="${label}" ${raw(onClick('supNav', d))}${dis ? raw(' disabled') : ''}>${raw(t)}</button>`;
  const tabs = [
    ['details', 'Details'],
    /* (v19.18.108, the owner's request) everyone at the company as a contact tree */
    ['people', supPeople(x).length ? supPeople(x).length + (x.contact ? 1 : 0) + ' People' : 'People'],
    ['stock', s.L.length ? s.L.length + ' Stock Lines' : 'Stock'],
    ['deliveries', s.D.length ? s.D.length + (s.D.length == 1 ? ' Delivery Due' : ' Deliveries Due') : 'Deliveries'],
    ['requests', s.req.length ? s.req.length + (s.req.length == 1 ? ' Request' : ' Requests') : 'Requests'],
    ['notes', 'Notes'],
  ];
  openModal(
    String(html`<div class="rw ab" data-kind="supplier">
   <div class="rw-bar" role="toolbar" aria-label="Supplier"><button class="rb1 sv" ${raw(onClick('editSup', i))}>${raw(svg(ICONS.edit))}Edit Supplier</button><i class="rw-div"></i>
    <span class="rw-wide"><button class="rb1" ${raw(onClick('editDel', null, x.name))}>New Delivery</button><button class="rb1" ${raw(onClick('supPriceRise', i))}>Price Increase</button>${need.length ? html`<button class="rb1 go" ${raw(onClick('supReorder', i))}>Request Low Items (${need.length})</button>` : ''}${url ? html`<a class="rb1" href="${url}" target="_blank" rel="noopener noreferrer">Website</a>` : ''}${x.hm ? raw('<button class="rb1" data-act="syncHM">Sync Feed</button>') : ''}<button class="rb1" id="swClipB" aria-haspopup="true" data-act="supClip" data-args="[{&quot;$&quot;:&quot;this&quot;}]">Clipboard<span class="rw-ch" aria-hidden="true">▾</span></button></span><span class="rw-sp"></span>
    ${L.length > 1 ? html`<span class="rw-nav">${navB('first', '&laquo;', 'First supplier', pos <= 0)}${navB(-1, '&lsaquo;', 'Previous supplier', pos <= 0)}<span class="rw-pos">${pos + 1} of ${L.length}</span>${navB(1, '&rsaquo;', 'Next supplier', pos >= last)}${navB('last', '&raquo;', 'Last supplier', pos >= last)}</span>` : ''}
    <div class="rw-find" role="search"><input id="swFind" placeholder="Search Suppliers" aria-label="Search suppliers by name or what they supply" maxlength="60" autocomplete="off" data-onkeydown="supFindKey" data-args-keydown="[{&quot;$&quot;:&quot;event&quot;}]"><button type="button" class="rb1 ic" aria-label="Search" data-act="supFind">${raw(svg(ICONS.search))}</button></div>
    <button class="rb1 ic rw-fp" data-act="recFull" title="Full page" aria-label="Full page" aria-pressed="${String(fullPage())}">${raw(svg('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'))}</button><button class="rb1 cl" data-act="closeModal">${raw(svg('M6 6l12 12M18 6L6 18'))}Close</button></div>
   <div class="rw-h"><div><small>Supplier${x.hm ? ' · Live Feed' : ''}${L.length > 1 ? ' · ' + (pos + 1) + ' of ' + L.length : ''}</small><h2>${x.name}</h2><div class="rw-hc">${x.cat ? html`<span>${x.cat}</span>` : ''}${ph[0] ? html`<a class="nocap" href="tel:${ph[0].n.replace(/[^\d+]/g, '')}">${raw(svg('M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2'))}${ph[0].n}</a>` : ''}${em[0] ? html`<a class="nocap" href="mailto:${em[0]}">${raw(svg('M4 6h16v12H4zM4 7l8 6 8-6'))}${em[0]}</a>` : ''}${s.od.length ? html`<button type="button" class="rw-cust" ${raw(onClick('supTab', 'deliveries'))}>${s.od.length} Late ${s.od.length == 1 ? 'Delivery' : 'Deliveries'}</button>` : ''}</div></div>
    <div class="rw-hk">${x.account ? html`<span><small>Account</small><b>${x.account}</b></span>` : ''}${x.lead ? html`<span><small>Lead Time</small><b>${x.lead} days</b></span>` : ''}<span><small>Stock Lines</small><b>${s.L.length}</b></span><span class="${s.od.length ? 'hk-due' : ''}"><small>Next Due</small><b>${next ? fd(next.due) : 'None'}</b></span></div></div>
   <div class="ab-tabs" role="tablist" aria-label="Supplier tabs">${tabs.map(([k, t]) => html`<button type="button" role="tab" data-t="${k}" class="${k == S.tab ? 'on' : ''}" aria-selected="${String(k == S.tab)}" ${raw(onClick('supTab', k))}>${t}</button>`)}</div>
   <div class="rw-b">${tabs.map(([k]) => html`<div class="rw-p ${k == S.tab ? 'on' : ''}" data-t="${k}" role="tabpanel">${raw(supPanel(k, x, s))}</div>`)}</div>
   </div>`),
    'full ab' + (fullPage() ? ' fp' : '')
  );
  abPlace();
  $('#mbox .rw').addEventListener('keydown', (e) => {
    if (
      (e.key == 'PageUp' || e.key == 'PageDown') &&
      !(e.target.matches && e.target.matches('input,textarea,select'))
    ) {
      e.preventDefault();
      supNav(e.key == 'PageUp' ? -1 : 1);
    }
  });
}
function supPanel(k, x, s) {
  const Ad = can('money'),
    url = SAFE.url(x.url),
    portal = SAFE.url(x.portal);
  if (k == 'details') {
    /* (v19.18.27, the owner's request) square like the rest of the CRM: cards side by side in pairs, the same height
       across each pair, two boxes a row in every card, labels in Title Case, the orders email the full width */
    const ph = phonesOf(x),
      em = emailsOf(x),
      full = (r) => ({ ...r, w: 'full' });
    const cards = [
      [
        'Company',
        [
          row('Supplier', x.name),
          row('What They Supply', x.cat),
          row('Brands Or Ranges', x.brands),
          row('Main Contact', [x.contact, x.role].filter(Boolean).join(', ')),
        ],
      ],
      [
        'Account',
        [
          row('Account Number', x.account),
          row('Payment Terms', x.terms),
          row('How We Pay', x.payBy),
          row('Profile Discount', +x.discProfile ? x.discProfile + '%' : ''),
          row('Component Discount', +x.discComp ? x.discComp + '%' : ''),
          row('General Discount', supDiscOf(x) ? supDiscOf(x) + '%' : ''),
          row('Last Price Increase', supLastRise(x)),
          row('Credit Limit', x.credit ? money(x.credit) : ''),
          row('Minimum Order', x.minOrder ? money(x.minOrder) : ''),
        ],
      ],
      [
        'Phone And Email',
        [
          ...ph.map((p) => row(p.t, p.n, '', 'tel:' + p.n.replace(/[^\d+]/g, ''))),
          ...em.map((e, j) => row(j ? 'Email ' + (j + 1) : 'Email', e, '', SAFE.email(e) ? 'mailto:' + e : '')),
          full(row('Orders Email', x.orderEmail, '', SAFE.email(x.orderEmail || '') ? 'mailto:' + x.orderEmail : '')),
        ],
      ],
      [
        'Ordering And Delivery',
        [
          row('How We Order', x.orderBy),
          row('Order Cut-Off', x.cutoff),
          row('Lead Time', x.lead ? x.lead + ' days' : ''),
          row('Delivery Days', x.days),
          row('Free Delivery Over', x.carFree ? money(x.carFree) : ''),
          row('Delivery Charge', x.carCost ? money(x.carCost) : ''),
          full(row('Ordering Portal', portal ? portal.replace(/^https?:\/\//, '') : '', '', portal)),
        ],
      ],
      [
        'Other Contacts And Address',
        [
          row(
            'Area Sales Rep',
            supPeople(x)
              .filter((p) => p.role == 'Area Sales Rep')
              .map((p) => [p.name, p.tel].filter(Boolean).join(', '))
              .join('; ')
          ),
          row('Other People', supPeople(x).length ? supPeople(x).length + ' on the People tab' : ''),
          full(row('Address', x.address)),
          full(row('Website', url ? url.replace(/^https?:\/\//, '') : '', '', url)),
        ],
      ],
      [
        'Company And Quality',
        [
          row('VAT Number', x.vat),
          row('Company Number', x.coNo),
          row('Insurance Expires', x.insExp ? fd(x.insExp) + (x.insExp < today() ? ' (expired)' : '') : ''),
          row('Our Rating', x.rating),
          full(row('Certificates', x.certs)),
        ],
      ],
      [
        'Stock And Deliveries',
        [
          row('Units In Stock', String(s.units)),
          ...(Ad ? [row('Stock Value', m0(s.value))] : []),
          row('Low Or Out Of Stock', s.low.length + ' low, ' + s.out.length + ' out'),
          row('Open Requests', String(s.req.length)),
          row('Deliveries Due', s.D.length + (s.od.length ? ' (' + s.od.length + ' late)' : '')),
        ],
      ],
    ];
    return String(html`<div class="sw-d">${cards.map(([t, rs]) => raw(abList(rs, x, t)))}</div>`);
  }
  if (k == 'people') return pplTreeH(x);
  if (k == 'stock')
    /* (v19.18.27) laid out like Inventory's Products: Stock ID, the item with its description, stock with its unit,
       colours, cost, status, then the request or Request button at the right */
    return String(
      html`<div class="tw sw-tw"><table class="ptb fx t-inv sw-t"><thead><tr><th class="i-id">ID</th><th class="i-item">Item</th><th class="i-stock">Stock</th><th class="c-md i-col">Length / Colours</th><th class="i-gap"></th>${Ad ? raw('<th class="c-sm i-cost">Cost</th>') : ''}<th class="i-st">Status</th><th class="ac"><span class="sr">Actions</span></th></tr></thead><tbody>${
        s.L.length
          ? s.L.slice()
              .sort((a, b) => a.stock - b.stock)
              .map((r) => {
                const t = stt(r),
                  [num, unit] = stockParts(r),
                  lc = [r.length != '-' ? r.length : '', colTxt(r) != '-' ? colTxt(r) : ''].filter(Boolean).join(', '),
                  /* already asked for: its request shows instead of a second Request button */
                  q = s.req.find((x) => x.pid == r.pid);
                return html`<tr><td class="i-id"><code>${r.pid}</code></td><td class="i-item" title="${[r.item, r.desc].filter(Boolean).join(' · ')}"><b>${r.item}</b>${r.desc ? html`<small>${r.desc}</small>` : ''}</td><td class="i-stock"><span class="i-qty"><b>${num}</b><span class="i-unit">${unit}</span></span></td><td class="c-md i-col" title="${lc}"><span>${lc || '-'}</span></td><td class="i-gap"></td>${Ad ? html`<td class="c-sm i-cost">${money(r.cost)}</td>` : ''}<td class="i-st"><span class="tag fw ${t[1]}">${t[0] == 'OK' ? 'In Stock' : t[0]}</span></td><td class="ac"><div class="acts r">${q ? raw(ordTag(q) + ' ' + reqTag(q)) : t[0] != 'OK' ? html`<button class="mini pri" ${raw(onClick('stockForm', 'request', r.pid))}>Request</button>` : ''}</div></td></tr>`;
              })
          : raw(
              `<tr><td colspan="${Ad ? 8 : 7}" class="empty">No stock linked yet. Set the supplier on a product in Inventory.</td></tr>`
            )
      }</tbody></table></div>`
    );
  if (k == 'deliveries') {
    const so = supOrders(x);
    return String(
      html`<div class="abt" role="toolbar" aria-label="Deliveries"><button type="button" class="abt-w" ${raw(onClick('editDel', null, x.name))}>+ New Delivery</button><span class="abt-n">${s.D.length} due${s.od.length ? ', ' + s.od.length + ' late' : ''}</span></div><div class="abgrid"><table class="plt"><thead><tr><th>Ref</th><th>Items</th><th>Contract</th><th>Due</th><th>Status</th></tr></thead><tbody>${
        s.D.length
          ? s.D.slice()
              .sort((a, b) => String(a.due).localeCompare(String(b.due)))
              .map(
                (d) =>
                  html`<tr class="clk-r" ${raw(rowClick('editDel', d.id))}><td><b>${d.id}</b></td><td>${d.items || ''}</td><td>${d.contract || '-'}</td><td>${fd(d.due)}</td><td>${raw(dTag(d))}</td></tr>`
              )
          : raw('<tr><td colspan="5" class="empty">Nothing outstanding.</td></tr>')
      }</tbody></table></div>${
        so.length
          ? html`<h4 class="jc-h">Imported Orders</h4><div class="abgrid jc"><table class="plt"><thead><tr><th>Ref</th><th>Customer</th><th>Description</th><th>Due</th><th>Status</th></tr></thead><tbody>${so.map((o) => html`<tr><td><b>${o.ref}</b></td><td>${o.customer || ''}</td><td>${o.desc || ''}</td><td>${o.due ? fd(o.due) : ''}</td><td><span class="tag">${o.status || '-'}</span></td></tr>`)}</tbody></table></div>`
          : ''
      }`
    );
  }
  if (k == 'requests')
    return String(
      html`<div class="tw sw-tw"><table class="ptb fx t-inv sw-r"><thead><tr><th class="i-id">Order No.</th><th class="i-item">Item</th><th class="i-stock">Quantity</th><th class="m-when">Asked</th><th class="m-by c-sm">By</th><th class="i-gap"></th><th class="m-st">Status</th></tr></thead><tbody>${
        s.req.length
          ? s.req.map((r) => {
              const [num, unit] = stockParts({ ...r, stock: r.qty });
              return html`<tr><td class="i-id">${raw(ordTag(r))}</td><td class="i-item"><b>${r.item}</b>${r.desc ? html`<small>${r.desc}</small>` : ''}</td><td class="i-stock"><span class="i-qty"><b>${num}</b><span class="i-unit">${unit}</span></span></td><td class="m-when">${r.time || ''}</td><td class="m-by c-sm">${r.user || ''}</td><td class="i-gap"></td><td class="m-st">${raw(reqTag(r))}${r.paint == 'Yes' ? raw(' <span class="tag y">Paint Charge</span>') : ''}</td></tr>`;
            })
          : raw('<tr><td colspan="7" class="empty">No open requests.</td></tr>')
      }</tbody></table></div>`
    );
  /* (v19.18.27, the owner's request) notes typed straight in and saved as you type, with "Saved" beside the heading,
     as My Notes on the calendar */
  return String(
    html`<div class="sw-notes"><div class="sw-nh"><b>Notes</b><span class="cn-st nocap ${x.notesAt ? 'ok' : ''}" id="swNoteSt">${x.notesAt ? 'Saved ' + new Date(x.notesAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</span></div><textarea id="swNotes" maxlength="1000" placeholder="Anything to remember about this supplier: who to ask for, how they like orders, problems to watch for" aria-label="Notes about ${x.name}" ${raw(onEvent('oninput', 'supNoteType', 'this'))}>${x.notes || ''}</textarea></div>`
  );
}
let noteT = 0;
/** the notes box: saved half a second after typing stops */
export function supNoteType(e) {
  const x = sup(),
    st = $('#swNoteSt');
  if (!x || !e) return;
  if (st) {
    st.textContent = 'Saving...';
    st.classList.remove('ok');
  }
  clearTimeout(noteT);
  noteT = setTimeout(() => {
    x.notes = SAFE.text(e.value, 1000);
    x.notesAt = Date.now();
    repos.suppliers.changed(x);
    store();
    audit('Supplier notes', x.name, '');
    const s2 = $('#swNoteSt');
    if (s2) {
      s2.textContent = 'Saved';
      s2.classList.add('ok');
    }
  }, 500);
}
export function supTab(k) {
  S.tab = k;
  $$('#mbox .ab-tabs button').forEach((b) => {
    b.classList.toggle('on', b.dataset.t == k);
    b.setAttribute('aria-selected', b.dataset.t == k);
  });
  $$('#mbox .rw-b .rw-p').forEach((p) => p.classList.toggle('on', p.dataset.t == k));
  const b = $('#mbox .rw-b');
  if (b) b.scrollTop = 0;
}
export function supNav(d) {
  const L = order(),
    i = L.indexOf(S.name),
    n = d == 'first' ? 0 : d == 'last' ? L.length - 1 : i + d;
  if (n < 0 || n >= L.length || n == i) return;
  supWin(L[n], S.tab);
}
export function supFind() {
  const q = String(($('#swFind') || {}).value || '')
    .trim()
    .toLowerCase();
  if (!q) return;
  const M = state.suppliers.filter((s) =>
    [s.name, s.cat, s.brands, s.account].some((v) =>
      String(v || '')
        .toLowerCase()
        .includes(q)
    )
  );
  if (!M.length) return toast('No supplier matches "' + q + '"');
  if (M.length == 1) return supWin(M[0].name, S.tab);
  openFpop(
    $('#swFind'),
    String(
      html`<div class="pm" role="menu">${M.slice(0, 12).map((s) => html`<button type="button" class="pm-i" ${raw(onClick('supJump', s.name))}><b>${s.name}</b> ${s.cat || ''}</button>`)}</div>`
    )
  );
}
export function supJump(n) {
  closeFpop();
  supWin(n, S.tab);
}
export function supFindKey(e) {
  if (e.key == 'Enter') {
    e.preventDefault();
    supFind();
  }
}
/* ---- Clipboard ---- */
const CLIP = {
  name: ['Supplier Name', (x) => x.name],
  phone: ['Phone Number', (x) => (phonesOf(x)[0] || {}).n || ''],
  email: ['Email Address', (x) => emailsOf(x)[0] || ''],
  orders: ['Orders Email', (x) => x.orderEmail || ''],
  account: ['Our Account Number', (x) => x.account || ''],
  address: ['Address', (x) => [x.name, x.address].filter(Boolean).join('\n')],
};
export function supClip(btn) {
  openFpop(
    btn,
    String(
      html`<div class="pm" role="menu">${Object.entries(CLIP).map(([k, [l]]) => html`<button type="button" class="pm-i" ${raw(onClick('supCopy', k))}>Copy ${l}</button>`)}</div>`
    )
  );
}
export function supCopy(k) {
  closeFpop();
  const x = sup(),
    t = x && CLIP[k] ? CLIP[k][1](x) : '';
  if (!t) return toast('Nothing to copy yet');
  copyText(t);
}
