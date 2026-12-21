/* domain/stock: Products, stock levels, reorder rules and stock movements. */
import { LOW, UNITS } from '../config/constants.js';
import { nowT } from '../core/dates.js';
import { uuid } from '../core/ids.js';
import { barLenOf } from './barcut.js';
import { state } from '../data/state.js';

/* ---- migrate older versions, fill gaps ---- */
export function stkId() {
  return String(
    Math.max(
      0,
      ...state.items.map((r) => (/^\d{4}$/.test(r.pid) ? +r.pid : 0)),
      ...state.items.map((r) => (r.type == 'request' && /^\d{4,}$/.test(r.ord || '') ? +r.ord : 0))
    ) + 1
  ).padStart(4, '0');
}
/* what makes a product line unique: code, length, colours, stock-take area and Sub Area
   (the same code kept in two areas, e.g. Stores and Fitters Vans, is two lines with their own counts; (v19.18.78, the
   owner's rule) the same bar in another Sub Area, R13 and R14, is its own product too) */
export const ikey = (r) =>
  [r.item, r.length, r.cInName, r.cOutName, r.area, r.location]
    .map((v, i) => {
      /* (v19.18.24) a colour is the same with or without the RAL shown beside it: "White" = "White (RAL 9016)" */
      if (i == 2 || i == 3) v = String(v ?? '').replace(/\s*\(RAL \d{4}[^)]*\)\s*$/i, '');
      v = String(v || '')
        .trim()
        .toLowerCase();
      return v == '-' ? '' : v;
    })
    .join('|');
export const key = (r) => r.pid;
/* one row per product: the newest row of each Stock ID (rows are kept newest first).
   Kept until the list changes or the next save, because pages ask for it many times per draw. */
let pCache = null,
  pKey = [];
export const products = () => {
  const I = state.items,
    k = [I, I.length, I[0], state._saved];
  if (pCache && k.every((x, i) => x === pKey[i])) return pCache;
  const m = new Map();
  I.forEach((r) => {
    if (!m.has(r.pid)) m.set(r.pid, r);
  });
  pKey = k;
  return (pCache = [...m.values()]);
};
export const prodRows = (k) => state.items.filter((x) => x.pid == k);
export const prod = (k) => state.items.find((x) => x.pid == k);
export const ro = (r) => (r.reorder == null || r.reorder === '' ? LOW : +r.reorder || 0);
export const reorderQty = (r) => +r.reorderQty || Math.max(ro(r) * 2 - r.stock, 1);
export const isLow = (r) => r.stock < ro(r);
export const hasLoc = (r) => r.location && r.location != '-';
/** (v19.18.67, the owner's rule) a product's Location is where it is counted at stock take (the "area": Red Container)
    and its Sub Area the spot there (the "location": R13); the data keeps its old names */
export const hasArea = (r) => !!(r.area && r.area != '-');
/** where a product is kept, as it reads everywhere: "Red Container > R13", "Red Container", or "R13" */
export const whereOf = (r) => [hasArea(r) ? r.area : '', hasLoc(r) ? r.location : ''].filter(Boolean).join(' > ');
export const unitOf = (r) => (UNITS.includes(r.unit) ? r.unit : 'Each');
/** the Unit column: stock kept in lengths shows its length (6.5M), pairs show Pairs, everything else PCS */
export function unitLabel(r) {
  const mm = barLenOf(r.length);
  if (mm) return +(mm / 1000).toFixed(3) + 'M';
  const u = unitOf(r);
  return u == 'Meters (M)' ? 'M' : u == 'Pair' ? 'Pairs' : 'PCS';
}
/** a bar product's full bar length in mm: the length set in its Cutting settings, else its Length (3M, 6500) */
export const barMm = (r) => +((state.cutProf || {})[r.pid] || {}).bar || barLenOf(r.length);
/** metres for a bar length: 6500 -> 6.5M */
export const mLabel = (mm) => +(mm / 1000).toFixed(3) + 'M';
const UNIT_SHORT = { 'Meters (M)': 'M', Pair: 'Pairs', Kit: 'Kits', Bulk: 'Bulk' };
/** the unit stock is counted in, short: PCS, Pairs, M, Kits, Bulk */
export const unitShort = (r) => UNIT_SHORT[unitOf(r)] || 'PCS';
/* a unit word typed in a product's Length or Size box (EA, Each, PCS, Pair...) is its unit, not a size: it shows in
   the Stock column ("9 × EA") instead of under the item name */
const UNIT_WORDS = {
  ea: 'EA',
  each: 'EA',
  pc: 'PCS',
  pcs: 'PCS',
  piece: 'PCS',
  pieces: 'PCS',
  pr: 'Pairs',
  pair: 'Pairs',
  pairs: 'Pairs',
  m: 'M',
  mtr: 'M',
  mtrs: 'M',
  metre: 'M',
  metres: 'M',
  meter: 'M',
  meters: 'M',
  kit: 'Kits',
  kits: 'Kits',
  set: 'Sets',
  sets: 'Sets',
  box: 'Boxes',
  boxes: 'Boxes',
  pack: 'Packs',
  packs: 'Packs',
  roll: 'Rolls',
  rolls: 'Rolls',
  bulk: 'Bulk',
};
/** the unit typed in the Length box ('EA'), or '' when the box holds a size or nothing */
export const lengthUnit = (r) =>
  UNIT_WORDS[
    String(r.length || '')
      .trim()
      .toLowerCase()
      .replace(/\.$/, '')
  ] || '';
/** stock with its unit, always as count × unit (v19.15.5, the owner's choice): full bars "2 × 6.5M", a unit typed in
    the Length box "9 × EA", otherwise the product's unit "62 × PCS", "4 × Pairs", "12 × M". [number, '× unit'] */
export function stockParts(r) {
  const mm = barMm(r);
  return [r.stock, '× ' + (mm ? mLabel(mm) : lengthUnit(r) || unitShort(r))];
}
export const stockText = (r) => stockParts(r).join(' ');
/** stock in words for reports and messages, worded like the Unit column everywhere (v19.18.96): whole bars
    "31 × 6.5M", everything else "22 × PCS", "9 × Pairs", "180 × M" */
export const qtyText = (r) => stockText(r);
/** the size to show under the item when it is not already the Unit (e.g. 4MM packers) */
export const sizeNote = (r) => (r.length && r.length != '-' && !barMm(r) && !lengthUnit(r) ? String(r.length) : '');
/** a product's colours, always B (inside) then A (outside), each marked, so it reads the same everywhere:
    "B RAL 9016 / A RAL 7016", one colour both sides "B & A RAL 9016", one side only "B RAL 9016". (v19.18.96, the
    owner's rule: B = In, A = Out) */
export const colTxt = (r) => {
  const b = r && r.cInName && r.cInName != '-' ? r.cInName : '',
    a = r && r.cOutName && r.cOutName != '-' ? r.cOutName : '';
  if (!b && !a) return '-';
  if (b && a && b == a) return 'B & A ' + b;
  return [b && 'B ' + b, a && 'A ' + a].filter(Boolean).join(' / ');
};
/** the key printed with colours on sheets and reports */
export const COL_KEY = 'Colours: B = Inside, A = Outside';
export const stt = (r) => (r.stock <= 0 ? ['Out', 'r'] : isLow(r) ? ['Low', 'y'] : ['OK', 'g']);
export function moveRow(b, kind, qty, stock, extra) {
  return {
    ...b,
    at: Date.now(),
    time: nowT(),
    type: kind,
    flag: false,
    cleared: false,
    uid: uuid(),
    user: USER,
    qty,
    stock,
    reqStatus: undefined,
    ord: undefined,
    pref: undefined,
    note: undefined,
    undone: undefined,
    undoOf: undefined,
    stake: undefined,
    approvedBy: undefined,
    approvedAt: undefined,
    receivedAt: undefined,
    ...(extra || {}),
  };
}
/* a real stock movement (in or out), not a request or an imported starting line */
export const isMove = (r) => (r.type == 'add' || r.type == 'remove') && !r.undone;
/* anyone may undo a stock movement or request for this many minutes after it was made */
export const UNDO_MIN = 15;
/** can this movement still be undone? (not already undone, not an undo itself, request still pending) */
export const canUndo = (r, now = Date.now()) =>
  !!r &&
  !r.undone &&
  !r.undoOf &&
  !r.stake &&
  now - (r.at || 0) < UNDO_MIN * 6e4 &&
  (r.type == 'add' || r.type == 'remove' || (r.type == 'request' && r.reqStatus == 'Pending'));
export const byUid = (u) => state.items.find((x) => x.uid == u);
/* request numbers: P0001 while pending, then the next order number (0001, 0002...) once approved */
/* next order / pending number: one above the highest already used, so numbers never repeat.
   Approved order numbers also skip numbers used as Stock IDs, so 0001 can't mean two things. */
export function nextOrd(pre) {
  const re = new RegExp('^' + pre + '(\\d+)$'),
    used = [
      ...state.items
        .map((x) => re.exec(x.ord || ''))
        .filter(Boolean)
        .map((m) => +m[1]),
      ...(pre ? [] : state.items.filter((x) => /^\d{4,}$/.test(x.pid || '')).map((x) => +x.pid)),
    ],
    key = pre ? 'pend' : 'order',
    n = Math.max(+state.seq[key] || 0, 0, ...used) + 1;
  state.seq[key] = n;
  return pre + String(n).padStart(4, '0');
}

/* ---- quality checks ---- */
export const QC_STATUS = ['', 'Passed', 'Awaiting check', 'Quarantine', 'Failed'];
export const CONDITIONS = ['', 'New', 'Good', 'Used', 'Damaged', 'Faulty'];
/* needs attention: failed or quarantined, damaged items, or past its expiry date */
export const qcIssue = (r, td) =>
  r.qc == 'Failed' ||
  r.qc == 'Quarantine' ||
  r.cond == 'Damaged' ||
  r.cond == 'Faulty' ||
  +r.damaged > 0 ||
  !!(r.expiry && td && r.expiry < td);
/* the stock-take area a product is counted in (the sheet name on the count sheets) */
export const areaOf = (r) => (r.area && r.area != '-' ? r.area : 'No Area');
/* exact match on Stock ID, item code or barcode (case and spaces ignored) */
export const normCode = (v) =>
  String(v || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
export function exactProduct(q) {
  const c = normCode(q);
  if (!c) return null;
  const P = products();
  return (
    P.find((r) => normCode(r.pid) == c) ||
    P.find((r) => normCode(r.item) == c) ||
    P.find((r) => normCode(r.barcode) == c) ||
    null
  );
}
