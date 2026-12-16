/* domain/stock-search: (v19.18.81, the owner's request) stock searched the way the office talks:
   "85mm cill white (wp) inside grey (kl005) outside". Colour words beside "inside"/"outside" must match that side
   (Colour B inside, Colour A outside); every other word must match somewhere. A code also answers to its short name,
   colour name and RAL ("kl005" = "anthracite grey" = "7016"). No DOM, no storage. */
import { CODES, PRE, RAL_FINISHES, codeIn, colBase } from '../config/colours.js';

const ALIAS = { KL009: 'white pearl', KL008: 'black' }; // what the office also calls these codes
const SIDE = { inside: 'in', internal: 'in', int: 'in', in: 'in', inner: 'in' };
for (const w of ['outside', 'external', 'ext', 'out', 'outer']) SIDE[w] = 'out';
const SKIP = new Set(['and', 'with', 'the', 'colour', 'of', 'on']);
const RAL = /\b(\d{4})(mst|st|m|s|g)?\b/i;

/* lower-case words, punctuation as spaces: "Grey(KL005)" -> ["grey", "kl005"] */
const words = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/gray/g, 'grey')
    .split(/[^a-z0-9.]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter(Boolean);

/* every word of every colour we know (the presets, the colour sheet, the RAL finishes) */
const COLOUR_WORDS = new Set(words([PRE, CODES, RAL_FINISHES, Object.values(ALIAS), 'ral'].flat(2).join(' ')));
const isColour = (w) => COLOUR_WORDS.has(w) || /^(kl|sen|cwd)\d/.test(w) || RAL.test(w);

/** everything a colour answers to: as written, its code, short name, colour name, alias and RAL */
export function colourText(name) {
  const t = String(name ?? '').trim();
  if (!t || t == '-') return '';
  const c = codeIn(t) || [],
    r = RAL.exec(t) || [];
  const all = [t, colBase(t), ...c.slice(0, 4), String(c[3] || '').slice(0, 4), ALIAS[c[0]], r[1]];
  return words(all.join(' ')).join(' ');
}

/** a typed search: words for anywhere, and colour words for the inside (B) and outside (A) */
export function parseStockQuery(q) {
  const out = { any: [], in: [], out: [] };
  let next = null; // "inside white": the colour words after a side word are that side's
  for (const w of words(q)) {
    const side = SIDE[w];
    if (side) {
      // "white wp inside": the colour words just before it are that side's
      let i = out.any.length;
      while (i && isColour(out.any[i - 1])) i--;
      const took = out.any.splice(i);
      out[side].push(...took);
      next = took.length ? null : side;
    } else if (next && isColour(w)) out[next].push(w);
    else if (!SKIP.has(w)) {
      next = null;
      out.any.push(w);
    }
  }
  return out;
}

/* a typed word is in a text: as written, or without a plural "s" */
const has = (text, w) => text.includes(w) || (w.length > 3 && w.endsWith('s') && text.includes(w.slice(0, -1)));

/** whether a product matches what was typed; `text` is its plain search text (all its details) */
export function stockMatch(r, q, text = '') {
  const p = parseStockQuery(q),
    inT = colourText(r.cInName),
    outT = colourText(r.cOutName),
    m = /^\s*(\d+(?:\.\d+)?)\s*m\s*$/i.exec(r.length || ''), // a 6.5M bar also answers to 6500mm
    all = [words(text).join(' '), inT, outT, m ? Math.round(m[1] * 1000) + 'mm' : ''].join(' ');
  return p.any.every((w) => has(all, w)) && p.in.every((w) => has(inT, w)) && p.out.every((w) => has(outT, w));
}
