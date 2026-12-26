/* start/migrations: One-off updates that bring older saved data up to date. Each runs once, in order. */
import { coLoad } from '../data/company.js';
import { OLD_SWATCHES, codeIn, withRal } from '../config/colours.js';
import { LOW, MAX_PHOTOS, SCATS, UNITS, guessCat } from '../config/constants.js';
import { shortId, uuid } from '../core/ids.js';
import { today } from '../core/dates.js';
import { OLD_SAMPLE_CODES, sampleStock } from '../data/sample-stock.js';
import { SAFE } from '../data/sanitize.js';
import { store } from '../data/persistence.js';
import { seed } from '../data/seed.js';
import { state } from '../data/state.js';
import { CK3, CK_OLD } from '../domain/checklists.js';
import { ikey, stkId } from '../domain/stock.js';
import { pinMake } from '../features/auth/pins.js';
import { fitSync } from '../features/contracts/finance-step.js';
import REAL from '../data/real-stock.json';
import { mergeStock } from '../domain/real-stock.js';
import { shareCosts } from '../domain/bar-price.js';
import { conOf } from '../features/suppliers/suppliers.js';
import { custToBook } from '../features/contacts/customer-book.js';
import { DEF_COLOURS, DEF_GROUPS, DEF_LOCS, OLD_SHEET_CODES } from '../domain/stock-lists.js';

/** (v19.18.58) false in the production build (scripts/build.mjs --production): no sample people, suppliers or stock */
const SAMPLE = typeof APP_SAMPLE == 'undefined' || APP_SAMPLE;

export function migrate() {
  const s0 = seed();
  ['items', 'leads', 'contracts', 'calls', 'contacts', 'deliveries', 'staff', 'hols', 'fin'].forEach((k) => {
    if (!Array.isArray(state[k])) state[k] = s0[k];
  });
  ['suppliers', 'orders', 'notes', 'audit'].forEach((k) => {
    if (!Array.isArray(state[k])) state[k] = [];
  });
  state.pay = state.pay || {};
  state.seen = state.seen || {};
  state.dis = state.dis || {};
  state.seq = state.seq || {};
  if (SAMPLE && !state.suppliers.length && !state.noSampleStock)
    state.suppliers = [
      {
        name: 'Example Profiles Ltd',
        account: 'ACC-0001',
        terms: '30 days end of month',
        lead: 10,
        contact: 'Trade counter',
        phone: '01632 965 100',
        email: 'orders@profiles.example.com',
      },
      {
        name: 'Example Glazing Ltd',
        account: 'ACC-0002',
        terms: 'Pro forma',
        lead: 5,
        contact: 'Sales office',
        phone: '01632 965 200',
        email: 'sales@glazing.example.com',
      },
      { name: 'Example Doors Ltd', hm: 1, account: 'ACC-0003', terms: '30 days' },
    ];
  const C7 = (x) => (/^C-\d+$/.test(x) ? String(2400000 + +x.slice(2)) : x);
  state.leads.forEach((l) => {
    l.id = String(l.id).replace(/^L-/, '');
    l.photos = l.photos || [];
  });
  state.contracts.forEach((c) => {
    c.id = C7(String(c.id));
    c.pay = c.pay || [];
    c.photos = c.photos || [];
  });
  state.calls.forEach((c) => {
    c.contract = C7(String(c.contract || ''));
    c.photos = c.photos || [];
  });
  /* stock: unique ids, units, request order numbers */
  const pm = {},
    lm = {};
  state.items.forEach((r) => {
    r.photos = r.photos || [];
    r.uid = r.uid || uuid();
    r.unit = UNITS.includes(r.unit) ? r.unit : 'Each';
    if (r.reorder == null || r.reorder === '') r.reorder = LOW;
    const k = ikey(r);
    if (r.pid && !/^\d{4}$/.test(r.pid) && !/^[\w.-]{1,24}$/.test(r.pid)) {
      lm[r.pid] = lm[r.pid] || stkId();
      r.pid = lm[r.pid];
    } else if (!r.pid) {
      r.pid = pm[k] = pm[k] || stkId();
    }
  });
  state.seq.pend = state.seq.pend || 0;
  state.seq.order = state.seq.order || 0;
  state.items
    .slice()
    .reverse()
    .forEach((r) => {
      if (r.type != 'request') return;
      if (!r.reqStatus) r.reqStatus = r.cleared ? 'Cleared' : 'Pending';
      if (!r.ord) r.ord = 'P' + String(++state.seq.pend).padStart(4, '0');
    });
  /* public review scores shown on the overview and customer documents (admin can update) */
  coLoad();
  /* one fitter field became up to six */
  state.contracts.forEach(fitSync);
  state.brand = state.brand || {};
  state.brand.tp = state.brand.tp || {
    score: 4.5,
    count: '',
    url: 'https://uk.trustpilot.com/review/broadlandwindows.co.uk',
  };
  state.brand.g = state.brand.g || { score: 4.5, count: '', url: '' };
  /* review sites figures as published (Nov 2026); admins update them in Admin Console > Reviews */
  if (!state.brand.tp.count) state.brand.tp.count = '26';
  state.brand.tt = state.brand.tt || {
    score: 4.9,
    count: '613',
    url: 'https://trustedtrader.team/Norfolk/Broadland-Windows-0000015.html',
  };
  state.brand.rl = state.brand.rl || {
    score: 9.6,
    count: '650',
    rec: '99',
    url: 'https://www.referenceline.com/replacement_doors_windows_conservatories-in-norwich-broadlandwindowsltd-24531',
  };
  /* short quotes from public reviews; names of reviewers are deliberately not stored */
  if (!Array.isArray(state.brand.quotes))
    state.brand.quotes = [
      {
        src: 'Trusted Trader',
        d: '2026-10-24',
        t: 'Very impressed from start to finish with the service for our 2 replacement windows and 1 replacement door. Everyone we dealt with was friendly and courteous.',
      },
      {
        src: 'Trusted Trader',
        d: '2026-10-22',
        t: 'A thoroughly professional, local company that is a pleasure to deal with. Their work is of the highest quality and so is their service.',
      },
      {
        src: 'Trusted Trader',
        d: '2026-10-22',
        t: 'Excellent service from start to finish. Very pleased with our quality new windows and door. They have transformed our property.',
      },
      {
        src: 'Trusted Trader',
        d: '2026-10-16',
        t: 'Always on time, worked hard, efficient and clearly knew what they were doing. I can recommend Broadland Windows without hesitation.',
      },
      {
        src: 'Trusted Trader',
        d: '2026-09-27',
        t: 'The work was done quickly, with hardly any mess, and we have now got a lovely new bedroom window.',
      },
      {
        src: 'Trusted Trader',
        d: '2026-07-28',
        t: 'Very professional, punctual and very competitive. The quality of the products they provide is also top-notch.',
      },
      {
        src: 'ReferenceLine',
        d: '2022-12-04',
        t: 'I was very pleased with Broadland Windows work and would happily recommend them.',
      },
      {
        src: 'ReferenceLine',
        d: '2022-11-07',
        t: 'Very happy with all the work undertaken by a professional, friendly team.',
      },
      {
        src: 'ReferenceLine',
        d: '2022-10-10',
        t: 'Very efficient, helpful, tidy. All surfaces cleaned and all old material taken away. Very professional at all times.',
      },
    ];
  /* show the two new review tiles once on an office board someone already customised */
  /* the four review tiles became one card */
  if (!state.brand._rv3) {
    state.brand._rv3 = 1;
    state.brand._rv2 = 1;
    const o = (state.boards || {}).office;
    if (o && Array.isArray(o.k)) {
      const i = o.k.findIndex((k) => ['g', 'tp', 'tt', 'rl'].includes(k));
      o.k = o.k.filter((k) => !['g', 'tp', 'tt', 'rl'].includes(k));
      if (!o.k.includes('rv')) o.k.splice(i < 0 ? 0 : i, 0, 'rv');
    }
  }
  if (!state.brand._rv2) {
    state.brand._rv2 = 1;
    const o = (state.boards || {}).office;
    if (o && Array.isArray(o.k))
      ['tt', 'rl'].forEach((k) => {
        if (!o.k.includes(k)) o.k.splice(Math.min(2, o.k.length), 0, k);
      });
  }
  /* profile: who is using this browser */
  if (!state.profile) {
    const u = state.staff.find((s) => s.name == 'Demo User') || state.staff[0] || {};
    state.profile = {
      sid: u.id || '',
      name: u.name || 'Demo User',
      email: u.email || '',
      phone: u.phone || '',
      mobile: '',
      emergency: '',
      signature: '',
      notes: '',
    };
  }
  /* security: per-install salt and hashed PINs (default 1234 until changed) */
  state.sec = state.sec || {};
  state.sec.salt = state.sec.salt || uuid();
  state.sec.pins = state.sec.pins || {};
  ['admin', 'beta'].forEach((r) => {
    /* a default PIN still stored the older, weaker way is re-saved the stronger way (the PIN is known: 1234) */
    if (!state.sec.pins[r] || (state.sec.pins[r].def && state.sec.pins[r].v != 2))
      state.sec.pins[r] = pinMake(r, '1234', 1);
  });
  ['finance', 'sales', 'stock', 'fitter'].forEach((r) => delete state.sec.pins[r]);
}
export function supCon() {
  if (state.supCon) return;
  state.suppliers.forEach((s) => {
    if (!conOf(s.name))
      state.contacts.push({
        id: shortId('K'),
        co: s.name,
        name: s.contact || '',
        role: s.role || '',
        type: 'Supplier',
        phone: s.phone || '',
        email: s.email || '',
        addr: s.address || '',
      });
  });
  state.supCon = 1;
  store();
}
/* ---------------- leads ----------------
   Lead refs are L0001, L0002... A converted lead moves into its new contract
   (7-digit contract number) and leaves the lead list, so its L number is free
   to be given to the next new lead. */
/* staff categories (added after load so old saves get one too) */
export function staffCats() {
  let ch = 0;
  (state.staff || []).forEach((s) => {
    if (!SCATS.includes(s.cat)) {
      s.cat = guessCat(s.role || '');
      ch = 1;
    }
  });
  if (ch) store();
}
export function salesABC() {
  if (state.salesABC) return;
  if (!SAMPLE) {
    state.salesABC = 1;
    return;
  }
  ['Sales B', 'Sales C'].forEach((n, i) => {
    if (!state.staff.some((s) => s.name == n))
      state.staff.push({
        id: 'U-S' + (i + 2),
        name: n,
        role: 'Sales consultant',
        team: '',
        phone: '07700 900 ' + (610 + i * 7),
        email: n.toLowerCase().replace(' ', '.') + '@example.com',
        start: '2025-03-0' + (i + 3),
        allow: 25,
        salary: 30000,
        cat: 'Salespeople',
      });
  });
  state.salesABC = 1;
  store();
}
export function migrateLeads() {
  if (state.leadsV2) return;
  state.leadArchive = state.leadArchive || [];
  const conv = state.leads.filter((l) => l.contract);
  state.leadArchive.push(
    ...conv.map((l) => ({ ...l, convertedTo: (state.contracts.find((c) => c.lead == l.id) || {}).id || '' }))
  );
  let n = 0;
  state.leads = state.leads
    .filter((l) => !l.contract)
    .map((l) => {
      const old = l.id;
      l.id = 'L' + String(++n).padStart(4, '0');
      l.oldRef = old;
      state.contracts.forEach((c) => {
        if (c.lead == old) c.lead = l.id;
      });
      return l;
    });
  state.leadsV2 = 1;
  store();
}
export function ckReword() {
  if (state.ckV2) return;
  [...state.leads, ...state.contracts, ...(state.leadArchive || [])].forEach((r) => {
    if (!r.chk) return;
    const n = {};
    Object.entries(r.chk).forEach(([k, v]) => {
      const lead = state.leads.includes(r) || (state.leadArchive || []).includes(r);
      n[k == 'Survey done' && lead ? 'Home survey carried out' : CK_OLD[k] || k] = v;
    });
    r.chk = n;
  });
  state.ckV2 = 1;
  store();
}
export function ckReword3() {
  if (state.ckV3) return;
  [...state.leads, ...state.contracts, ...(state.leadArchive || [])].forEach((r) => {
    if (!r.chk) return;
    const n = {};
    Object.entries(r.chk).forEach(([k, v]) => {
      n[CK3[k] || k] = v;
    });
    r.chk = n;
  });
  state.ckV3 = 1;
  store();
}
export function holV2() {
  let ch = 0;
  if (!state.abs) {
    state.abs = {
      'U-5': { '2026-11-02': 'S', '2026-11-03': 'S' },
      'U-4': { '2026-11-13': 'H1' },
      'U-7': { '2026-11-20': 'N' },
    };
    ch = 1;
  }
  if (!state.shut) {
    state.shut = {};
    ch = 1;
  }
  if (!state.hol25) {
    state.staff.forEach((s) => {
      if (s.allow == 28 || s.allow == 33 || s.allow == null) s.allow = 25;
    });
    state.hol25 = 1;
    ch = 1;
  }
  if (ch) store();
}
/* ==========================================================================
   09 · Inventory
   - Products view: KPIs, filters, sort/filter popover, batch tools, 50 rows/page
   - Movements view: stock in/out log and requests (pending order numbers)
   - Near full-screen item editor with photos
   Model: S.items is a movement log; the newest row per Stock ID (pid) holds
   the product's current details. Product photos live in S.pphotos[pid].
   ========================================================================== */
export function migratePhotos() {
  state.pphotos = state.pphotos || {};
  state.items.forEach((r) => {
    if (r.photos && r.photos.length) {
      const a = (state.pphotos[r.pid] = state.pphotos[r.pid] || []);
      r.photos.forEach((p) => {
        if (SAFE.img(p) && !a.includes(p) && a.length < MAX_PHOTOS) a.push(p);
      });
    }
    delete r.photos;
  });
}
/* move old single phone/email/address fields into the new structure */
export function migrateCustomers() {
  if (state.custV1) return;
  [...state.leads, ...state.contracts].forEach((r) => {
    if (r.phone && !r.mob1 && !r.home1) {
      if (/^\s*07/.test(r.phone)) r.mob1 = r.phone;
      else r.home1 = r.phone;
    }
    if (r.email && !r.email1) r.email1 = r.email;
    if (r.address && !r.homeAddr) r.homeAddr = r.address;
    r.invSame = r.invSame || 'Same as home';
    r.siteSame = r.siteSame || 'Same as home';
  });
  state.custV1 = 1;
  store();
}
/* every customer already in a lead or contract goes into the Contact Book once, so the Customer drop-down on new
   leads and contracts has them (new ones are added as they are saved: features/contacts/customer-book.js) */
export function custBook() {
  if (state.custBook) return;
  [...state.contracts, ...state.leads].forEach((r) => custToBook(r));
  state.custBook = 1;
  store();
}

/* the stock lists (locations, product groups, colour codes): the stock sheet's, plus any location already in use */
export function stockListsInit() {
  if (state.stockLists) return;
  const used = [...new Set(state.items.map((r) => r.location).filter((x) => x && x != '-'))];
  state.stockLists = {
    locs: [...new Set([...DEF_LOCS, ...used])],
    groups: [...new Set([...DEF_GROUPS, ...state.items.map((r) => r.group).filter(Boolean)])],
    colours: DEF_COLOURS(),
  };
  store();
}

/* v19.15.6: bring sample data saved by older versions in line with today's (once). Only records that are exactly the
   sample ones change: the sample profile bars (VG920 KL010, KL005, VG920) were 3M and are 6.5M, the length the office
   uses; the Trustpilot count shown by default was 21 and is 26 (Nov 2026, as the owner reported). */
export function sampleRefresh() {
  if (state.sample1915) return;
  const bars = new Set(['VG920 KL010', 'KL005', 'VG920']);
  state.items.forEach((r) => {
    if (bars.has(r.item) && /^3\s*m$/i.test(String(r.length || '').trim())) r.length = '6.5M';
  });
  Object.values(state.cutProf || {}).forEach((p) => {
    if (p && +p.bar == 3000) p.bar = 6500;
  });
  const tp = state.brand && state.brand.tp;
  if (tp && String(tp.count) == '21') tp.count = '26';
  state.sample1915 = 1;
  store();
}

/* v19.16.1: the very first sample stock (eight lines of ACET848, KL005, VG920...) was not a convincing example. When the
   stock still holds only those sample codes (nothing real has been added), it is replaced once by the full sample
   (data/sample-stock.js): profile bars, handles, locks, hinges, gasket, sealant, fixings, packers; a warehouse and a
   fitter's van; a morning of movements and requests. Any other stock is left exactly as it is. */
/** (v19.18.32, the owner's request) sample stock lines show their colours as the colour boxes write them, with the RAL:
    "White" becomes "White (RAL 9016)". Only lines nobody has changed (no _meta stamp); a product's key ignores the RAL,
    so nothing stops matching. */
/** (v19.18.44, the owner's choice) the Stock Lists colour codes become the office colour sheet: the old sheet's codes
    go, the new sheet's come in, and any code the office added themselves stays (with its RAL link) */
export function colourSheet() {
  if (state.colSheet44) return;
  state.colSheet44 = 1;
  const L = state.stockLists;
  if (!L || !Array.isArray(L.colours)) return;
  const D = DEF_COLOURS(),
    mine = L.colours.filter(
      (c) => c && c.code && !OLD_SHEET_CODES.includes(c.code) && !D.some((d) => d.code == c.code)
    );
  L.colours = [...D, ...mine];
  store();
}
export function sampleRal() {
  if (state.sampleRal) return;
  state.sampleRal = 1;
  (state.items || []).forEach((r) => {
    if (r._meta) return;
    ['cInName', 'cOutName'].forEach((k) => {
      if (r[k]) r[k] = withRal(r[k]);
    });
  });
}
export function sampleStockRefresh() {
  if (state.sample1916) return;
  state.sample1916 = 1;
  const codes = new Set(state.items.map((r) => r.item));
  if (!state.items.length || ![...codes].every((c) => OLD_SAMPLE_CODES.includes(c))) return store();
  const S = sampleStock();
  let ord = 0;
  state.items = S.items
    .slice()
    .reverse()
    .map((r) => ({
      ...r,
      photos: [],
      uid: uuid(),
      ...(r.type == 'request' ? { reqStatus: 'Pending', ord: 'P' + String(++ord).padStart(4, '0') } : {}),
    }))
    .reverse();
  state.seq = state.seq || {};
  state.seq.pend = Math.max(+state.seq.pend || 0, ord);
  state.cutProf = { ...S.cutProf };
  state.stakes = [];
  /* the new locations and groups join the Stock Lists */
  if (state.stockLists) {
    const L = state.stockLists;
    L.locs = [...new Set([...(L.locs || []), ...state.items.map((r) => r.location).filter((x) => x && x != '-')])];
    L.groups = [...new Set([...(L.groups || []), ...state.items.map((r) => r.group).filter(Boolean)])];
  }
  store();
}

/* v19.17: the sample data stays current. Sample records are written relative to the day they were created, so as days
   pass "fittings this week", "visits today" and the Overview figures drift. Each day the CRM is opened, every sample
   record nobody has changed (no _meta stamp from the repository) moves forward by the days that have passed, so the
   demo always looks like today. Real records are never moved. state.sampleDay is the day the sample matches; false
   once the data is not the sample. */
const SHIFT_LISTS = ['leads', 'leadArchive', 'contracts', 'calls', 'deliveries', 'hols', 'fin', 'appts', 'stakes'];
const isoAdd = (s, n) => {
  const d = new Date(s.slice(0, 10) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10) + s.slice(10);
};
function shiftDates(v, n) {
  if (typeof v == 'string') return /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/.test(v) ? isoAdd(v, n) : v;
  if (Array.isArray(v)) return v.map((x) => shiftDates(x, n));
  if (v && typeof v == 'object') {
    for (const k of Object.keys(v)) if (k != '_meta' && k != 'photos') v[k] = shiftDates(v[k], n);
    return v;
  }
  return v;
}
export function sampleRoll() {
  if (state.sampleDay === false) return;
  let base = state.sampleDay;
  if (!base) {
    /* data from before v19.17: the sample's delivery D-2 is due on the day the sample was made */
    const d2 = (state.deliveries || []).find((x) => x.id == 'D-2' && x.supplier == 'Example Aluminium Ltd' && !x._meta);
    if (!d2 || !/^\d{4}-\d{2}-\d{2}$/.test(d2.due || '')) {
      state.sampleDay = false;
      return;
    }
    base = d2.due;
  }
  const td = today(),
    n = Math.round((Date.parse(td + 'T12:00:00Z') - Date.parse(base + 'T12:00:00Z')) / 864e5);
  if (!(n > 0)) {
    if (state.sampleDay != td) state.sampleDay = base > td ? td : base;
    return;
  }
  SHIFT_LISTS.forEach((k) => (state[k] || []).forEach((r) => r && !r._meta && shiftDates(r, n)));
  state.sampleDay = td;
  store();
}

/* v19.18.21 (the owner's choice): profile bars linked to the Cutting Optimiser are counted in Meters (M), the rule for
   cutting, instead of Each with a length of 6.5M. Once, for every product with a Cutting link and a bar length whose
   unit is not Meters (M) yet. The stock figure is unchanged: a bar product counted in Meters (M) still counts whole
   bars ("31 × 6.5M"). */
export function barsToMetres() {
  if (state.bars19 || !state.items.length) return;
  state.bars19 = 1;
  const linked = state.cutProf || {};
  state.items.forEach((r) => {
    if (linked[r.pid] && r.unit != 'Meters (M)' && /^\s*[\d.]+\s*m?m?\s*$/i.test(String(r.length || '')))
      r.unit = 'Meters (M)';
  });
  store();
}

/** (v19.18.58, production plan step 1) every stock line gets its own id (uid), as movements made since v19.13 already
    have, so each line can be saved, merged and later sent to the backend on its own. Opening lines from the sample
    data and older imports had none. Runs every start-up; does nothing once every line has one. */
export function itemUids() {
  if (!Array.isArray(state.items)) return;
  let n = 0;
  state.items.forEach((r) => {
    if (r && typeof r == 'object' && r.uid == null && r.id == null) {
      r.uid = uuid();
      n++;
    }
  });
  if (n) store();
}

/** (v19.18.60, the owner's request) the office's real stock and suppliers, built into the app (data/real-stock.json,
    made by scripts/import-stock.mjs from the owner's backup), replace this device's stock once per new copy. Each
    device keeps its own phone numbers, addresses and contact names for suppliers it already knew. */
export function realStock(R = REAL) {
  if (!R || !(+R.ver > 0) || (+state.realStockVer || 0) >= +R.ver) return false;
  /* the tests run on the sample stock (each test that needs the built-in copy passes it in); the production build
     gets its stock from the online database */
  if (R === REAL && (!SAMPLE || sampleStockKept())) return false;
  /* the tests run on the sample stock (each test that needs the built-in copy passes it in) */
  if (R === REAL && sampleStockKept()) return false;
  Object.assign(state, mergeStock(R, state));
  state.realStockVer = +R.ver;
  state.noSampleStock = 1;
  /* the sample's one-off fixes must never run on the real stock */
  state.sample1915 = state.sample1916 = state.sampleRal = state.bars19 = 1;
  store();
  return true;
}

/** (v19.18.70, the owner's rule) aluminium in metres is priced by the full bar: a shorter length saved with the full
    bar's cost gets its share of it. Runs every start-up; a product is done once it has its full bar length. */
export function barShareCosts() {
  if (!Array.isArray(state.items)) return;
  const mat = (pid) => (state.prodMat || {})[pid] || ((state.cutProf || {})[pid] ? 'Aluminium' : '');
  if (shareCosts(state.items, mat)) store();
}

/** (v19.18.117, the owner's request) KL001 and KL003 have new swatches: products saved with the old ones get the new.
    Only the exact old swatch on that same code changes, so a colour chosen by hand stays. */
export function reSwatch() {
  if (!Array.isArray(state.items)) return;
  let n = 0;
  for (const r of state.items)
    for (const k of ['cIn', 'cOut']) {
      const c = r && codeIn(r[k + 'Name']);
      if (!c || !OLD_SWATCHES.some(([code, old]) => code == c[0] && old == String(r[k] || '').toLowerCase())) continue;
      r[k] = c[4];
      n++;
    }
  if (n) store();
}

/** a device set to keep the sample stock (the automated tests) */
function sampleStockKept() {
  try {
    return localStorage.getItem('bb_sample_stock') == '1';
  } catch {
    return false;
  }
}
