/* features/stock/item-window: The product window: adding, removing, requesting and editing stock. */
import { SIDE } from '../../config/colours.js';
import { barLenOf } from '../../domain/barcut.js';
import { barPriced, barShare, longestOf, metresOf } from '../../domain/bar-price.js';
import { MAX_PHOTOS, UNITS } from '../../config/constants.js';
import { today } from '../../core/dates.js';
import { onClick } from '../../core/actions.js';
import { $, $$, capsAsTyped, esc } from '../../core/dom.js';
import { html, raw } from '../../core/html.js';
import { m0, money } from '../../core/format.js';
import { ICONS, svg } from '../../core/icons.js';
import { SAFE } from '../../data/sanitize.js';
import { repBtn } from './reports.js';
import * as repos from '../../data/repository.js';
import { plugInCombo, plugInCreate } from '../../ui/components/pickers.js';
import { subAreaPut, subAreas } from './sub-areas.js';
import { audit } from '../../data/audit.js';
import { store } from '../../data/persistence.js';
import { state } from '../../data/state.js';
import {
  CONDITIONS,
  QC_STATUS,
  byUid,
  colTxt,
  hasLoc,
  ikey,
  moveRow,
  nextOrd,
  normCode,
  prod,
  prodRows,
  products,
  ro,
  stkId,
  stockText,
  mLabel,
  unitShort,
  stt,
  unitOf,
  qtyText,
  whereOf,
} from '../../domain/stock.js';
import { can } from '../../domain/permissions.js';
import { need } from '../auth/session.js';
import { SEL, pphotos } from './stock.js';
import { SUPN, discKind, supDiscOf } from '../suppliers/suppliers.js';
import { pickC } from '../../ui/forms/colour-picker.js';
import { fieldErr, fieldH, readFields } from '../../ui/forms/form.js';
import { gallery, setPhotoList, tmp } from '../../ui/forms/photos.js';
import { askIn, askYes, closeModal, openModal } from '../../ui/modal.js';
import { go, render, view } from '../../ui/shell/router.js';
import { toast } from '../../ui/toast.js';
import { STOCK_AREAS, listChoices, stockLists } from '../../domain/stock-lists.js';

/* ---------------- one wide item window for Edit, Add, Remove and Request ---------------- */
export let ieIdx = 0,
  ieKey = null,
  ieMode = 'edit',
  iePre = {};
export function stockForm(kind, k, pre) {
  itemWindow(kind, k, pre);
}
export function editItem(k) {
  itemWindow('edit', k);
}
/** (v19.18.25, the owner's rule) Remove and Request only pick a product that is already in Inventory */
const pickOnly = () => ieMode == 'remove' || ieMode == 'request';
export function ieFields() {
  const Ad = can('money'),
    Own = can('manage'),
    ed = ieMode == 'edit',
    r = (ieKey && prod(ieKey)) || {};
  return [
    /* Product: Stock ID | Item code | Unit, then Qty | Barcode | Length (length sits under unit) */
    {
      k: 'pid',
      l: ed && Own && !ieView ? 'Stock ID (admin override, must be unique)' : 'Stock ID',
      ro: !(ed && Own) && !pickOnly(),
      /* (v19.18.24) admin-only boxes show the lock, as in My Details */
      lock: ed && !Own,
      req: !pickOnly(),
      /* (v19.18.28) on Remove and Request the Stock ID is where you start: it has the star, so it glows first */
      star: pickOnly(),
      max: 24,
      sec: 'p',
      ...(pickOnly() ? { ph: 'Type or scan', scan: 1 } : {}),
    },
    {
      k: 'item',
      l: 'Item code',
      scan: ieMode != 'edit',
      ro: ed && !Ad,
      req: 1,
      max: 64,
      /* (v19.18.26) the site's own pick list of codes in stock, not the browser's grey drop-down */
      combo: 'stockCodes',
      sec: 'p',
      lock: ed && !Ad,
    },
    {
      k: 'desc',
      l: 'Description',
      max: 160,
      w: 'full',
      sec: 'p',
      ph: 'What it is, e.g. Outer frame 70mm or Window handle, chrome',
      ro: pickOnly(),
      /* (v19.18.24, the owner's rule) every product has a description: required when a product is made or edited
         (checked in ieSave), not when adding to, requesting or receiving one that is already in stock */
      star: ieMode == 'edit' || ieMode == 'add',
    },
    /* (v19.18.24, the owner's layout) Unit, then its number (numbers only), then Product Group */
    /* (v19.18.43, the owner's rule) a new product starts on "-": the unit has to be picked, it is not assumed */
    {
      k: 'unit',
      l: 'Unit',
      t: 'select',
      o: ['', ...UNITS],
      sec: 's',
      ro: pickOnly(),
      req: ieMode == 'add' || ieMode == 'edit',
    },
    { k: 'length', l: lenBox(unitOf(r)).l, max: 12, sec: 's', ph: lenBox(unitOf(r)).ph },
    { k: 'group', l: 'Product group', t: 'select', o: listChoices(stockLists().groups, r.group), sec: 's' },
    ed
      ? { k: 'stock', l: 'Current stock', t: 'number', max: 1e7, sec: 's', ph: 'Changing it logs an adjustment' }
      : {
          k: 'qty',
          l: ieMode == 'remove' ? 'Quantity to remove' : 'Quantity',
          t: 'number',
          req: 1,
          pos: 1,
          max: 1e6,
          sec: 's',
        },
    { k: 'barcode', l: 'Barcode', max: 64, sec: 'b' },
    /* (v19.18.24) the side each colour is on, faint inside the box instead of under it */
    {
      k: 'cInName',
      l: 'Colour in (B)',
      t: 'colour',
      w: 'full',
      sec: 'c',
      ph: SIDE.B + ': name, code or RAL',
      ro: ieMode == 'request',
    },
    {
      k: 'cOutName',
      l: 'Colour out (A)',
      t: 'colour',
      w: 'full',
      sec: 'c',
      ph: SIDE.A + ': name, code or RAL',
      ro: ieMode == 'request',
    },
    ...(!pickOnly()
      ? [
          {
            k: 'reorder',
            l: 'Reorder level',
            t: 'number',
            max: 1e6,
            dp: 0,
            sec: 'o',
            /* (v19.18.25, the owner's choice) empty means 0, with no note */
          },
          { k: 'reorderQty', l: 'Reorder quantity', t: 'number', max: 1e6, dp: 0, sec: 'o' },
          { k: 'lead', l: 'Lead time (days)', t: 'number', max: 365, dp: 0, sec: 'o' },
          /* (v19.18.37, the owner's rule) whether ordering it means a paint charge, kept on the product so a request
             already knows */
          {
            k: 'paintCharge',
            l: 'Paint charge when ordered',
            t: 'select',
            o: [
              ['', '-'],
              ['No', 'No paint charge'],
              ['Yes', 'Yes, Paint Charge'],
            ],
            sec: 'o',
          },
        ]
      : []),
    /* (v19.18.70, the owner's rule) the cost boxes show in every window, View and Edit too; an account that cannot
       change costs sees them locked */
    ...(!pickOnly()
      ? [
          /* (v19.18.26, the owner's choice) the regular price, the supplier's discount (kept on the supplier), and what we
             pay worked out from them: that is the cost each used for stock value */
          {
            k: 'listCost',
            l: 'Regular cost each (£)',
            t: 'number',
            ro: ed && !Ad,
            max: 1e6,
            sec: 'o',
            ph: ieMode == 'add' && r.pid ? 'Empty keeps the current cost' : '',
          },
          /* (v19.18.70, the owner's rule) aluminium in metres is priced by the full bar: the regular cost is the full
             bar's, and a shorter length costs its share. Shows only for aluminium in metres. */
          {
            k: 'fullLen',
            l: 'Full bar length (M)',
            t: 'number',
            ro: ed && !Ad,
            max: 20,
            sec: 'o',
          },
          /* (v19.18.37, the owner's request) the supplier's own discounts to pick from (Profile, Component,
             General), or type a special % for this product */
          {
            k: 'disc',
            l: 'Supplier discount',
            t: 'select',
            ro: ed && !Ad,
            o: discChoices(r.supplier, r.discSpecial),
            create: 'discPct',
            sec: 'o',
          },
          /* worked out from the two boxes before it, so it reads as a locked figure and cannot be clicked into (v19.18.43) */
          { k: 'netCost', l: 'Our cost each (£)', ro: 1, sec: 'o', ph: 'Auto' },
        ]
      : []),
    {
      k: 'area',
      l: 'Location',
      t: 'select',
      /* (v19.18.67, the owner's rule) the Location is where it is counted at stock take: the owner's areas, then any
         other already used (nothing is lost) */
      o: listChoices(
        [...new Set([...STOCK_AREAS, ...(state.stockAreas || []), ...products().map((p) => p.area)])].filter(
          (a) => a && a != '-'
        ),
        r.area && r.area != '-' ? r.area : ''
      ),
      sec: 'l',
      create: 'stockArea',
    },
    {
      k: 'location',
      l: 'Sub area',
      /* (v19.18.77, the owner's choice) a drop-down like Location: search it, or add one that is not there. It lists
         every Sub Area in use */
      t: 'select',
      o: ['', ...subAreas(r.location)],
      create: 'stockLoc',
      sec: 'l',
      ro: pickOnly(),
    },
    ...(pickOnly()
      ? [{ k: 'supplier', l: 'Supplier', ro: 1, sec: 'l' }]
      : [
          {
            k: 'supplier',
            l: 'Supplier',
            t: 'select',
            o: SUPN(r.supplier),
            req: ieMode == 'add' && !r.pid,
            sec: 'l',
            create: 'supplier',
          },
        ]),
    /* profiles cut from full bars: listed in the Cutting Optimiser with their bar length */
    ...(ieMode == 'edit' || ieMode == 'add'
      ? [
          /* (v19.18.4, the owner's rule) only aluminium profiles are cut in the Cutting Optimiser, not timber; the
             bar length comes from the Length box (6.5M) */
          {
            k: 'material',
            /* (v19.18.37, the owner's rule) a product in metres must say what profile it is */
            l: 'Material (profile type)',
            t: 'select',
            o: listChoices(MATERIALS, matOf(r.pid || '')).slice(1),
            sec: 'k',
          },
        ]
      : []),
    ...(ieMode == 'edit' || ieMode == 'add'
      ? [
          { k: 'qc', l: 'QC status', t: 'select', o: QC_STATUS, sec: 'q' },
          { k: 'cond', l: 'Condition', t: 'select', o: CONDITIONS, sec: 'q' },
          { k: 'damaged', l: 'Damaged / unusable qty', t: 'number', max: 1e6, dp: 0, sec: 'q' },
          { k: 'batch', l: 'Batch / lot number', max: 40, sec: 'q' },
          { k: 'expiry', l: 'Use by / expiry', t: 'date', sec: 'q' },
          { k: 'coshh', l: 'Hazardous (COSHH)', t: 'select', o: ['', 'No', 'Yes'], sec: 'q' },
          { k: 'qcNote', l: 'QC notes', w: 'full', max: 200, sec: 'q' },
        ]
      : []),
    ...(ieMode == 'request'
      ? [
          { k: 'note', l: 'Needed for (job, reason)', w: 'full', max: 160, sec: 'n' },
          /* (v19.18.26, the owner's choice) a profile wanted in another colour is sprayed, at a charge */
          { k: 'paint', l: 'Needs spraying to another colour (paint charge)', t: 'tick', w: 'full', sec: 'n' },
        ]
      : [{ k: 'notes', l: ed ? 'Notes' : 'Product notes', t: 'area', w: 'full', sec: 'n' }]),
  ];
}
export let ieView = false;
/* (v19.18.50, the owner's request) each window shows only the boxes its job needs. Remove asks only what identifies
   the product and how many; Request adds the job and supplier. A hidden box keeps its value, because the length,
   colours and area are what pick out the product. (v19.18.64, the owner's request) Add shows every box Edit does
   (ordering settings, quality check, notes), so a new product is filled in once, not added and then edited. */
const IE_HIDE = {
  remove: ['group', 'barcode', 'supplier', 'notes'],
  request: ['group', 'barcode', 'location', 'area'],
};
function ieTrim(mode) {
  (IE_HIDE[mode] || []).forEach((k) => {
    const w = $('#f_' + k)?.closest('.ff');
    if (w) w.hidden = true;
  });
  /* the colours of a product being taken or requested are locked: no swatches to pick from */
  if (pickOnly()) document.querySelectorAll('#mbox .ie-f .sws').forEach((x) => (x.hidden = true));
  document.querySelectorAll('#mbox .ie-f fieldset').forEach((fs) => {
    fs.hidden = ![...fs.querySelectorAll('.ff')].some((w) => !w.hidden);
  });
}
/* Add or Request for a code already in stock, with a length, colours or area no product has: asked once */
let ieNewOk = false;
/* (v19.18.104) the product whose saved photos are showing because it was picked (not ones added here) */
let iePhFrom = null;
/** (v19.18.104, the owner's rule) a picked product's saved photos show by themselves, in place of the last pick's;
    nothing to upload or take for a product that already exists */
function pickPhotos(pid) {
  if (pid ? iePhFrom == pid : !iePhFrom) return;
  if (tmp.length && !iePhFrom) return;
  iePhFrom = pid || null;
  ieIdx = 0;
  setPhotoList(pid ? pphotos(pid).slice() : [], ieDraw);
  ieDraw();
}
export function itemWindow(mode, k, pre) {
  const view = (ieView = mode == 'view');
  if (view) mode = 'edit';
  const r = (k && prod(k)) || null;
  if (mode == 'edit' && !r) return;
  ieMode = mode;
  ieNewOk = false;
  ieKey = r ? r.pid : null;
  iePre = pre || {};
  ieIdx = 0;
  iePhFrom = r && mode != 'edit' ? r.pid : null;
  setPhotoList(r ? pphotos(r.pid).slice() : [], ieDraw);
  const ed = mode == 'edit',
    clean = (x) => (x && x != '-' ? x : '');
  const v = r
    ? {
        ...r,
        length: lenShow(clean(r.length)),
        cInName: clean(r.cInName),
        cOutName: clean(r.cOutName),
        location: hasLoc(r) ? r.location : '',
        unit: unitOf(r),
        reorder: String(ro(r) || 0),
        reorderQty: String(r.reorderQty || 0),
        qty: iePre.qty || (mode == 'remove' ? '' : 1),
        cost: ed ? r.cost : '',
        /* (v19.18.70) a product saved without its regular cost has it worked back from what we pay */
        listCost: ed ? listOf(r) || '' : '',
        disc: String(discOf(r)),
        fullLen: r.fullLen ? String(r.fullLen) : '',
        netCost: ed ? money(+r.cost || 0) : '',
        barcode: r.barcode || r.item,
        notes: r.notes || '',
        isBar: (state.cutProf || {})[r.pid] ? 'Yes' : 'No',
        material: matOf(r.pid),
      }
    : {
        pid: mode == 'remove' || mode == 'request' ? '' : stkId(),
        item: '',
        unit: '',
        qty: mode == 'remove' ? '' : 1,
        length: '',
        cInName: '',
        cOutName: '',
        cIn: '',
        cOut: '',
        reorder: '0',
        reorderQty: '0',
        cost: '',
        listCost: '',
        disc: '0',
        fullLen: '',
        netCost: '',
        location: '',
        supplier: '',
        barcode: '',
        isBar: 'No',
        material: '',
      };
  const F = ieFields(),
    sec = (t, s, cls) => {
      const L = F.filter((f) => f.sec == s);
      return L.length
        ? `<fieldset><legend>${t}</legend><div class="grid ${cls || ''}">${L.map((f) => fieldH(f, v)).join('')}</div></fieldset>`
        : '';
    };
  const T = {
      edit: (view ? '' : 'Edit ') + (r ? r.item : ''),
      add: 'Add Stock',
      remove: 'Remove Stock',
      request: 'Request Stock',
    }[mode],
    B = { edit: 'Save changes', add: 'Add stock', remove: 'Remove stock', request: 'Send request' }[mode];
  const s = r ? stt(r) : null;
  openModal(
    `<div class="ie-h" ${mode == 'add' || mode == 'edit' ? 'data-guide="all"' : ''}><div><h2>${esc(T)}</h2><span class="muted" id="ieSub">${r ? ieSub(r, s) : mode == 'remove' || mode == 'request' ? 'Type or scan the Stock ID or item code, then pick the product' : 'Type or scan the item code: pick it if it is already in Inventory, or a new product gets a Stock ID automatically'}</span>${!r && mode != 'edit' ? '<div class="ie-pick" id="iePick"></div>' : ''}</div><button class="mx" data-act="closeModal" aria-label="Close">&times;</button></div>
  <div class="ie"><div class="ie-ph"><div class="ie-main" id="ieMain"></div><div class="ie-strip" id="ieStrip"></div>
     <div class="prow" id="iePhUp"><label class="btn ghost sm">${svg(ICONS.photo)}Take photo<input type="file" accept="image/*" capture="environment" hidden data-onchange="addPh" data-args-change="[{&quot;$&quot;:&quot;this&quot;}]"></label><label class="btn ghost sm">Upload photos<input type="file" accept="image/*" multiple hidden data-onchange="addPh" data-args-change="[{&quot;$&quot;:&quot;this&quot;}]"></label><span class="muted" style="align-self:center;font-size:.75rem">Up to ${MAX_PHOTOS}, resized automatically</span></div>
     <div class="ie-stats" id="ieStats"></div></div>
   <div class="ie-f">${sec('Product', 'p', 'ie-prod')}${sec('Size And Quantity', 's', 'ie-three')}${sec('Barcode', 'b')}${sec('Colours', 'c')}${sec('Location And Supplier', 'l')}${sec('Stock And Ordering', 'o')}${sec('Cutting', 'k')}${sec('Quality Check', 'q')}${sec(mode == 'request' ? 'Request' : 'Notes', 'n')}</div></div>
  ${view ? `<div class="mact"><button class="btn ghost" ${repBtn(r.pid)}>Report</button><button class="btn ghost" ${onClick('stockForm', 'request', r.pid)}>Request stock</button><button class="btn ghost" data-act="closeModal">Close</button><button class="btn" ${onClick('itemWindow', 'edit', r.pid)}>Edit</button>` : `<div class="mact">${ed && can('manage') ? `<button class="btn ghost l" style="color:var(--red)" ${onClick('delProduct', r.pid)}>Delete product</button>` : ''}${r ? `<button class="btn ghost" ${repBtn(r.pid)}>Report</button>` : ''}<button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn ${mode == 'remove' ? 'red' : mode == 'add' ? 'green' : ''}" data-act="ieSave">${B}</button>`}</div>`,
    'xl'
  );
  $('#mbox').classList.add('ie-win');
  ieDraw();
  ieStats();
  ieTrim(mode);
  ['f_unit', 'f_length'].forEach((id) => {
    const e = $('#' + id);
    if (e) ['input', 'change'].forEach((t) => e.addEventListener(t, colStars));
  });
  colStars();
  costWire();
  fullWire();
  paintWire();
  const nc = $('#f_netCost');
  if (nc) {
    nc.tabIndex = -1;
    nc.classList.add('calc');
  }
  notesWire(r);
  /* (v19.18.62, the owner's request) a new or edited product's code and description are typed in capitals */
  if (mode == 'add' || mode == 'edit') ['#f_item', '#f_desc'].forEach((q) => capsAsTyped($(q)));
  qtySuffix();
  bcDeco({ diff: !!(r && r.barcode && r.barcode != r.item), val: r ? r.barcode || '' : '' });
  /* Cutting: the bar length shows only for a profile, and the "other" box only when Other is picked */
  barBoxes();
  ['f_material', 'f_unit', 'f_length'].forEach((id) => {
    const e = $('#' + id);
    if (e) {
      e.addEventListener('change', barBoxes);
      e.addEventListener('input', barBoxes);
    }
  });
  /* the Length box follows the unit (metres, pieces per pack, or a size) */
  const un = $('#f_unit');
  if (un) {
    un.addEventListener('change', () => {
      lenSync();
      barBoxes();
    });
    lenSync();
    barBoxes();
  }
  /* Remove Stock: a Stock ID typed or scanned picks that product. (v19.18.93, the owner's report) the number alone is
     enough, as on the bar label: "9" or "09" finds 0009 */
  const pidBox = $('#f_pid');
  /* (also when the window was opened from a product: the Stock ID box can still be changed, and it was ignored) */
  if ((mode == 'remove' || mode == 'request') && pidBox) {
    pidBox.setAttribute('inputmode', 'numeric');
    pidBox.setAttribute('autocomplete', 'off');
    pidBox.addEventListener('input', () => {
      const t = pidBox.value.trim(),
        v = normCode(padId(t)),
        x = v && products().find((p) => normCode(p.pid) == v);
      if (x && x.pid != ieKey) iePickProd(x.pid);
      else if (!x) {
        /* (v19.18.30, the owner's request) as the Stock ID changes the window follows it: no match, nothing picked
           (the last product's details are cleared), and a note says so; an empty box shows nothing */
        pickClear(true);
        removePick(null, '', v ? 'No product has Stock ID ' + pidBox.value.trim() : ' ');
      }
    });
  }
  if (view) {
    const b = $('#mbox');
    b.classList.add('ie-view');
    b.querySelectorAll('.ie-f input,.ie-f select,.ie-f textarea,.ie-f button,.ie-ph .prow input').forEach(
      (e) => (e.disabled = true)
    );
    const mv = prodRows(r.pid)
      .filter((x) => x.type != 'import')
      .slice(0, 6);
    $('#mbox .ie-f').insertAdjacentHTML(
      'beforeend',
      `<fieldset><legend>Recent Movements</legend>${mv.map((x) => `<div class="row"><span><span class="tag ${x.type == 'add' ? 'g' : x.type == 'remove' ? 'r' : 'y'}">${esc(x.type == 'add' ? 'In' : x.type == 'remove' ? 'Out' : 'Request')}</span> ${x.qty} ${esc(unitOf(x))} by ${esc(x.user)}</span><span class="muted">${esc(x.time)}</span></div>`).join('') || '<p class="empty">No movements yet.</p>'}</fieldset>`
    );
  }
  if (!ed) {
    /* a check that starts another (a product picked fills the boxes) runs it straight after, never inside itself */
    let busy = false,
      again = false;
    const sync = () => {
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      try {
        let n = 0;
        do {
          again = false;
          syncNow();
        } while (again && ++n < 5);
      } finally {
        busy = false;
      }
    };
    const syncNow = () => {
      const g = (i) => ($('#f_' + i) || {}).value || '',
        /* (v19.18.24) the number box holds just the number, so lengths are compared as numbers ("6.5M" = "6.5",
           and a word such as "EA" is no length) */
        /* (v19.18.78) adding: the Sub Area counts too, so another Sub Area makes its own product; taking out or
           requesting: the Sub Area box only shows the picked product's, so it is not part of the match */
        own = !pickOnly(),
        ex = state.items.find(
          (x) =>
            lkey({ ...x, location: own ? x.location : '' }) ==
            ikey({
              item: g('item'),
              length: lenShow(g('length')),
              cInName: g('cInName'),
              cOutName: g('cOutName'),
              area: g('area'),
              location: own ? g('location') : '',
            })
        );
      /* (v19.18.93) a Stock ID being typed as its short number ("1" for 0001) is left as typed, so the next digit
         ("10") still works */
      const pb = $('#f_pid'),
        want = ex ? ex.pid : pickOnly() ? '' : stkId();
      if (!(document.activeElement == pb && want && normCode(padId(pb.value)) == normCode(want))) pb.value = want;
      if (!ex && pickOnly() && ieKey) pickClear(false);
      /* one product has this code: it was picked, and that pick has already updated the window */
      if (!r && removePick(ex, g('item')) === true) return;
      if (ex && ex.pid != ieKey) {
        ieKey = ex.pid;
        $('#f_unit').value = unitOf(ex);
        fillFrom(ex);
        lenSync();
        barBoxes();
        pickPhotos(ex.pid);
      } else if (!ex) {
        if (ieKey && mode == 'add') unfill();
        ieKey = null;
        pickPhotos(null);
      }
      ieStats();
    };
    ['item', 'length', 'cInName', 'cOutName', 'area', 'location'].forEach((i) => {
      const e = $('#f_' + i);
      e && ['input', 'change'].forEach((t) => e.addEventListener(t, sync));
    });
    $$('#mbox .sws button').forEach((b) => b.addEventListener('click', () => setTimeout(sync)));
    /* (v19.18.63, the owner's report) a colour picked in the colour window (or written out from a code) was not
       heard, so the window stayed on the product it had found and saving added to it instead of making a new one */
    if (mode == 'add') $('#mbox').addEventListener('colour-picked', () => setTimeout(sync));
  }
  /* boxes added after the first lock (the barcode tick) are locked too */
  rmLock();
}
/** (v19.18.93) a Stock ID typed as its short number, as on the bar label: "9" or "09" is 0009 */
const padId = (t) => (/^\d{1,3}$/.test(String(t).trim()) ? String(t).trim().padStart(4, '0') : String(t).trim());
/* the line under the product window's title: Stock ID, how many movements, and the status as the list says it */
function ieSub(r, s) {
  const n = prodRows(r.pid).filter((x) => x.type != 'import').length;
  return String(
    html`Stock ID <code class="sid">${r.pid}</code> · ${n} movement${n == 1 ? '' : 's'} · <span class="tag ${s[1]}">${s[0] == 'OK' ? 'In Stock' : s[0]}</span>`
  );
}
/** (v19.18.35, the owner's rule) Remove Stock: once the product is picked it is known (code, unit, size, colours,
    where it is), so every box but the Stock ID and the quantity to remove is locked. (v19.18.43, the owner's rule)
    Remove and Request only work on a product already in Inventory, so until one is picked every box but the Stock
    ID and the item code is locked too; Request opens the rest up again once picked. */
function rmLock() {
  if (!pickOnly() || !$('#mbox .ie-f')) return;
  const on = !!ieKey,
    open = !on ? ['f_pid', 'f_item'] : ieMode == 'remove' ? ['f_pid', 'f_qty'] : null,
    keep = (open || []).map((id) => $('#' + id)).filter(Boolean);
  $$('#mbox .ie-f input, #mbox .ie-f select, #mbox .ie-f textarea, #mbox .ie-f button').forEach((e) => {
    const lock =
      !!open && !keep.some((k) => k == e || (e.tagName == 'BUTTON' && k.parentElement && k.parentElement.contains(e)));
    if (lock && !e.dataset.rmlock) {
      if (e.readOnly || e.disabled) return;
      e.dataset.rmlock = '1';
      if (e.tagName == 'TEXTAREA' || (e.tagName == 'INPUT' && !/^(checkbox|radio|file)$/.test(e.type)))
        e.readOnly = true;
      else e.disabled = true;
    } else if (!lock && e.dataset.rmlock) {
      delete e.dataset.rmlock;
      e.readOnly = false;
      e.disabled = false;
    }
  });
  $('#mbox').classList.toggle('rm-locked', !!open);
}
/** (v19.18.70, the owner's rule) A and B in different colours means it is sprayed: the paint charge reads Yes until
    someone picks otherwise */
const twoColours = (a, b) => {
  const c = (x) => String(x || '').trim();
  return !!c(a) && c(a) != '-' && !!c(b) && c(b) != '-' && c(a).toLowerCase() != c(b).toLowerCase();
};
function paintWire() {
  const pc = $('#f_paintCharge');
  if (!pc || pc.disabled) return;
  pc.addEventListener('change', () => (pc.dataset.t = '1'));
  const set = () => {
    if (pc.dataset.t) return;
    const two = twoColours(($('#f_cOutName') || {}).value, ($('#f_cInName') || {}).value);
    if (two && pc.value == '') {
      pc.value = 'Yes';
      pc.dataset.auto = '1';
    } else if (!two && pc.dataset.auto) {
      pc.value = '';
      delete pc.dataset.auto;
    }
  };
  ['f_cOutName', 'f_cInName'].forEach((id) => {
    const e = $('#' + id);
    if (e) ['input', 'change', 'colour-picked'].forEach((t) => e.addEventListener(t, set));
  });
  set();
}
/** (v19.18.37) Request: the paint charge tick follows the product's own setting when it has one (locked) */
function paintSync() {
  const t = $('#f_paint');
  if (ieMode != 'request' || !t) return;
  const p = ieKey && prod(ieKey),
    set = p && (p.paintCharge == 'Yes' || p.paintCharge == 'No');
  if (set) t.checked = p.paintCharge == 'Yes';
  else if (p && !t.dataset.t) t.checked = twoColours(p.cOutName, p.cInName);
  if (!t.dataset.w) {
    t.dataset.w = '1';
    t.addEventListener('change', () => (t.dataset.t = '1'));
  }
  t.disabled = !!set;
  t.title = set
    ? 'Set on the product: ' +
      (p.paintCharge == 'Yes' ? 'it is sprayed, so there is a paint charge' : 'no paint charge')
    : '';
}
/** (v19.18.102, the owner's rule) photos are added when a product is made or edited, not when stock of a product that
    already exists is added, taken out or requested: its photos still show, without Take Photo or Upload Photos.
    (v19.18.103) Remove and Request never offer them, even before the product is picked */
const phUpOff = () => ieMode == 'remove' || ieMode == 'request' || (ieMode != 'edit' && !!ieKey && !!prod(ieKey));
function phUp() {
  const u = $('#iePhUp'),
    m = $('#ieMain');
  if (u) u.hidden = phUpOff();
  if (m) m.classList.toggle('ie-none', phUpOff() && !tmp.length);
}
export function ieStats() {
  phUp();
  const el = $('#ieStats');
  if (!el) return;
  rmLock();
  paintSync();
  const r = ieKey && prod(ieKey);
  el.innerHTML = r
    ? `<div><small>In Stock</small><b>${esc(stockText(r))}</b></div><div><small>Reorder At</small><b>${ro(r)}</b></div><div><small>${can('money') ? 'Stock Value' : 'Our Cost Each'}</small><b>${can('money') ? m0(r.stock * r.cost) : money(r.cost)}</b></div>`
    : pickOnly()
      ? `<div style="grid-column:1/-1"><small>${ieMode == 'request' ? 'Request Stock' : 'Remove Stock'}</small><b>Pick a product first</b></div>`
      : `<div style="grid-column:1/-1"><small>New Product</small><b>Not in stock yet</b></div>`;
}
export function ieDraw() {
  const m = $('#ieMain'),
    s = $('#ieStrip');
  if (!m) return;
  ieIdx = Math.min(ieIdx, Math.max(0, tmp.length - 1));
  /* (v19.18.101) the product's photos show to check it is the right one; on a phone an empty photo box is left out
     when no photo can be added, so the quantity is in view */
  m.classList.toggle('ie-none', phUpOff() && !tmp.length);
  m.innerHTML = tmp.length
    ? `<img src="${SAFE.img(tmp[ieIdx])}" alt="Product photo ${ieIdx + 1}">`
    : `<div class="empty">${svg(ICONS.photo)}No photos yet.${phUpOff() ? '' : '<br>Take or upload a photo of this product.'}</div>`;
  s.innerHTML = tmp
    .map(
      (p, i) =>
        `<div class="th ${i == ieIdx ? 'on' : ''}"><img src="${SAFE.img(p)}" alt="Photo ${i + 1}" ${onClick('ieSel', i)}><button type="button" aria-label="Remove photo" ${onClick('rmPh', i)}>&times;</button></div>`
    )
    .join('');
}
export function ieSel(i) {
  ieIdx = i;
  ieDraw();
}
export function iePhotos(pid) {
  if (!tmp) return;
  const a = tmp.filter(SAFE.img).slice(0, MAX_PHOTOS);
  if (a.length) state.pphotos[pid] = a;
  else delete state.pphotos[pid];
}
export function ieSave() {
  const mode = ieMode,
    o = readFields(ieFields());
  if (!o) return;
  /* (v19.18.83) things counted in pieces (Each, Pair, PCS, Kit...) are booked in whole numbers: 2.5 handles was taken.
     Metres and Bulk can still take part amounts. */
  const unitNow = o.unit || (ieKey && unitOf(prod(ieKey))) || '';
  if (o.qty && !Number.isInteger(+o.qty) && unitNow != BAR_UNIT && unitNow != 'Bulk') {
    fieldErr($('#f_qty'), 'Quantity must be a whole number for ' + (unitNow || 'this unit'));
    return;
  }
  o.item = SAFE.code(o.item);
  if (mode == 'add' || mode == 'edit') {
    o.item = o.item.toLocaleUpperCase('en-GB');
    /* only a description that was typed: adding stock to a product leaves its saved description as it is */
    const was = ieKey && prod(ieKey);
    if (o.desc && (!was || o.desc != was.desc)) o.desc = String(o.desc).toLocaleUpperCase('en-GB');
  }
  /* the group and location come from the stock lists (or are what the product already had) */
  const was0 = ieKey && prod(ieKey);
  if (o.group && !stockLists().groups.includes(o.group) && !(was0 && was0.group == o.group)) o.group = '';
  /* (v19.18.75) a typed Sub Area takes the spelling of one already used, or is added as a new one */
  if (o.location !== undefined && !pickOnly()) o.location = subAreaPut(o.location);
  if ((mode == 'edit' || (mode == 'add' && !was0)) && !String(o.desc || '').trim()) {
    fieldErr($('#f_desc'), 'Description must be filled in');
    return;
  }
  /* (v19.18.31, the owner's rule) a length in metres means a profile or a bar: both colours must be chosen (No Colour
     counts as chosen) before it can be saved */
  if (mode == 'edit' || mode == 'add') {
    const miss = needCols().find((k) => {
      const e = $('#f_' + k);
      return e && !e.value.trim() && !e.dataset.none;
    });
    if (miss) {
      fieldErr($('#f_' + miss), 'Pick the colour (or No Colour): it is needed when a length in metres is given');
      return;
    }
    /* (v19.18.37, the owner's rules) a product in metres must have its profile type (material); an aluminium profile
       is at least 1 metre long */
    const mat = $('#f_material');
    if (o.unit == BAR_UNIT && mat && !mat.value) {
      fieldErr(mat, 'Pick the profile type: it is needed for a product in metres');
      return;
    }
    const metres = +String(o.length || '').replace(/m$/i, '');
    if (o.unit == BAR_UNIT && mat && mat.value == 'Aluminium' && !(metres >= 1)) {
      fieldErr($('#f_length'), 'An aluminium profile must be at least 1 metre long');
      return;
    }
  }
  /* (v19.18.26) cost each = the regular cost less the supplier's discount, worked out only when the regular cost or
     the discount was typed (an older product with no regular cost keeps its cost as it is) */
  /* (v19.18.70) the locked cost boxes of an account that cannot change costs are never read back */
  if (mode == 'edit' && !can('money')) {
    delete o.listCost;
    delete o.disc;
    delete o.fullLen;
  }
  /* (v19.18.70) the full bar a length of aluminium in metres is priced from; empty means the code's longest length */
  if (o.fullLen !== undefined) {
    if (barPriced(o.unit, o.material)) o.fullLen = metresOf(o.fullLen) || fullDefault(o.item, o.length) || null;
    else o.fullLen = null;
  }
  const costTyped =
    $('#f_listCost') && ($('#f_listCost').dataset.t || $('#f_disc').dataset.t || (was0 && was0.listCost != null));
  delete o.cost;
  if (costTyped) {
    const lc = +o.listCost || 0,
      d = Math.min(100, Math.max(0, +o.disc || 0));
    if (lc > 0) o.cost = netOf(lc * (o.fullLen ? barShare(o.length, o.fullLen) : 1), d);
  }
  /* the regular cost is kept only once someone has used it, so a discount never changes an older cost unasked */
  if (!costTyped || o.listCost === '' || o.listCost == null) delete o.listCost;
  /* (v19.18.37) the supplier's discounts are set on the supplier; a special % picked here stays with this product */
  if ($('#f_disc') && o.disc !== undefined) {
    const d = Math.min(100, Math.max(0, +o.disc || 0)),
      std = discChoices(o.supplier).some(([v]) => +v == d);
    if (std) o.discSpecial = null;
    else o.discSpecial = d;
  }
  delete o.disc;
  delete o.netCost;
  /* (v19.18.24) the number box holds a number; it is kept as before ("6.5M" for metres) */
  if (o.length !== undefined) o.length = lenStore(o.unit, o.length);
  if ($('#f_reorder') && $('#f_reorder').value.trim() === '') o.reorder = 0;
  if (mode != 'remove' && mode != 'request') {
    const lb = lenBox(o.unit);
    const was = ieKey && prod(ieKey) ? String(prod(ieKey).length || '') : '';
    if (o.length && o.length != was && lb.re && !lb.re.test(o.length.trim())) {
      fieldErr($('#f_length'), lb.err);
      return;
    }
  }
  /* (v19.18.62, the owner's request) no "cut from full bars?" question: an aluminium profile counted in metres is in
     the Cutting Optimiser with its own length as the bar length (a 6.5M product gives 6500mm bars, a 4M one 4000mm) */
  if ($('#f_material')) o.isBar = o.material == 'Aluminium' && o.unit == BAR_UNIT && barLenOf(o.length) ? 'Yes' : 'No';
  if (!o.item) {
    toast('Item code can use letters, numbers, spaces, dots, dashes and slashes');
    return;
  }
  const bc = $('#bcx') && $('#bcx').checked ? SAFE.code(o.barcode) : '';
  if (mode == 'edit') {
    const k = ieKey,
      r = prod(k),
      Ad = can('money'),
      Own = can('manage');
    if (!r) return;
    const np = Own ? SAFE.text(o.pid, 24) : r.pid;
    if (np != r.pid && !/^[\w.-]{1,24}$/.test(np)) {
      toast('Stock ID can use letters, numbers, dots and dashes only');
      return;
    }
    if (np != r.pid && state.items.some((x) => x.pid == np)) {
      toast('Stock ID ' + np + ' is already used');
      return;
    }
    const nm = Ad ? o.item : r.item,
      probe = {
        item: nm,
        length: o.length || '-',
        cInName: o.cInName || '-',
        cOutName: o.cOutName || '-',
        area: o.area,
      };
    if (state.items.some((x) => x.pid != k && lkey(x) == lkey(probe))) {
      toast('Another product already has this item code, length and colours');
      return;
    }
    const changed = o.stock != r.stock;
    const upd = {
      pid: np,
      item: nm,
      unit: o.unit,
      length: o.length || '-',
      cInName: o.cInName || '-',
      cIn: o.cInNameHex,
      cOutName: o.cOutName || '-',
      cOut: o.cOutNameHex,
      reorder: o.reorder,
      reorderQty: o.reorderQty || undefined,
      lead: o.lead || undefined,
      location: o.location || '-',
      group: o.group || '',
      supplier: o.supplier,
      barcode: bc,
      notes: o.notes,
      /* (v19.18.37) paint charge and a special discount belong to the product */
      paintCharge: o.paintCharge || '',
      ...(o.discSpecial !== undefined ? { discSpecial: o.discSpecial } : {}),
      ...qcFields(o, r),
      ...(Ad && o.cost != null ? { cost: o.cost } : {}),
      ...(Ad && o.listCost != null ? { listCost: +o.listCost || 0 } : {}),
      ...(Ad && o.fullLen !== undefined ? { fullLen: o.fullLen } : {}),
    };
    prodRows(k).forEach((x) => Object.assign(x, upd));
    linkBar(np, o, k);
    if (changed)
      repos.stockRows.first(
        moveRow(prod(np), o.stock > r.stock ? 'add' : 'remove', Math.abs(o.stock - r.stock), o.stock, {
          note: 'Stock adjusted in editor',
        })
      );
    iePhotos(np);
    if (np != k) delete state.pphotos[k];
    if (SEL.has(k) && np != k) {
      SEL.delete(k);
      SEL.add(np);
    }
    audit(
      'Product edited',
      nm,
      (np != k ? 'ID ' + k + ' to ' + np + '. ' : '') + (changed ? 'Stock ' + r.stock + ' to ' + o.stock : '')
    );
    store();
    closeModal();
    /* (v19.18.65, the owner's report) back in this product's own window, it is drawn again with what was just saved
       (notes and all), not left as it was before Edit */
    const back = $('#modal.open #mbox > .ie-h') && $('#mbox #f_pid');
    if (back && (back.value == k || back.value == np)) itemWindow('view', np);
    render();
    toast(nm + ' saved');
    return;
  }
  /* add / remove / request */
  const kind = mode,
    ex = state.items.find((x) => lkey(x) == lkey(o)),
    pid = ex ? ex.pid : stkId(),
    cur = ex ? ex.stock : 0;
  if ((kind == 'remove' || kind == 'request') && !ex) {
    const m =
      kind == 'request'
        ? 'Only a product already in Inventory can be requested: pick it by its Stock ID or code'
        : 'Pick the product to take stock from: nothing matches this code, length, colours and area';
    /* shown next to the Stock ID box, where the product is picked */
    if ($('#f_pid')) fieldErr($('#f_pid'), m);
    else toast(m);
    return;
  }
  /* the code is in stock but nothing matches this length, colours and area: a second line is made only when meant */
  const same = ex ? [] : products().filter((p) => normCode(p.item) == normCode(o.item));
  /* (v19.18.65) Add Stock makes a new product with a code already in Inventory without asking */
  if (!ex && same.length && !ieNewOk && kind != 'add') {
    askIn(
      'Make a new product line?',
      o.item +
        ' is already in stock as ' +
        (same.length == 1 ? 'one product' : same.length + ' products') +
        ' with a different length, colours or area. Pick it at the top of the window, or make a new line.',
      'Make New Line',
      () => {
        ieNewOk = true;
        ieSave();
      }
    );
    return;
  }
  if (kind == 'add' && !ex && !o.supplier) {
    toast('Pick a supplier for a new product');
    return;
  }
  if (kind == 'remove' && o.qty > cur) {
    askIn('Only ' + cur + ' in stock', 'Remove all ' + cur + ' instead?', 'Remove ' + cur, () => {
      const q = $('#f_qty');
      if (q) {
        q.value = cur;
        ieSave();
      }
    });
    return;
  }
  const st = kind == 'add' ? cur + o.qty : kind == 'remove' ? Math.max(0, cur - o.qty) : cur;
  const base = {
    pid,
    item: o.item,
    unit: o.unit,
    length: o.length || '-',
    cInName: o.cInName || '-',
    cIn: o.cInNameHex,
    cOutName: o.cOutName || '-',
    cOut: o.cOutNameHex,
    cost: o.cost || (ex ? ex.cost : 0),
    /* (v19.18.69, the owner's report) the regular cost before the discount is kept on a new product too, so a product
       made from its code later starts from it (it was lost, and the discount was taken off what we pay again) */
    ...(o.listCost != null && o.listCost !== ''
      ? { listCost: +o.listCost || 0 }
      : ex && ex.listCost != null
        ? { listCost: ex.listCost }
        : {}),
    ...(o.fullLen !== undefined ? { fullLen: o.fullLen } : ex && ex.fullLen != null ? { fullLen: ex.fullLen } : {}),
    location: o.location || (ex ? ex.location : '-'),
    group: o.group || (ex ? ex.group || '' : ''),
    barcode: bc || (ex ? ex.barcode : ''),
    supplier: o.supplier || (ex ? ex.supplier : ''),
    reorder: o.reorder != null && kind != 'remove' ? o.reorder : ex ? ex.reorder : 0,
    lead: o.lead || (ex ? ex.lead : undefined),
    reorderQty: o.reorderQty || (ex && ex.reorderQty),
    notes: o.notes || (ex && ex.notes),
    paintCharge: o.paintCharge || (ex && ex.paintCharge) || '',
    discSpecial: o.discSpecial !== undefined ? o.discSpecial : ex ? ex.discSpecial : null,
    ...mergeQc(o, ex),
  };
  if (kind == 'add')
    prodRows(pid).forEach((x) => {
      if (kind == 'add') Object.assign(x, mergeQc(o, x));
      ['supplier', 'location', 'group', 'unit', 'lead', 'reorderQty', 'notes'].forEach((f) => {
        if (o[f]) x[f] = o[f];
      });
      if (kind == 'add') {
        x.reorder = base.reorder;
        if (o.cost) x.cost = o.cost;
        if (o.listCost != null) x.listCost = +o.listCost || 0;
        if (o.fullLen !== undefined) x.fullLen = o.fullLen;
      }
      if (bc) x.barcode = bc;
      if (o.paintCharge) x.paintCharge = o.paintCharge;
      if (o.discSpecial !== undefined) x.discSpecial = o.discSpecial;
    });
  const row = moveRow(
    base,
    kind,
    o.qty,
    st,
    kind == 'request'
      ? { reqStatus: 'Pending', ord: nextOrd('P'), note: o.note, ...(o.paint == 'Yes' ? { paint: 'Yes' } : {}) }
      : {}
  );
  /* (v19.18.21, the owner's choice) taking stock below its reorder level raises an alert */
  if (kind == 'remove' && ex && cur >= ro(ex) && st < ro(ex)) {
    row.flag = true;
    row.why = st <= 0 ? 'Now out of stock' : 'Now below its reorder level of ' + ro(ex);
  }
  repos.stockRows.first(row);
  if (kind == 'add') linkBar(pid, o);
  iePhotos(pid);
  if (iePre.fromReq) {
    const q = byUid(iePre.fromReq);
    if (q) {
      /* (v19.18.21, the owner's choice) part of the order received: the rest stays open to receive later */
      q.received = +((+q.received || 0) + o.qty).toFixed(3);
      q.receivedAt = Date.now();
      if (q.received >= +q.qty) {
        q.reqStatus = 'Cleared';
        q.cleared = true;
      }
    }
  }
  audit(
    { add: 'Stock added', remove: 'Stock removed', request: 'Stock requested' }[kind],
    o.item,
    o.qty + ' ' + o.unit + (row.ord ? ' ' + row.ord : '') + ' (stock ' + st + ')'
  );
  store();
  closeModal();
  render();
  toast(
    kind == 'request'
      ? 'Request ' + row.ord + ' sent for approval'
      : (kind == 'add' ? 'Added ' : 'Removed ') +
          stockText({ ...row, stock: o.qty }) +
          ', now ' +
          st +
          (row.flag ? '. ' + row.why + ': the office is alerted' : '')
  );
}
/* Cutting section (v19.18.4): the product's material, and for an aluminium profile whether it is cut from full bars
   in the Cutting Optimiser. Its bar length is read from the Length box ("6.5M", "6500MM"); kept in state.cutProf by
   Stock ID. The material is kept in state.prodMat by Stock ID. */
/* (v19.18.6, the owner's rules) the materials are Aluminium and Timber only. Only aluminium counted in Meters (M) can
   be cut from full bars: its Length (m) box already holds the bar length (6.5), so nothing is relabelled and a PCS or
   Each item is never asked for metres. */
export const MATERIALS = ['', 'Aluminium', 'Timber'];
export const BAR_UNIT = 'Meters (M)';
/** a product's material: what was picked, or Aluminium for a profile linked before materials were asked */
export const matOf = (pid) => (state.prodMat || {})[pid] || ((state.cutProf || {})[pid] ? 'Aluminium' : '');
function barBoxes() {
  const alu = ($('#f_material') || {}).value == 'Aluminium',
    metres = ($('#f_unit') || {}).value == BAR_UNIT,
    mat = $('#f_material'),
    mf = mat && mat.closest('.ff');
  if (!mf) return;
  /* (v19.18.24) only a note that needs acting on shows under a box */
  let mh = mf.querySelector('.hint');
  if (alu && !metres && !mh) {
    mh = document.createElement('span');
    mh.className = 'hint';
    mf.appendChild(mh);
  }
  if (mh) mh.textContent = alu && !metres ? 'To cut it in the Cutting Optimiser, set its Unit to Meters (M)' : '';
}
function linkBar(pid, o, old) {
  if (o.isBar === undefined) return;
  const L = (state.cutProf = state.cutProf && typeof state.cutProf == 'object' ? state.cutProf : {}),
    M = (state.prodMat = state.prodMat && typeof state.prodMat == 'object' ? state.prodMat : {});
  if (old && old != pid) {
    if (L[old]) L[pid] = L[old];
    delete L[old];
    delete M[old];
  }
  if (MATERIALS.includes(o.material) && o.material) M[pid] = o.material;
  else delete M[pid];
  /* a product not counted in metres keeps any link it already had (its bar length was set before) */
  if (o.unit && o.unit != BAR_UNIT && o.material == 'Aluminium') return;
  const mm = barLenOf(o.length);
  if (o.isBar == 'Yes' && o.material == 'Aluminium' && mm) L[pid] = { bar: mm };
  else delete L[pid];
}
/* barcode follows the item code unless "use a different barcode" is ticked */
/* description, area and quality-check details from the form; QC stamps who checked and when */
const QCK = ['desc', 'area', 'qc', 'cond', 'damaged', 'batch', 'expiry', 'coshh', 'qcNote'];
/* add / remove / request: boxes left empty keep what the product already has */
function mergeQc(o, was) {
  const n = qcFields(o, was || {}),
    out = {};
  [...QCK, 'qcBy', 'qcAt'].forEach((k) => {
    const v = n[k] !== '' && n[k] !== 0 && n[k] != null ? n[k] : was ? was[k] : undefined;
    if (v !== undefined) out[k] = v;
  });
  return out;
}
function qcFields(o, was) {
  const n = {
    desc: SAFE.text(o.desc, 160),
    area: SAFE.text(o.area, 40),
    qc: o.qc || '',
    cond: o.cond || '',
    damaged: +o.damaged || 0,
    batch: SAFE.text(o.batch, 40),
    expiry: SAFE.date(o.expiry),
    coshh: o.coshh || '',
    qcNote: SAFE.text(o.qcNote, 200),
  };
  const qcChanged = ['qc', 'cond', 'damaged', 'qcNote'].some((k) => String(n[k] || '') != String((was || {})[k] || ''));
  if (qcChanged && (n.qc || n.cond || n.damaged || n.qcNote)) Object.assign(n, { qcBy: USER, qcAt: today() });
  return n;
}
export function bcDeco(o) {
  const bc = $('#f_barcode');
  if (!bc || $('#bcx')) return;
  const it = $('#f_item'),
    ff = bc.closest('.ff'),
    lab = document.createElement('label');
  lab.className = 'cbl';
  lab.innerHTML = '<input type="checkbox" id="bcx"> Use a different barcode';
  /* (v19.18.24, the owner's choice) the tick box sits inside the barcode box, on the right */
  const w = document.createElement('div');
  w.className = 'bc-w';
  bc.parentNode.insertBefore(w, bc);
  w.appendChild(bc);
  w.appendChild(lab);
  void ff;
  const cx = $('#bcx');
  const sync = () => {
    if (cx.checked) {
      bc.readOnly = false;
    } else {
      bc.readOnly = true;
      bc.value = it ? it.value.trim() : '';
    }
  };
  cx.checked = !!o.diff;
  if (o.diff) bc.value = o.val;
  cx.onchange = () => {
    if (cx.checked) {
      bc.value = o.val || '';
      bc.focus();
    }
    sync();
  };
  if (it) it.addEventListener('input', sync);
  sync();
}
export function delProduct(k) {
  if (!need('manage', 'Deleting products')) return;
  const r = prod(k);
  if (!r) return;
  askYes(
    'Delete ' + r.item + '?',
    'All of its stock history goes too. This cannot be undone.',
    'Delete product',
    () => {
      state.items = state.items.filter((x) => x.pid != k);
      delete state.pphotos[k];
      SEL.delete(k);
      audit('Product deleted', r.item, 'ID ' + k);
      store();
      render();
    },
    true
  );
}
/* ---------------- view item ---------------- */
export function viewItem(k) {
  itemWindow('view', k);
}
/* ---------------- scanner result ---------------- */
export function found(code, pv) {
  const c = code.toLowerCase(),
    vs = products().filter((x) => x.item.toLowerCase() == c || (x.barcode || '').toLowerCase() == c);
  if (vs.length > 1 && !pv) {
    openModal(
      `<h2>${esc(code)}: Pick A Variant</h2>${vs.map((x) => `<div class="row"><span><b>${esc(x.desc || x.item)}</b><br>${esc([colTxt(x), x.length, x.area].filter((v) => v && v != '-').join(' · '))}<br><span class="muted">${x.stock} ${esc(unitOf(x))} in stock &middot; ID ${esc(x.pid)}</span></span><button class="mini pri" ${onClick('found', code, x.pid)}>Open</button></div>`).join('')}<div class="mact"><button class="btn ghost" data-act="closeModal">Cancel</button></div>`
    );
    return;
  }
  const r = pv ? prod(pv) : vs[0];
  if (!r) {
    openModal(
      `<h2>No Match For ${esc(code)}</h2><p class="muted">This code isn't in inventory yet.</p><div class="mact col"><button class="btn green" ${onClick('newFromCode', code)}>Add as new item</button><button class="btn ghost" data-act="closeModal">Cancel</button></div>`
    );
    return;
  }
  const k = r.pid;
  openModal(
    `<h2>${esc(r.item)}</h2><p class="muted">${esc(qtyText(r))} in stock at ${esc(hasLoc(r) ? r.location : 'no location')}.${can('money') ? ' ' + money(r.cost) + ' each.' : ''}</p>${gallery(pphotos(k).slice(0, 3))}<div class="mact col"><button class="btn green" ${onClick('stockForm', 'add', k)}>Add stock</button><button class="btn red" ${onClick('stockForm', 'remove', k)}>Remove stock</button><button class="btn" ${onClick('stockForm', 'request', k)}>Request item</button><button class="btn ghost" ${onClick('editItem', k)}>Edit item and photos</button></div>`
  );
}
export function newFromCode(c) {
  if (view != 'stock') go('stock');
  stockForm('add');
  const e = $('#f_item');
  if (e) {
    e.value = SAFE.code(c);
    e.dispatchEvent(new Event('input'));
  }
}

/* Add Stock or Request started without a product: once the code, length, colours and area are an existing product,
   the boxes the person has not filled in yet take that product's details, so adding to it never wipes its reorder
   level, supplier or location. A box filled in this way follows the next product picked. */
const FILL = {
  desc: (x) => x.desc || '',
  group: (x) => x.group || '',
  location: (x) => (hasLoc(x) ? x.location : ''),
  supplier: (x) => x.supplier || '',
  reorder: (x) => String(ro(x)),
  reorderQty: (x) => (x.reorderQty ? String(x.reorderQty) : ''),
  lead: (x) => (x.lead ? String(x.lead) : ''),
  /* its Cutting settings too, or adding stock to a profile would take it out of the Cutting Optimiser */
  material: (x) => matOf(x.pid),
  isBar: (x) => ((state.cutProf || {})[x.pid] ? 'Yes' : 'No'),
};
/* what a box holds before anyone types in it */
const UNTOUCHED = { reorder: '0', reorderQty: '0', isBar: 'No' };
/* what a code already in Inventory gives a new product in Add Stock. (v19.18.66, the owner's rule) its description
   and notes, and what the code itself sets: unit, product group, profile type, supplier, cost and discount. Its
   colours, length, area, location and Stock ID are the new product's own. */
const CODE_FILL = {
  desc: FILL.desc,
  notes: (x) => x.notes || '',
  unit: (x) => unitOf(x),
  group: FILL.group,
  material: FILL.material,
  supplier: FILL.supplier,
  /* (v19.18.69, the owner's rule) it is usually kept in the same place */
  area: (x) => (x.area && x.area != '-' ? x.area : ''),
  location: FILL.location,
  fullLen: (x) => (x.fullLen ? String(x.fullLen) : ''),
};
/** the product a code's details are taken from: the one saved last */
const codeSource = (L) =>
  L.reduce((a, b) => (((b._meta || {}).updatedAt || b.at || 0) > ((a._meta || {}).updatedAt || a.at || 0) ? b : a));
/** a code already in Inventory fills in a new product's details (each box only while nobody has typed in it) */
function codeFill(x) {
  const un = $('#f_unit'),
    u0 = un && un.value;
  fillBoxes(x, CODE_FILL);
  /* the unit and supplier redraw what hangs on them (the length box, the supplier's discounts) */
  if (un && un.value != u0) un.dispatchEvent(new Event('change'));
  const sp = $('#f_supplier');
  if (sp && sp.dataset.fill !== undefined) sp.dispatchEvent(new Event('change'));
  const lc = $('#f_listCost'),
    dc = $('#f_disc');
  /* (v19.18.69, the owner's report) the regular cost, before the discount: a product saved without it (Add Stock did
     not keep it until now) has it worked back from what we pay and the discount it had */
  const was = discOf(x);
  if (lc && (lc.value === '' || lc.value === lc.dataset.fill)) {
    const v = listOf(x);
    lc.value = v ? String(v) : '';
    lc.dataset.fill = lc.value;
    if (lc.value) lc.dataset.t = '1';
  }
  /* the discount it had, kept when the length or group changes afterwards */
  if (dc && !dc.dataset.t && lc && lc.value) {
    const d = String(was);
    if (![...dc.options].some((o) => o.value == d) && dc.tagName == 'SELECT')
      dc.insertAdjacentHTML('beforeend', `<option value="${esc(d)}">Special ${esc(d)}%</option>`);
    dc.value = d;
    dc.dataset.t = '1';
  }
  if (lc) lc.dispatchEvent(new Event('input'));
  if (lc && !lc.value) delete lc.dataset.t;
}
function fillFrom(ex) {
  if (ieMode != 'add' && ieMode != 'request') return;
  fillBoxes(ex, FILL);
}
/** (v19.18.65) the product matched before is no longer the one in the window: the boxes it filled in (and nobody
    changed since) are emptied again, so a new product never keeps its location, supplier or settings */
function unfill() {
  if (ieMode != 'add') return;
  Object.keys(FILL).forEach((k) => {
    const e = $('#f_' + k);
    if (!e || k in CODE_FILL || e.dataset.fill === undefined || e.value !== e.dataset.fill) return;
    e.value = UNTOUCHED[k] || '';
    delete e.dataset.fill;
  });
}
function fillBoxes(ex, F) {
  Object.entries(F).forEach(([k, f]) => {
    const e = $('#f_' + k);
    if (!e) return;
    const was = e.dataset.fill,
      empty = e.value === '' || (was === undefined && e.value === UNTOUCHED[k]);
    if (!empty && e.value !== was) return;
    const v = f(ex);
    /* a drop-down only takes a choice it has */
    if (e.tagName == 'SELECT' && ![...e.options].some((o) => o.value == v)) {
      /* (v19.18.69) a Location or Sub Area a product already has is offered, even when it is not on the list */
      if (!v || (k != 'location' && k != 'area')) return;
      e.insertAdjacentHTML('beforeend', `<option value="${esc(v)}">${esc(v)}</option>`);
    }
    e.value = v;
    e.dataset.fill = v;
  });
}

/* Started without a product (Remove Stock, Add Stock or Request from the top of the page): the products with this
   code are offered to pick from, and picking one fills in its length, colours and area. Removing and requesting never
   make a new product (v19.18.25); adding makes a new one only when the code, length, colours or area are new. */
/** (v19.18.30) nothing picked any more: the last product's details go (and its code too, when `code` is true) */
function pickClear(code) {
  ['desc', 'length', 'area', 'location', 'barcode', 'supplier', 'unit', ...(code ? ['item'] : [])].forEach((k) => {
    const e = $('#f_' + k);
    if (e) e.value = '';
  });
  pickC('cInName', '', '#8a8a8a');
  pickC('cOutName', '', '#8a8a8a');
  ieKey = null;
  pickPhotos(null);
  const el = $('#iePick');
  if (el) el.dataset.auto = '';
  ieStats();
}
function removePick(ex, code, msg) {
  const el = $('#iePick');
  if (!el) return;
  const rm = pickOnly(),
    c = normCode(code),
    L = c ? products().filter((p) => normCode(p.item) == c || normCode(p.pid) == c) : [];
  /* one product has this code: it is picked. (v19.18.30) Again each time a different code is typed (it was only the
     first time), but not again for the same code, so a new length or colour typed when adding is kept */
  if (rm && !ex && L.length == 1 && el.dataset.auto != c) {
    el.dataset.auto = c;
    iePickProd(L[0].pid);
    return true;
  }
  /* (v19.18.65, the owner's rule) Add Stock: a code already in Inventory gives only its description and notes (each
     can still be changed or taken out); its colours, length, Stock ID and the rest are filled in for the new product,
     or one of the products listed is picked to add stock to it */
  if (!rm && !ex && L.length && el.dataset.auto != c) {
    el.dataset.auto = c;
    codeFill(codeSource(L));
  }
  if (ex && rm) {
    ['desc', 'location'].forEach((k) => {
      const e = $('#f_' + k);
      if (e) e.value = k == 'location' ? (hasLoc(ex) ? ex.location : '') : ex[k] || '';
    });
    /* (v19.18.43, the owner's report) the barcode is the picked product's: its own barcode, or its item code when it
       has none (it was left empty, or showed the last product's), with the different-barcode tick to match */
    const bc = $('#f_barcode'),
      cx = $('#bcx'),
      own = ex.barcode && ex.barcode != ex.item;
    if (bc) bc.value = ex.barcode || ex.item || '';
    if (cx) cx.checked = !!own;
    const sp = $('#f_supplier');
    if (sp) sp.value = ex.supplier || '';
  }
  const btn = (p) =>
    html`<button type="button" class="mini" ${raw(onClick('iePickProd', p.pid))}>${p.item}${p.desc ? ' · ' + p.desc : ''}${p.length && p.length != '-' ? ' · ' + p.length : ''}${colTxt(p) != '-' ? ' · ' + colTxt(p) : ''}${whereOf(p) ? ' · ' + whereOf(p) : ''} (${p.stock})</button>`;
  const h = String(
    ex
      ? html`<span class="tag g">${ex.item} ${rm ? 'picked' : ieMode == 'add' ? 'found, adding to it' : 'found'}: ${stockText(ex)} in stock</span>${raw(
          ieMode == 'add'
            ? String(
                html`<button type="button" class="mini" ${raw(onClick('ieNewSame'))}>New Product With This Code</button>`
              )
            : ''
        )}`
      : /* (v19.18.66, the owner's rule) Add Stock lists no matches: the code fills in the new product's details */
        L.length && rm
        ? html`<b>Pick the product</b>${L.slice(0, 12).map(btn)}`
        : rm && ((msg && msg.trim()) || c)
          ? html`<span class="muted">${msg && msg.trim() ? msg : 'No product has this code'}</span>`
          : ''
  );
  /* leaving the code box redraws this; keep the same buttons so a click on one is not lost */
  if (el.dataset.h != h) {
    el.dataset.h = h;
    el.innerHTML = h;
  }
}
/** (v19.18.63, the owner's request) Add Stock: the code typed is already in Inventory, but this is a different product
    with it (another colour, length or area). The code, description, unit, group and supplier stay; the length,
    colours and area are cleared for the new one, and it gets a new Stock ID. */
export function ieNewSame() {
  if (ieMode != 'add') return;
  const el = $('#iePick');
  ['length', 'area'].forEach((k) => {
    const e = $('#f_' + k);
    if (e) e.value = '';
  });
  ieKey = null;
  pickPhotos(null);
  /* the new line was asked for here, so saving does not ask again */
  ieNewOk = true;
  pickC('cInName', '', '#8a8a8a');
  pickC('cOutName', '', '#8a8a8a');
  $('#f_pid').value = stkId();
  if (el) {
    el.dataset.h = 'new';
    el.innerHTML = String(
      html`<span class="tag">New product with code ${($('#f_item') || {}).value || ''}: give its length, colours or area</span>`
    );
  }
  ieStats();
  const ln = $('#f_length');
  if (ln) ln.focus();
}
export function iePickProd(pid) {
  const r = prod(pid);
  if (!r || ieMode == 'edit') return;
  const clean = (x) => (x && x != '-' ? x : '');
  const un = $('#f_unit');
  if (un && un.value != unitOf(r)) {
    un.value = unitOf(r);
    un.dispatchEvent(new Event('change'));
  }
  [
    ['item', r.item],
    ['length', lenShow(clean(r.length))],
    ['area', r.area || ''],
    /* (v19.18.80) its Sub Area too: it is part of what makes the product (v19.18.78) */
    ['location', clean(r.location)],
  ].forEach(([k, v]) => {
    const e = $('#f_' + k);
    if (!e) return;
    if (e.tagName == 'SELECT' && v && ![...e.options].some((o) => o.value == v)) e.add(new Option(v, v));
    e.value = v;
  });
  pickC('cInName', clean(r.cInName), r.cIn || '#8a8a8a');
  pickC('cOutName', clean(r.cOutName), r.cOut || '#8a8a8a');
  $('#f_item').dispatchEvent(new Event('input'));
}

/* the Length box for each unit: Meters is a number of metres, PCS the pieces in a pack, and Each,
   Units, Pair or Single how many come in one. The value is stored as typed, so products match;
   an older value (e.g. a size like 4-5MM) is only checked once someone changes it. */
export function lenBox(unit) {
  if (unit == 'Meters (M)')
    return {
      l: 'Length (m)',
      mode: 'decimal',
      re: /^\d+(\.\d+)?\s*m?$/i,
      err: 'Length in metres, as a number (e.g. 6.5)',
    };
  if (unit == 'PCS')
    return { l: 'Pieces per pack', ph: '', mode: 'numeric', re: /^\d+$/, err: 'Pieces per pack, as a whole number' };
  /* Each, Units, Pair, Single: how many come in one */
  return {
    l: 'Qty (how many in one)',
    ph: '',
    mode: 'numeric',
    re: /^\d+$/,
    err: 'How many in one, as a whole number',
  };
}
/** the number in a product's Length box, for the numbers-only box: "6.5M" -> "6.5", "12" -> "12", "EA" -> "" */
export function lenShow(s) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(m|mm)?\s*$/i.exec(String(s ?? ''));
  if (!m) return '';
  return (m[2] || '').toLowerCase() == 'mm' ? String(+m[1] / 1000) : String(+m[1]);
}
/** what is kept: metres as "6.5M" (as the rest of the app reads it), any other unit as the plain number */
export function lenStore(unit, s) {
  const n = lenShow(s);
  return !n ? '' : unit == 'Meters (M)' ? n + 'M' : n;
}
/** a product's key with its length as a plain number, so "6.5M" and "6.5" (or "EA" and nothing) are the same */
const lkey = (x) => ikey({ ...x, length: lenShow(x.length) });
/** what we pay: the regular cost less the discount, to the penny */
const netOf = (lc, d) => Math.round(lc * (1 - d / 100) * 100) / 100;
/** a supplier's discount (%), kept on the supplier */
const supDisc = (name, kind) => supDiscOf(name && state.suppliers.find((s) => s.name == name), kind);
/** (v19.18.37) the discount choices for a supplier: its Profile, Component and General discounts, None, and a special %
    kept on the product. Values are the percentages */
export function discChoices(name, special) {
  const x = name && state.suppliers.find((s) => s.name == name),
    pc = (n) => +(+n || 0).toFixed(2) + '%',
    L = [];
  const add = (v, t) => {
    const k = String(+(+v || 0).toFixed(2));
    if (!L.some(([a]) => a == k)) L.push([k, t]);
  };
  if (x) {
    if (+x.discProfile > 0) add(x.discProfile, 'Profile ' + pc(x.discProfile));
    if (+x.discComp > 0) add(x.discComp, 'Component ' + pc(x.discComp));
    const g = +(x.disc ?? x.discount) || 0;
    if (g > 0) add(g, 'General ' + pc(g));
  }
  add(0, 'None 0%');
  if (special != null && special !== '') add(special, 'Special ' + pc(special));
  return L;
}
/** the discount a product has: its own special %, or its supplier's for its kind (profile or component) */
const discOf = (x) =>
  x.discSpecial != null ? +x.discSpecial : supDisc(x.supplier, discKind({ ...x, bar: barLenOf(x.length) })) || 0;
/** (v19.18.69) a product's regular cost before the discount: as saved, or worked back from what we pay */
function listOf(x) {
  if (x.listCost != null && x.listCost !== '') return +x.listCost;
  const d = discOf(x),
    sh = barPriced(unitOf(x), matOf(x.pid)) && x.fullLen ? barShare(x.length, x.fullLen) : 1;
  return +x.cost > 0 && d < 100 ? Math.round((+x.cost / (1 - d / 100) / sh) * 100) / 100 : 0;
}
/** (v19.18.28) profile or component, from what the window shows now (Product Group, or a bar length) */
const formKind = () =>
  discKind({
    group: ($('#f_group') || {}).value,
    bar: barLenOf(lenStore(($('#f_unit') || {}).value, ($('#f_length') || {}).value)),
  });
let costUpd = () => {};
/** (v19.18.70) the full bar a code comes in: its longest length in Inventory, or this one's own if longer */
function fullDefault(code, len) {
  const c = normCode(code || '');
  const L = c ? products().filter((p) => normCode(p.item || '') == c && barPriced(unitOf(p), matOf(p.pid))) : [];
  return Math.max(longestOf(L), metresOf(len)) || 0;
}
/** whether the window shows a product priced by the full bar (aluminium in metres) */
const barOn = () => barPriced(($('#f_unit') || {}).value, ($('#f_material') || {}).value);
/** how much of a full bar the length in the window is (1 for anything not priced by the bar) */
function shareNow() {
  const fl = $('#f_fullLen');
  if (!fl || !barOn()) return 1;
  const len = ($('#f_length') || {}).value;
  return barShare(len, fl.value || fullDefault(($('#f_item') || {}).value, len));
}
/** the full bar length box shows only for aluminium in metres; empty, it reads as the code's longest length */
function fullWire() {
  const fl = $('#f_fullLen');
  if (!fl) return;
  const show = () => {
    const w = fl.closest('.ff');
    if (w) w.hidden = !barOn();
    const d = fullDefault(($('#f_item') || {}).value, ($('#f_length') || {}).value);
    fl.placeholder = d ? 'Full bar ' + d + 'M' : 'Same as its length';
    costUpd();
  };
  ['f_unit', 'f_material', 'f_length', 'f_item', 'f_fullLen'].forEach((id) => {
    const e = $('#' + id);
    if (e) ['input', 'change'].forEach((t) => e.addEventListener(t, show));
  });
  show();
}
/** the cost boxes: "Our cost each" follows the regular cost and the discount; picking a supplier fills in theirs */
function costWire() {
  const lc = $('#f_listCost'),
    dc = $('#f_disc'),
    nc = $('#f_netCost'),
    sp = $('#f_supplier');
  if (!lc || !dc || !nc) return;
  const upd = () => {
    const v = +lc.value || 0;
    nc.value = v ? money(netOf(v * shareNow(), Math.min(100, Math.max(0, +dc.value || 0)))) : '';
  };
  costUpd = upd;
  [lc, dc].forEach((e) =>
    e.addEventListener('input', () => {
      e.dataset.t = '1';
      upd();
    })
  );
  /* picking a supplier, or changing the group or length (profile or component), fills in their discount */
  const fill = () => {
    if (!sp) return;
    /* the drop-down shows this supplier's discounts */
    if (dc.tagName == 'SELECT') {
      const keep = dc.dataset.t ? dc.value : '';
      const L = discChoices(sp.value, keep && !discChoices(sp.value).some(([v]) => v == keep) ? keep : null);
      dc.innerHTML = L.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('');
      dc.value = keep || String(supDisc(sp.value, formKind()) || 0);
      if (dc.value === '' && dc.options.length) dc.selectedIndex = 0;
    } else if (!dc.dataset.t) dc.value = String(supDisc(sp.value, formKind()) || 0);
    upd();
  };
  /* a special % made from the search box reads as one */
  dc.addEventListener('change', () => {
    dc.dataset.t = '1';
    [...dc.options].forEach((o) => {
      if (o.textContent == o.value) o.textContent = 'Special ' + o.value + '%';
    });
    upd();
  });
  ['f_supplier', 'f_group', 'f_unit', 'f_length'].forEach((id) => {
    const e = $('#' + id);
    if (e) e.addEventListener('change', fill);
  });
  upd();
}
/** (v19.18.26, the owner's choice) a product's notes save as you type, with "Saved" beside the heading, as My Notes
    on the calendar do. A product not saved yet keeps them for when it is. */
let noteT = 0;
function notesWire(r) {
  const e = $('#f_notes');
  if (!e || ieMode != 'edit' || ieView || !r) return;
  const lg = e.closest('fieldset') && e.closest('fieldset').querySelector('legend');
  if (!lg) return;
  const at = r.notesAt
    ? 'Saved ' +
      new Date(r.notesAt).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
  lg.insertAdjacentHTML('beforeend', `<span class="cn-st nocap ${at ? 'ok' : ''}" id="ieNoteSt">${esc(at)}</span>`);
  e.addEventListener('input', () => {
    const st = $('#ieNoteSt');
    if (st) {
      st.textContent = 'Saving...';
      st.classList.remove('ok');
    }
    clearTimeout(noteT);
    noteT = setTimeout(() => {
      const t = SAFE.text(e.value, 2000),
        now = Date.now();
      prodRows(r.pid).forEach((x) => Object.assign(x, { notes: t, notesAt: now }));
      store();
      const s2 = $('#ieNoteSt');
      if (s2) {
        s2.textContent = 'Saved';
        s2.classList.add('ok');
      }
    }, 500);
  });
}
/** (v19.18.26) the quantity box shows the unit it is in (PCS, Pairs, M, or 6.5M bars), like the size box */
function qtySuffix() {
  const q = $('#f_qty'),
    u = $('#f_unit');
  if (!q || !u) return;
  if (!q.parentNode.classList.contains('ie-sfx')) {
    const w = document.createElement('div');
    w.className = 'ie-sfx';
    q.parentNode.insertBefore(w, q);
    w.appendChild(q);
    w.insertAdjacentHTML('beforeend', '<span aria-hidden="true"></span>');
  }
  const sx = q.parentNode.querySelector('span'),
    mm = barLenOf(lenStore(u.value, ($('#f_length') || {}).value));
  /* (v19.18.62, the owner's request) a product in metres is counted in bars: no "M" in the quantity box */
  if (sx) sx.textContent = u.value == BAR_UNIT ? '' : mm ? '× ' + mLabel(mm) : unitShort({ unit: u.value });
}
/** the unit shown inside the number box */
const lenSuffix = (unit) => (unit == 'Meters (M)' ? 'M' : unit == 'PCS' ? 'pcs' : '');
/** (v19.18.31) the colour boxes that must be filled in: both, once a length in metres is typed (add or edit) */
function needCols() {
  const u = $('#f_unit'),
    l = $('#f_length');
  return (ieMode == 'add' || ieMode == 'edit') &&
    u &&
    u.value == 'Meters (M)' &&
    l &&
    +String(l.value).replace(/m$/i, '') > 0
    ? ['cInName', 'cOutName']
    : [];
}
/** the colour labels show the required star while a length in metres is given, so the glow asks for them too */
function colStars() {
  const need = needCols();
  ['cInName', 'cOutName'].forEach((k) => {
    const lab = $('label[for=f_' + k + ']');
    if (!lab) return;
    const on = need.includes(k),
      st = lab.querySelector('.rq.col-rq');
    if (on && !st) lab.insertAdjacentHTML('beforeend', '<span class="rq col-rq" aria-hidden="true">*</span>');
    if (!on && st) st.remove();
  });
  /* (v19.18.37) in metres the profile type (material) is needed too */
  const ml = $('label[for=f_material]'),
    u = $('#f_unit');
  if (ml && u) {
    const on = (ieMode == 'add' || ieMode == 'edit') && u.value == BAR_UNIT,
      st = ml.querySelector('.rq.col-rq');
    if (on && !st) ml.insertAdjacentHTML('beforeend', '<span class="rq col-rq" aria-hidden="true">*</span>');
    if (!on && st) st.remove();
  }
}
export function lenSync() {
  const u = $('#f_unit'),
    e = $('#f_length'),
    lab = $('label[for=f_length]');
  if (!u || !e) return;
  const b = lenBox(u.value);
  if (lab) lab.textContent = b.l;
  e.placeholder = b.ph || '';
  e.inputMode = b.mode;
  qtySuffix();
  /* numbers only, with the unit inside the box */
  if (!e.dataset.num) {
    e.dataset.num = '1';
    e.addEventListener('input', () => {
      const dec = ($('#f_unit') || {}).value == 'Meters (M)';
      let v = e.value.replace(dec ? /[^\d.]/g : /\D/g, '');
      if (dec) v = v.replace(/(\..*)\./g, '$1');
      if (v != e.value) e.value = v;
    });
    const w = document.createElement('div');
    w.className = 'ie-sfx';
    e.parentNode.insertBefore(w, e);
    w.appendChild(e);
    w.insertAdjacentHTML('beforeend', '<span aria-hidden="true"></span>');
  }
  const sx = e.parentNode.querySelector('.ie-sfx > span');
  if (sx) sx.textContent = lenSuffix(u.value);
}

/* start-up step (run once by main.js): (v19.18.24, the owner's choice) Location, Stock-take Area and Supplier in the
   item window can add a new one, once a search has found nothing. No permission is needed. */
export function plugInStockCreators() {
  /* (v19.18.26) the item code box lists the codes in stock in the site's own style */
  plugInCombo('stockCodes', () =>
    products().map((p) => ({
      v: p.item,
      t: p.item + (p.desc ? ' · ' + p.desc : ''),
      s: [colTxt(p) != '-' ? colTxt(p) : '', p.area, stockText(p) + ' in stock'].filter(Boolean).join(' · '),
    }))
  );
  plugInCreate('stockLoc', {
    label: 'sub area',
    make(t) {
      const v = SAFE.text(t, 40);
      if (!v) return '';
      const L = (state.stockLists = state.stockLists || {});
      L.locs = Array.isArray(L.locs) ? L.locs : stockLists().locs.slice();
      if (!L.locs.some((x) => x.toLowerCase() == v.toLowerCase())) L.locs.push(v);
      audit('Sub area added', v, '');
      store();
      toast('Sub area ' + v + ' added');
      return L.locs.find((x) => x.toLowerCase() == v.toLowerCase());
    },
  });
  /* (v19.18.37) a special discount: type the % and Enter */
  plugInCreate('discPct', {
    label: 'special discount',
    make(t) {
      const n = parseFloat(String(t).replace(/[^\d.]/g, ''));
      if (!(n >= 0 && n <= 100)) {
        toast('Type the discount as a number from 0 to 100');
        return '';
      }
      return String(+n.toFixed(2));
    },
  });
  plugInCreate('stockArea', {
    label: 'location',
    make(t) {
      const v = SAFE.text(t, 40);
      if (!v) return '';
      const A = (state.stockAreas = Array.isArray(state.stockAreas) ? state.stockAreas : []);
      const was = A.find((x) => x.toLowerCase() == v.toLowerCase());
      if (!was) A.push(v);
      audit('Location added', v, '');
      store();
      toast('Location ' + v + ' added');
      return was || v;
    },
  });
  plugInCreate('supplier', {
    label: 'supplier',
    make(t) {
      const v = SAFE.text(t, 80);
      if (!v) return '';
      const was = state.suppliers.find((x) => x.name.toLowerCase() == v.toLowerCase());
      if (was) return was.name;
      repos.suppliers.add({ name: v });
      audit('Supplier added', v, 'From the item window');
      store();
      toast(v + ' added to Suppliers. Fill in their details on the Suppliers page.');
      return v;
    },
  });
}
