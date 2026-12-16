/* domain/stock-search: (v19.18.81, the owner's request) searching stock the way the office talks about it:
   "85mm cill white (wp) inside grey (kl005) outside". Colour words next to "inside"/"outside" must match that side's
   colour (Colour B is inside, Colour A outside); every other word must match somewhere on the product. A colour code
   also answers to its short name, colour name and RAL ("kl005" = "anthracite grey" = "7016"). No DOM, no storage. */
import { CODES, codeIn, colBase } from '../config/colours.js';

/* what the office also calls a code whose sheet name is not a colour word */
const ALIAS = { KL009: 'white pearl', KL008: 'black' };
const SIDE_IN = new Set(['inside', 'internal', 'int', 'in', 'inner']);
const SIDE_OUT = new Set(['outside', 'external', 'ext', 'out', 'outer']);
const SKIP = new Set(['and', 'with', 'the', 'colour', 'color', 'of', 'on', '&']);
const SAME = { gray: 'grey', colour: 'color' };
const COLOUR_WORDS = new Set(
  (
    'white black grey anthracite cream ivory brown green red blue oak gold silver beige pearl agate pebble ' +
    'purple steel fir sepia aluminium structured matt satin gloss chartwell clotted jet slate light dark pure ' +
    'traffic signal golden irish rosewood mahogany walnut cherry'
  ).split(' ')
);
CODES.forEach((c) => {
  [c[0], c[1], ...String(c[2] || '').split(/\s+/)].forEach((w) => w && COLOUR_WORDS.add(String(w).toLowerCase()));
});

/** the words of a text, lower case, punctuation as spaces: "Grey(KL005)" -> ["grey", "kl005"] */
export const words = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, ' ')
    .split(' ')
    .map((w) => SAME[w] || w.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);

/** whether a typed word names a colour: a colour word, one of our codes, or a RAL number (7016, 7021m) */
export const isColourWord = (w) =>
  COLOUR_WORDS.has(w) || /^(kl|sen|cwd)\d/.test(w) || /^\d{4}(mst|st|m|s|g)?$/.test(w) || w == 'ral';

/** everything a colour answers to: as written, its code, short name, colour name, alias and RAL */
export function colourText(name) {
  const t = String(name ?? '').trim();
  if (!t || t == '-') return '';
  const c = codeIn(t),
    parts = [t, colBase(t)];
  if (c) parts.push(c[0], c[1], c[2], c[3], c[3] ? String(c[3]).slice(0, 4) : '', ALIAS[c[0]] || '');
  const r = /\b(\d{4})(mst|st|m|s|g)?\b/i.exec(t);
  if (r) parts.push(r[1], r[1] + (r[2] || ''));
  return words(parts.filter(Boolean).join(' ')).join(' ');
}

/** a typed search split into words for anywhere, and colour words for the inside (B) and outside (A) */
export function parseStockQuery(q) {
  const out = { any: [], in: [], out: [] };
  let next = null;
  const pending = [];
  words(q).forEach((w) => {
    const side = SIDE_IN.has(w) ? 'in' : SIDE_OUT.has(w) ? 'out' : null;
    if (side) {
      /* "white wp inside": the colour words just before it are that side's */
      const took = [];
      while (pending.length && isColourWord(pending[pending.length - 1])) took.unshift(pending.pop());
      if (took.length) {
        out[side].push(...took);
        next = null;
      } else next = side; /* "inside white": the colour words after it */
      return;
    }
    if (SKIP.has(w)) return;
    if (next && isColourWord(w)) {
      out[next].push(w);
      return;
    }
    next = null;
    pending.push(w);
  });
  out.any = pending;
  return out;
}

/* a typed word is in a text: as written, or without a plural "s" */
const has = (text, w) => text.includes(w) || (w.length > 3 && w.endsWith('s') && text.includes(w.slice(0, -1)));

/** the searchable text of a product: its details, sizes written both ways, and both colours expanded */
export function stockHay(r, extra = '') {
  const len = String(r.length || ''),
    m = /^\s*(\d+(?:\.\d+)?)\s*m\s*$/i.exec(len),
    mm = m ? Math.round(+m[1] * 1000) + 'mm' : '';
  return words(
    [
      r.pid,
      r.item,
      r.desc,
      r.barcode,
      len,
      mm,
      r.unit,
      r.group,
      r.supplier,
      r.area,
      r.location,
      r.notes,
      colourText(r.cInName),
      colourText(r.cOutName),
      extra,
    ]
      .filter(Boolean)
      .join(' ')
  ).join(' ');
}

/** whether a product matches what was typed (every word somewhere; side colour words on that side) */
export function stockMatch(r, q, extra = '') {
  const p = parseStockQuery(q);
  if (!p.any.length && !p.in.length && !p.out.length) return true;
  const all = stockHay(r, extra),
    inT = colourText(r.cInName),
    outT = colourText(r.cOutName);
  return p.any.every((w) => has(all, w)) && p.in.every((w) => has(inT, w)) && p.out.every((w) => has(outT, w));
}
