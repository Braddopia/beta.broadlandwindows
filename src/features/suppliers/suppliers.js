/* features/suppliers/suppliers: The Suppliers page and supplier details. */
import { SUPCAT } from '../../config/constants.js';
import { onClick } from '../../core/actions.js';
import { html } from '../../core/html.js';
import { fd, today } from '../../core/dates.js';
import { $, esc } from '../../core/dom.js';
import { initials, lines, m0, sum } from '../../core/format.js';
import { svg } from '../../core/icons.js';
import { SAFE } from '../../data/sanitize.js';
import { shortId } from '../../core/ids.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { state } from '../../data/state.js';
import {
  colTxt,
  isLow,
  moveRow,
  nextOrd,
  prodRows,
  products,
  reorderQty,
  unitOf,
  qtyText,
} from '../../domain/stock.js';
import { can } from '../../domain/permissions.js';
import { conPhones, editContact } from '../contacts/contacts.js';
import { emptyArt } from '../../ui/components/art.js';
import { dTag, ordTag, reqTag } from '../../ui/components/tags.js';
import { wizard } from '../../ui/forms/wizard.js';
import { askIn, askYes, openModal } from '../../ui/modal.js';
import { go, hit, render } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';
import { uiState } from '../../ui/ui-state.js';
import * as repos from '../../data/repository.js';
import { form, plugInForms } from '../../ui/forms/form.js';
import { celebrate } from '../../ui/success.js';
import { supRedraw } from './supplier-window.js';
import { pplCheck, pplEditH, pplMain, pplOpenBad, pplRead, supPeople } from './supplier-people.js';
import { boardFoot, boardRead, boardStep } from './supplier-board-step.js';

export const sups = () => state.suppliers;
export const SUPN = (cur) => ['', ...new Set([...sups().map((x) => x.name), cur || ''].filter(Boolean))];
export const supOrders = (x) => state.orders.filter((o) => (o.supplier || 'Smart Systems') == x.name);
export const supCol = (n) =>
  ['#034ea2', '#a16207', '#12794c', '#7a3fc4', '#b33a0a', '#0e6a84'][
    [...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % 6
  ];
export function supStats(x) {
  const P = products(),
    L = P.filter((r) => r.supplier == x.name),
    td = today(),
    D = state.deliveries.filter((d) => d.supplier == x.name && d.status != 'Received'),
    low = L.filter((r) => r.stock > 0 && isLow(r)),
    out = L.filter((r) => r.stock <= 0),
    req = state.items.filter(
      (r) =>
        r.type == 'request' &&
        ['Pending', 'Approved'].includes(r.reqStatus) &&
        !r.cleared &&
        L.some((p) => p.pid == r.pid)
    );
  return {
    L,
    units: sum(L, (r) => r.stock),
    value: sum(L, (r) => r.stock * r.cost),
    low,
    out,
    req,
    /* out or low and not already asked for: what Request Low Items would request */
    need: [...out, ...low].filter((r) => !req.some((q) => q.pid == r.pid)),
    D,
    od: D.filter((d) => d.due < td && d.status != 'In transit'),
  };
}
export function suppliersPanel() {
  const rows = sups()
    .map((x, i) => {
      const s = supStats(x);
      return `<div class="row"><span><b>${esc(x.name)}</b><br><span class="muted">${s.L.length} lines, ${s.units} units${s.low.length + s.out.length ? `, <b style="color:var(--red)">${s.low.length + s.out.length} to reorder</b>` : ''}, ${s.D.length} deliveries due</span></span><span class="acts"><button class="mini" ${onClick('supDetail', i)}>Details</button></span></div>`;
    })
    .join('');
  const none = products().filter((r) => !r.supplier).length;
  return `<div class="panel"><h2><span>Suppliers</span><span class="acts"><button class="mini" ${onClick('go', 'suppliers')}>Manage</button><button class="mini pri" data-act="editSup">Add Supplier</button></span></h2>${rows || '<p class="empty">No suppliers yet.</p>'}${none ? `<p class="muted" style="margin:.6rem 0 0">${none} line${none == 1 ? ' has' : 's have'} no supplier yet.</p>` : ''}</div>`;
}
export function vSuppliers() {
  const Ad = can('money'),
    all = sups(),
    P = products();
  const tot = {
    lines: P.filter((r) => r.supplier).length,
    none: P.filter((r) => !r.supplier).length,
    re: P.filter((r) => r.supplier && isLow(r)).length,
    del: state.deliveries.filter((d) => d.status != 'Received').length,
  };

  const cards = all
    .filter(hit)
    .map((x) => {
      const s = supStats(x);
      const next = s.D.slice().sort((p, q) => p.due.localeCompare(q.due))[0],
        ok = s.L.length - s.low.length - s.out.length;
      const em = x.email || lines(x.emails)[0] || '';
      return `<button class="panel supw" style="--sc:${supCol(x.name)}" ${onClick('supOpen', x.name)}>
      <span class="supw-av">${esc(initials(x.name))}</span>
      <span class="supw-id"><b>${esc(x.name)}</b>${x.hm ? ' <span class="tag">Live Feed</span>' : ''}<small>${x.account ? 'Account ' + esc(x.account) : 'No account number'}${x.terms ? ' · ' + esc(x.terms) : ''}${x.lead ? ' · ' + esc(x.lead) + ' day lead time' : ''}</small></span>
      <span class="supw-ct"><small>Contact</small><b>${esc(x.contact || 'Not set')}</b>${x.phone || em ? `${x.phone ? `<span>${esc(x.phone)}</span>` : ''}${em ? `<span class="nocap supw-em" title="${esc(em)}">${esc(em)}</span>` : ''}` : '<span>No phone or email yet</span>'}</span>
      ${
        Ad
          ? (() => {
              const B = state.fin.filter((b) => b.status != 'Paid' && b.payee == x.name),
                td = today(),
                od = B.filter((b) => b.due < td),
                due = B.filter((b) => b.due >= td),
                ow = sum(B, (b) => +b.amount || 0),
                oo = sum(od, (b) => +b.amount || 0);
              return `<span class="supw-hl"><small>Owed To Supplier</small><span class="hbar" aria-hidden="true">${ow ? `<i class="out" style="flex:${oo}"></i><i class="lo" style="flex:${ow - oo}"></i>` : '<i class="ok" style="flex:1"></i>'}</span><span>${ow ? `${m0(ow)} owed · ${m0(oo)} overdue${due[0] ? ' · next ' + fd(due.sort((a, b) => a.due.localeCompare(b.due))[0].due) : ''}` : 'Nothing owed'}</span></span>`;
            })()
          : `<span class="supw-hl"><small>Stock Health</small><span class="hbar" aria-hidden="true"><i class="ok" style="flex:${ok}"></i><i class="lo" style="flex:${s.low.length}"></i><i class="out" style="flex:${s.out.length}"></i>${s.L.length ? '' : '<i class="none" style="flex:1"></i>'}</span><span>${s.L.length ? `${ok} OK · ${s.low.length} low · ${s.out.length} out` : 'No stock linked yet'}</span></span>`
      }
      <span class="supw-st"><span><small>Lines</small><b>${s.L.length}</b></span><span><small>Units</small><b>${s.units}</b></span>${Ad ? `<span><small>Value</small><b>${m0(s.value)}</b></span>` : ''}<span class="${s.od.length ? 'x' : s.D.length ? 'w' : ''}"><small>Next Due</small><b>${next ? fd(next.due) : 'None'}</b></span><span class="${s.req.length ? 'w' : ''}"><small>Requests</small><b>${s.req.length}</b></span></span>
      <span class="supw-go">Open ${svg('M9 6l6 6-6 6')}</span></button>`;
    })
    .join('');
  return `<div class="head"><div><h1>Suppliers</h1><span class="muted">${all.length} supplier${all.length == 1 ? '' : 's'} linked to ${tot.lines} stock line${tot.lines == 1 ? '' : 's'}</span></div><div class="tools">${all.length ? '<button class="btn ghost" data-act="supBoard">Contact Board</button>' : ''}<button class="btn" data-act="editSup">Add Supplier</button></div></div>
  <div class="kpis"><div class="kpi"><small>Suppliers</small><b>${all.length}</b></div><div class="kpi"><small>Lines Linked</small><b>${tot.lines}</b></div><button class="kpi ${tot.none ? 'warn' : ''}" data-act="stockNoSupplier"><small>Lines Without Supplier</small><b>${tot.none}</b></button><button class="kpi ${tot.re ? 'bad' : ''}" ${onClick('invOpen', 'reorder')}><small>Lines To Reorder</small><b>${tot.re}</b></button><button class="kpi" ${onClick('go', 'deliveries')}><small>Deliveries Due</small><b>${tot.del}</b></button></div>
  <div class="sups">${cards || `<div class="panel sup-none">${emptyArt('van', all.length ? 'No suppliers match.' : 'No suppliers yet. Press Add Supplier to add the first one.')}</div>` /* (v19.18.61) full width, like Inventory with no stock */}</div>`;
}
/** (v19.18.96, the owner's request) a supplier card opens Edit Supplier, as a Contact Book card opens its contact.
    The older supplier window (supplier-window.js) is still there for its tabs (supWin), but nothing opens it from the page. */
export function supOpen(n) {
  const i = state.suppliers.findIndex((s) => s.name == n);
  if (i >= 0) editSup(i);
}
export function supReorder(i) {
  const x = state.suppliers[i];
  if (!x) return;
  const need = supStats(x).need;
  if (!need.length) {
    toast('Everything low already has a request');
    return;
  }
  askIn(
    'Create ' + need.length + ' stock request' + (need.length > 1 ? 's' : '') + '?',
    'For ' + x.name + '. They go to an administrator for approval.',
    'Create',
    () => supReorderGo(x, need)
  );
}
export function supReorderGo(x, need) {
  need.forEach((r) => {
    const q = reorderQty(r);
    repos.stockRows.first(
      moveRow(r, 'request', q, r.stock, { reqStatus: 'Pending', ord: nextOrd('P'), note: 'Reorder from ' + x.name })
    );
  });
  audit('Reorder requested', x.name, need.length + ' lines');
  store();
  render();
  supRedraw();
  toast(need.length + (need.length == 1 ? ' request' : ' requests') + ' sent for approval');
}
export function supDetail(i) {
  const x = state.suppliers[i];
  if (!x) return;
  const s = supStats(x),
    so = supOrders(x);
  openModal(
    `<button class="mx" data-act="closeModal" aria-label="Close">&times;</button><h2>${esc(x.name)}</h2><p class="muted" style="margin-top:-.4rem">${x.account ? 'Account ' + esc(x.account) : ''}${x.terms ? ' · ' + esc(x.terms) : ''}</p><h3>Items Supplied (${s.L.length})</h3>${s.L.map((r) => `<div class="row"><span><b>${esc(r.item)}</b> <span class="muted">${esc(r.length)}, ${esc(colTxt(r))}</span></span><span class="acts"><span class="tag ${r.stock <= 0 ? 'r' : isLow(r) ? 'y' : 'g'}">${esc(qtyText(r))}</span><button class="mini" ${onClick('stockForm', 'request', r.pid)}>Request</button></span></div>`).join('') || '<p class="empty">No items linked yet. Set the supplier on an item.</p>'}<h3>Open Requests</h3>${s.req.map((r) => `<div class="row"><span>${ordTag(r)} ${r.qty} ${esc(unitOf(r))} x ${esc(r.item)}</span>${reqTag(r)}</div>`).join('') || '<p class="empty">None.</p>'}<h3>Open Deliveries</h3>${s.D.map((d) => `<div class="row"><span><b>${esc(d.items)}</b><br><span class="muted">${esc(d.contract || '-')}</span></span>${dTag(d)}</div>`).join('') || '<p class="empty">Nothing outstanding.</p>'}${so.length ? '<h3>Imported Orders</h3>' + so.map((o) => `<div class="row"><span><b>${esc(o.ref)}</b> ${esc(o.customer)}<br><span class="muted">${esc(o.desc)}${o.due ? ', due ' + fd(o.due) : ''}</span></span><span class="tag">${esc(o.status || '-')}</span></div>`).join('') : ''}<div class="mact"><button class="btn ghost" ${onClick('editSup', i)}>Edit</button><button class="btn ghost" ${onClick('editDel', null, x.name)}>New Delivery</button><button class="btn" data-act="closeModal">Close</button></div>`,
    'lg'
  );
}
/** the discount a supplier gives us (%). (v19.18.28, the owner's choice) three boxes: Profile, Component and General.
    A profile uses the Profile discount and anything else the Component discount; General is used when that box is
    empty (or 0). `kind` left out gives the General discount. (v19.18.26 briefly kept General as "discount".) */
export const supDiscOf = (x, kind) => {
  if (!x) return 0;
  const k = kind == 'profile' ? +x.discProfile : kind == 'component' ? +x.discComp : 0;
  return k > 0 ? k : +(x.disc ?? x.discount) || 0;
};
/** which supplier discount a product takes: a profile (Product Group "Profiles", or sold in bars) or a component */
export const discKind = (p) => (/profile/i.test((p && p.group) || '') || (p && p.bar) ? 'profile' : 'component');
/* a supplier is a Supplier contact in the contact book; details are kept in step both ways */
export const conOf = (name) =>
  state.contacts.find(
    (c) =>
      (c.co || '').trim().toLowerCase() ==
      String(name || '')
        .trim()
        .toLowerCase()
  );
export function supFromContact(oldCo, c) {
  const s = state.suppliers.find((x) => x.name.toLowerCase() == String(oldCo || c.co).toLowerCase());
  if (!s) return;
  if (c.co && c.co != s.name) {
    const old = s.name;
    state.items.forEach((y) => {
      if (y.supplier == old) y.supplier = c.co;
    });
    state.deliveries.forEach((y) => {
      if (y.supplier == old) y.supplier = c.co;
    });
    (state.fin || []).forEach((b) => {
      if (b.payee == old) b.payee = c.co;
    });
    s.name = c.co;
  }
  if (c.name) s.contact = c.name;
  if (c.role) s.role = c.role;
  s.phone = c.phone || '';
  s.email = c.email || '';
  if (c.email2) s.orderEmail = c.email2;
  if (c.web) s.url = c.web;
  if (c.addr) s.address = [c.addr, c.town, c.pc].filter(Boolean).join(', ');
  {
    const ex = conPhones(c).slice(1);
    if (ex.length) s.phones = ex.map((p) => p.t + ': ' + p.n).join('\n');
  }
  audit('Supplier updated from contact book', s.name, '');
}
/** a supplier's main number: its own, or the first on its Contact Book card */
export const supPhone = (x) => x.phone || (conPhones(conOf(x.name))[0] || {}).n || '';
export function contactFromSup(oldName, s) {
  let c = conOf(oldName) || conOf(s.name);
  /* (v19.18.62) a supplier made from the Inventory window had no Contact Book card: it gets one now */
  if (!c) c = repos.contacts.add({ id: shortId('K'), co: s.name, type: 'Supplier', name: '', phones: [] });
  c.co = s.name;
  if (s.cat && SUPCAT.includes(s.cat)) c.cat = s.cat;
  if (s.contact) c.name = s.contact;
  if (s.role) c.role = s.role;
  c.email = s.email || '';
  if (s.orderEmail) c.email2 = s.orderEmail;
  if (s.url) c.web = s.url;
  if (s.address && s.address != [c.addr, c.town, c.pc].filter(Boolean).join(', ')) {
    c.addr = s.address;
    c.town = '';
    c.pc = '';
  }
  c.type = 'Supplier';
  /* main phone from the supplier goes first in the contact's numbers; the other labelled numbers are kept */
  const ph = conPhones(c);
  if (s.phone) {
    if (ph.length) ph[0] = { ...ph[0], n: s.phone };
    else ph.push({ t: 'Office', n: s.phone });
  }
  c.phones = ph;
  c.phone = ph[0] ? ph[0].n : '';
}
/* a new supplier is a contact book company too: with none to pick, the contact form opens first and then carries on here */
export const NEWCO = '+ Add a new company';
/* start-up step (run once by main.js): "+ Add a new company" in any supplier list */
export function plugSuppliersIn() {
  plugInForms({ newCompany: { value: NEWCO, open: supNewCo } });
}
/** (v19.18.62) what a new supplier takes from its Contact Book card, so nothing is typed twice */
function fromContact(name) {
  const c = conOf(name);
  if (!c) return {};
  const o = { address: [c.addr, c.town, c.pc].filter(Boolean).join(', ') };
  if (c.cat && SUPCAT.includes(c.cat)) o.cat = c.cat;
  if (c.web && SAFE.url(c.web)) o.url = c.web;
  if (c.acc) o.account = c.acc;
  return o;
}
export function supNewCo() {
  editContact(null, { type: 'Supplier', lines: [] }, (co) => editSup(null, co));
}
export function editSup(i, pre) {
  if (i == null && !pre) {
    const av = state.contacts.filter(
      (c) => c.type == 'Supplier' && c.co && !state.suppliers.some((s) => s.name.toLowerCase() == c.co.toLowerCase())
    );
    if (!av.length) {
      supNewCo();
      toast('Add the company first. Then the supplier details follow.');
      return;
    }
  }
  const x = i == null ? (pre ? { name: pre, ...fromContact(pre) } : {}) : state.suppliers[i] || {},
    AV = state.contacts
      .filter(
        (c) =>
          c.type == 'Supplier' &&
          c.co &&
          (i != null || !state.suppliers.some((s) => s.name.toLowerCase() == c.co.toLowerCase()))
      )
      .map((c) => c.co);
  wizard({
    saveLabel: 'Save supplier',
    title: i == null ? 'Add Supplier' : 'Edit ' + x.name,
    /* (v19.18.31, the owner's request) a new supplier's discounts start at 0 */
    v:
      i == null
        ? { discProfile: 0, discComp: 0, disc: 0, ...x }
        : { ...x, phone: supPhone(x), people: supPeople(x).slice() },
    edit: i != null,
    /* (v19.18.62, the owner's request) a new supplier can go straight to any step (discounts are on Account) and be
       saved once the company and what they supply are picked */
    free: i == null,
    steps: [
      {
        t: 'Company',
        /* (v19.18.62) picking a company fills in what the Contact Book already knows */
        after: () => {
          const n = $('#f_name');
          if (n && i == null)
            n.addEventListener('change', () => {
              const f = fromContact(n.value);
              for (const k of ['cat', 'address', 'url']) {
                const e = $('#f_' + k);
                if (e && f[k] && (!e.value || k == 'address')) e.value = f[k];
              }
            });
        },
        d:
          i == null
            ? 'Pick the supplier from the contact book.'
            : 'Who is the supplier? Change the name in the contact book.',
        f: [
          i == null
            ? {
                k: 'name',
                l: 'Supplier (From The Contact Book)',
                t: 'select',
                o: ['', ...AV, NEWCO],
                req: 1,
                w: 'full',
                hint: 'Not listed? Pick ' + NEWCO + ' to add them to the contact book and here in one go',
              }
            : { k: 'name', l: 'Supplier Name', ro: 1, max: 60, w: 'full', hint: 'Rename in the Contact Book' },
          { k: 'cat', l: 'What They Supply', t: 'select', o: ['', ...SUPCAT], req: 1 },
          { k: 'brands', l: 'Brands Or Ranges', max: 120, hint: 'e.g. Rehau, Residence 9' },
          { k: 'vat', l: 'VAT Number', max: 20 },
          { k: 'coNo', l: 'Company Number', max: 20 },
          {
            k: 'url',
            l: 'Website Or Status Page',
            t: 'url',
            max: 300,
            w: 'full',
            hint: 'Optional. Must start with https://',
          },
          {
            k: 'address',
            l: 'Address (From The Contact Book)',
            ro: 1,
            w: 'full',
            hint: 'Change it in the Contact Book',
          },
        ],
      },
      {
        t: 'Account',
        d: 'Your account with them',
        f: [
          { k: 'account', l: 'Our Account Number', max: 40 },
          {
            k: 'terms',
            l: 'Payment Terms',
            t: 'select',
            o: [
              '',
              'Pro forma (pay before)',
              'Cash on delivery',
              '7 days',
              '14 days',
              '30 days',
              '30 days end of month',
              '60 days',
              'Monthly account',
            ],
          },
          { k: 'payBy', l: 'How We Pay', t: 'select', o: ['', 'BACS', 'Card', 'Direct debit', 'Pro forma', 'Cheque'] },
          /* the discount they give us; Inventory works out our cost from it (v19.18.27: one box, it was twice) */
          /* (v19.18.28, the owner's request) profile and component discounts, with General used for anything else */
          { k: 'discProfile', l: 'Profile Discount (%)', t: 'number', max: 100, dp: 1 },
          { k: 'discComp', l: 'Component Discount (%)', t: 'number', max: 100, dp: 1 },
          {
            k: 'disc',
            l: 'General Discount (%)',
            t: 'number',
            max: 100,
            dp: 1,
            hint: 'Used when the profile or component discount is empty',
          },
          { k: 'credit', l: 'Credit Limit (£)', t: 'number', max: 1e7 },
          { k: 'minOrder', l: 'Minimum Order (£)', t: 'number', max: 1e6 },
          { k: 'carFree', l: 'Free Delivery Over (£)', t: 'number', max: 1e6 },
          { k: 'carCost', l: 'Delivery Charge (£)', t: 'number', max: 1e5 },
          /* (v19.18.95, the owner's request) the price increase can be typed here too. (v19.18.108, the owner's request) at the bottom of the step, with its history under it: applied once on save, not kept.
             (v19.18.99, the owner's choice) every account can use it, like the discounts */
          ...(i != null
            ? [
                {
                  k: 'rise',
                  l: 'Price Increase (%)',
                  t: 'number',
                  min: -50,
                  max: 100,
                  dp: 2,
                  w: 'full',
                  hint: 'e.g. 3.5 raises all ' + supPriced(x).length + ' stock lines once, when you save',
                },
              ]
            : []),
        ],
        foot: () => (i != null ? riseInfoH(x) : ''),
      },
      {
        t: 'Ordering',
        d: 'How to place an order and when it comes',
        f: [
          {
            k: 'orderBy',
            l: 'How We Order',
            t: 'select',
            o: ['', 'Email', 'Online portal', 'Phone', 'Rep visit', 'EDI'],
          },
          { k: 'portal', l: 'Ordering Portal Link', t: 'url', max: 300, hint: 'Optional. Must start with https://' },
          { k: 'cutoff', l: 'Order Cut-Off Time', t: 'time' },
          { k: 'lead', l: 'Lead Time (Days)', t: 'number', max: 365, dp: 0 },
          /* (v19.18.63, the owner's request) any of Monday to Sunday, not a fixed list of choices */
          { k: 'days', l: 'Delivery Days', t: 'days', w: 'full' },
          { k: 'orderEmail', l: 'Orders / Accounts Email', t: 'email', w: 'full' },
        ],
      },
      {
        t: 'People',
        d: 'Who you speak to, main contact first',
        /* (v19.18.112, the owner's request) the main contact is the first person, no boxes of its own */
        f: [],
        /* (v19.18.108, the owner's request) as many people as needed, each with a role: the supplier window's People
           tab shows them as a contact tree */
        foot: (v) => pplEditH(v),
        read: (v) => {
          v.people = pplRead();
          const e = pplCheck(v.people);
          if (e) pplOpenBad();
          return e;
        },
      },
      /* (v19.18.113, the owner's request) how the supplier looks on the printed Contact Board (supplier-board.js) */
      { ...boardStep(), foot: (v) => boardFoot(v, supCol(v.name)), read: boardRead },
      {
        t: 'Quality',
        d: 'Standards and how they are doing',
        f: [
          {
            k: 'certs',
            l: 'Certificates',
            max: 160,
            w: 'full',
            hint: 'e.g. BSI Kitemark, PAS 24, Secured by Design, FSC',
          },
          { k: 'insExp', l: 'Insurance Expires', t: 'date' },
          { k: 'rating', l: 'Our Rating', t: 'select', o: ['', 'Excellent', 'Good', 'OK', 'Poor'] },
          { k: 'notes', l: 'Notes', t: 'area', max: 1000, w: 'full' },
          { k: 'feed', l: 'Feed Relay URL (Optional, For Live Order Feeds)', t: 'url', max: 300, w: 'full' },
        ],
      },
      { t: 'Review', d: 'Check and save', review: 1 },
    ],
    check: (st, v) => {
      if (st == 0) {
        if (v.name == NEWCO) {
          setTimeout(supNewCo, 0);
          return 'Opening the contact form';
        }
        if (!v.name) return 'Pick a supplier from the contact book';
        /* (v19.18.62) a supplier being edited may have no Contact Book card yet (made from the Inventory window):
           saving gives it one, so it is never stuck here */
        const cc = conOf(v.name) || (i != null ? {} : null);
        if (!cc) return 'That company is not in the contact book';
        if (!v.cat) return 'Pick what they supply';
        if (conOf(v.name)) v.address = [cc.addr, cc.town, cc.pc].filter(Boolean).join(', ');
        if (i == null) {
          if (!v.contact) v.contact = cc.name || '';
          if (!v.phone) v.phone = cc.phone || '';
          if (!v.email) v.email = cc.email || '';
          if (!v.role) v.role = cc.role || '';
        }
        if (v.url && !SAFE.url(v.url)) return 'The website must be an https:// link';
        if (state.suppliers.some((s, j) => j !== i && s.name.toLowerCase() == v.name.toLowerCase()))
          return 'A supplier with that name already exists';
      }
      if (st == 2 && v.portal && !SAFE.url(v.portal)) return 'The ordering portal must be an https:// link';
      if (st == 3) {
        const bad = lines(v.emails).find((e) => !SAFE.email(e));
        if (bad) return bad + ' does not look like an email address';
      }
    },
    save: (v) => {
      const keys = [
          'name',
          'cat',
          'brands',
          'vat',
          'coNo',
          'url',
          'address',
          'account',
          'terms',
          'payBy',
          'credit',
          'disc',
          'discProfile',
          'discComp',
          'minOrder',
          'carFree',
          'carCost',
          'orderBy',
          'portal',
          'cutoff',
          'lead',
          'days',
          'contact',
          'role',
          'email',
          'orderEmail',
          'people',
          'emails',
          'phone',
          'hours',
          'boardName',
          'boardSub',
          'boardCol',
          'boardLogo',
          'boardPlate',
          'certs',
          'insExp',
          'rating',
          'notes',
          'feed',
        ],
        o = {};
      keys.forEach((k) => {
        if (v[k] !== undefined) o[k] = v[k];
      });
      /* the older single rep and alternative contact are now in the people list */
      /* (v19.18.111) and so are the other emails: each is a person's email now */
      if (o.people) Object.assign(o, { rep: '', repTel: '', altContact: '', emails: '' }, pplMain(o.people));
      if (i == null) {
        repos.suppliers.add(o);
        celebrate('Supplier Added', o.name);
        contactFromSup(o.name, o);
        audit('Supplier added', o.name, '');
        toast(o.name + ' added');
      } else {
        const old = x.name;
        repos.suppliers.changed(Object.assign(x, o));
        contactFromSup(old, x);
        if (old != o.name) {
          state.items.forEach((y) => {
            if (y.supplier == old) y.supplier = o.name;
          });
          state.deliveries.forEach((y) => {
            if (y.supplier == old) y.supplier = o.name;
          });
        }
        audit('Supplier edited', o.name, old != o.name ? 'Renamed from ' + old : '');
        const pct = +v.rise || 0;
        if (pct) {
          const n = supPriceApply(x, pct);
          toast(
            'Saved. ' +
              n +
              ' stock line' +
              (n == 1 ? '' : 's') +
              ' ' +
              (pct > 0 ? 'up' : 'down') +
              ' ' +
              Math.abs(pct) +
              '%'
          );
        } else toast('Saved');
      }
    },
    del: i != null ? () => delSup(i) : null,
  });
}
/* ---- (v19.18.94, the owner's request) a supplier's price increase: one % raises the cost of every stock line that
   comes from them, both the regular cost and what we pay (the discount is kept, so our cost goes up by the same %).
   A minus number lowers them. Each increase is kept on the supplier, newest first, and shown on its Account card. */
const r2 = (n) => Math.round(n * 100) / 100;
/** the stock lines (products) a supplier's price increase changes */
export const supPriced = (x) => products().filter((p) => p.supplier == x.name);
export function supPriceRise(i) {
  const x = state.suppliers[i];
  if (!x) return;
  const L = supPriced(x);
  if (!L.length) {
    toast(x.name + ' has no stock lines to change');
    return;
  }
  form(
    'Price Increase: ' + x.name,
    [
      {
        k: 'pct',
        l: 'Price Increase (%)',
        t: 'number',
        req: 1,
        min: -50,
        max: 100,
        dp: 2,
        w: 'full',
        hint:
          'Raises the regular cost and our cost on all ' +
          L.length +
          ' stock line' +
          (L.length == 1 ? '' : 's') +
          ' from ' +
          x.name +
          '. A minus number lowers them.',
      },
    ],
    {},
    (o) => {
      const pct = +o.pct || 0;
      if (!pct) {
        toast('Type the increase, e.g. 5 for 5%');
        return false;
      }
      const n = supPriceApply(x, pct);
      toast(
        x.name +
          ': ' +
          n +
          ' stock line' +
          (n == 1 ? '' : 's') +
          ' ' +
          (pct > 0 ? 'up' : 'down') +
          ' ' +
          Math.abs(pct) +
          '%'
      );
    }
  );
}
/** apply a price increase of pct % to every stock line from supplier x; returns how many lines changed */
export function supPriceApply(x, pct) {
  if (!x || !(Math.abs(pct) > 0)) return 0;
  const f = 1 + pct / 100,
    L = supPriced(x);
  L.forEach((p) =>
    prodRows(p.pid).forEach((r) => {
      if (+r.cost > 0) r.cost = r2(+r.cost * f);
      if (r.listCost != null && r.listCost !== '' && +r.listCost > 0) r.listCost = r2(+r.listCost * f);
      repos.stockRows.changed(r);
    })
  );
  x.rises = [{ pct, at: today(), lines: L.length }, ...(Array.isArray(x.rises) ? x.rises : [])].slice(0, 20);
  repos.suppliers.changed(x);
  store();
  audit('Price increase', x.name, pct + '% on ' + L.length + ' stock lines');
  return L.length;
}
/** the supplier's last price increase as text, e.g. "5% on 12 Mar 2026" */
/** (v19.18.108, the owner's request) Edit Supplier, Account: what the price increase does, and the last ones */
function riseInfoH(x) {
  const R = Array.isArray(x.rises) ? x.rises : [],
    n = supPriced(x).length,
    pc = (p) => (p > 0 ? '+' : '') + p + '%';
  return String(
    html`<div class="rise-i"><h3 class="fsec">Price Increases</h3><div class="rise-k"><span><small>Last Increase</small><b>${R[0] ? pc(R[0].pct) : 'None yet'}</b></span><span><small>When</small><b>${R[0] ? fd(R[0].at) : '-'}</b></span><span><small>Stock Lines It Changes</small><b>${n}</b></span></div>${
      R.length > 1
        ? html`<div class="rise-h"><small>Earlier</small>${R.slice(1, 6).map((r) => html`<span>${pc(r.pct)} on ${fd(r.at)}${r.lines ? ' (' + r.lines + ' line' + (r.lines == 1 ? '' : 's') + ')' : ''}</span>`)}</div>`
        : ''
    }</div>`
  );
}
export const supLastRise = (x) => {
  const r = Array.isArray(x.rises) && x.rises[0];
  return r ? (r.pct > 0 ? '+' : '') + r.pct + '% on ' + fd(r.at) : '';
};
/* (v19.18.106, the owner's choice) every account can delete a supplier */
export function delSup(i) {
  const x = state.suppliers[i];
  if (!x) return;
  askYes(
    'Delete ' + x.name + '?',
    'Stock items keep the supplier name. This cannot be undone.',
    'Delete supplier',
    () => {
      repos.suppliers.remove((s) => s === x);
      audit('Supplier deleted', x.name, '');
      store();
      render();
    },
    true
  );
}
export function stockNoSupplier() {
  uiState.inv.f = 'nosup';
  uiState.inv.v = 'products';
  go('stock');
}
