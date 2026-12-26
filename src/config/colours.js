/* config/colours: the colour codes offered in every colour box (KL, SEN and CWD), the older preset names still read
   from saved records, and their swatch colours. */

/** (v19.18.5, the owner's wording) the faint note under every colour box marked (A) or (B) */
export const SIDE = { A: 'A – Typically Outside', B: 'B – Typically Inside' };
/* (until v19.18.43 the presets offered; kept so colours saved by name still show their colour)
   [name, swatch colour, RAL it is usually made in] (v19.18.24, the owner's choice: a preset shows its RAL in the
   box, as a colour picked from the picker does. Gold and Oak are woodgrain foils with no RAL.) */
export const PRE = [
  ['Black', '#3a3a3a', '9005'],
  ['Grey', '#8a8a8a', '7038'],
  ['Anthracite', '#383e42', '7016'],
  ['White', '#e8e6e0', '9016'],
  ['Cream', '#efe3c6', '9001'],
  ['Gold', '#c9a24b', ''],
  ['Silver', '#b9b9b9', '9006'],
  ['Brown', '#6b4a2f', '8017'],
  ['Oak', '#b07a3c', ''],
  ['Green', '#2f6b4a', '6005'],
  ['Red', '#a33030', '3011'],
  ['Blue', '#034ea2', '5010'],
];
/* (v19.18.43, the owner's colour sheet) the colours offered in every colour box, in three ranges.
   [code, short name the office uses, colour name, RAL as on the sheet ("M" Matt, "MST" Matt Structured), swatch].
   WW is gone, KL017 is new (RAL 7038M), KL008 is also called BL and KL009 WP. KL swatches are the RAL colours; SEN
   and CWD have no RAL, so their swatches are taken from the sheet. (v19.18.117, the owner's choice) KL001 and KL003 use
   the shades on the printed colour guide; a sixth value is the closest RAL the owner gave for a colour that has none:
   it is shown, but the box and orders still say the colour itself ("SEN003 (Sand)"). */
export const RANGES = [
  ['KL', 'KL'],
  ['SEN', 'SEN'],
  ['CWD', 'CWD'],
];
/** swatches changed after stock was saved with them: [code, old swatch] (start/migrations reSwatch) */
export const OLD_SWATCHES = [
  ['KL001', '#e6d690'],
  ['KL003', '#231a24'],
];
export const CODES = [
  ['KL001', '', 'Light Ivory', '1015M', '#f7e2c7'],
  ['KL002', '', 'Purple Red', '3004M', '#75151e'],
  ['KL003', '', 'Steel Blue', '5011M', '#134462'],
  ['KL004', '', 'Fir Green', '6009M', '#31372b'],
  ['KL005', '', 'Anthracite Grey', '7016M', '#293133'],
  ['KL006', '', 'Sepia Brown', '8014M', '#382c1e'],
  ['KL007', '', 'Grey Brown', '8019M', '#403a3a'],
  ['KL008', 'BL', 'Black', '9005M', '#0a0a0a'],
  ['KL009', 'WP', 'SA018E', '', '#f3f1ea'],
  ['KL010', '', 'Pure White', '9010M', '#fbfbf8'],
  ['KL011', '', 'Cream', '9001M', '#fdf4e3'],
  ['KL012', '', 'White Aluminium Metallic', '9006M', '#a5a5a5'],
  ['KL013', '', 'Grey Aluminium Metallic', '9007M', '#8f8f8f'],
  ['KL14ST', '', 'Anthracite Grey Structured', '7016MST', '#2b3335'],
  ['KL15ST', '', 'Black Structured', '9005MST', '#141414'],
  ['KL016', '', 'Pebble Grey', '7032M', '#b8b799'],
  ['KL017', '', 'Agate Grey', '7038M', '#b5b8b1'],
  ['SEN001', '', 'White', '', '#f7f7f4'],
  ['SEN022', '', 'White', '', '#f2f1ec'],
  ['SEN002', '', 'Beige', '', '#fec36a'],
  ['SEN003', '', 'Sand', '', '#f5c873', '7048M'],
  ['SEN005', '', 'Red', '', '#ad2531'],
  ['SEN032', '', 'Red', '', '#9c2230'],
  ['SEN031', '', 'Light Brown', '', '#c86217'],
  ['SEN004', '', 'Brown', '', '#904624'],
  ['SEN021', '', 'Brown', '', '#713e1d'],
  ['SEN024', '', 'Brown', '', '#563723'],
  ['SEN017', '', 'Light Grey', '', '#c2c1cb'],
  ['SEN026', '', 'Grey', '', '#a095a0'],
  ['SEN016', '', 'Grey', '', '#84828c'],
  ['SEN025', '', 'Grey', '', '#665d5b'],
  ['SEN015', '', 'Grey', '', '#3e3d44'],
  ['SEN014', '', 'Black', '', '#3f3f3f'],
  ['SEN013', '', 'Black', '', '#242b29'],
  ['SEN010', '', 'Light Green', '', '#d2e0c2'],
  ['SEN018', '', 'Green', '', '#738e3e'],
  ['SEN012', '', 'Green', '', '#56674f'],
  ['SEN011', '', 'Green', '', '#45603a'],
  ['SEN028', '', 'Blue', '', '#057ec5'],
  ['SEN007', '', 'Blue', '', '#183c84'],
  ['SEN009', '', 'Light Blue', '', '#c6d8f4'],
  ['CWD001', '', 'White', '', '#f7f7f4'],
  ['CWD002', '', 'Cream', '', '#fffde9'],
  ['CWD003', '', 'Cream', '', '#fed16a'],
  ['CWD004', '', 'Grey', '', '#d1c3c3'],
  ['CWD006', '', 'Grey', '', '#ccbba8'],
  ['CWD015', '', 'Cream', '', '#fbcba3'],
  ['CWD005', '', 'Brown', '', '#d2b384'],
  ['CWD008', '', 'Green', '', '#b3be7d'],
  ['CWD007', '', 'Brown', '', '#c99a6d'],
  ['CWD012', '', 'Green', '', '#67a064'],
  ['CWD009', '', 'Green', '', '#7ea359'],
  ['CWD010', '', 'Green', '', '#8e9c53'],
  ['CWD013', '', 'Green', '', '#ebe098'],
  ['CWD014', '', 'Red', '', '#ce3337'],
  ['CWD011', '', 'Dark Grey', '', '#7d7578'],
  /* (v19.18.78, the owner's request) in number order within each range: SEN001, SEN002 ... */
].sort((a, b) => {
  const g = (c) => ['KL', 'SEN', 'CWD'].findIndex((r) => c[0].startsWith(r));
  return g(a) - g(b) || a[0].localeCompare(b[0], 'en', { numeric: true });
});
/** (v19.18.78, the owner's rule) a RAL's finish is written after its number, as the colour sheet does: 7021M is Matt */
export const RAL_FINISHES = [
  ['M', 'Matt'],
  ['S', 'Satin'],
  ['G', 'Gloss'],
  ['ST', 'Structured'],
  ['MST', 'Matt Structured'],
];
/** a RAL as typed ("7021m", "RAL 7021 M", "ral7021mst"): [number, finish letters], or null */
export function ralTyped(t) {
  const m = /^\s*(?:ral\s*)?(\d{4})\s*(mst|st|m|s|g)?\s*$/i.exec(String(t ?? ''));
  return m ? [m[1], (m[2] || '').toUpperCase()] : null;
}
/** a RAL as the boxes and columns show it: "RAL 7021M" */
export const ralShort = (n, fin) => 'RAL ' + n + (fin || '');
/** the range a code is in ("KL", "SEN" or "CWD") */
export const rangeOf = (c) => (RANGES.find(([r]) => String(c[0]).startsWith(r)) || [''])[0];
/** the code as it is called: "(BL) KL008" */
export const codeName = (c) => (c[1] ? '(' + c[1] + ') ' : '') + c[0];
/** what a colour code puts in the box: "KL005 (RAL 7016M)", "(WP) KL009 (SA018E)", "SEN002 (Beige)" */
export const codeLabel = (c) => codeName(c) + ' (' + (c[3] ? 'RAL ' + c[3] : c[2]) + ')';
/** shown when a swatch is pointed at: "KL005 · Anthracite Grey · RAL 7016M" */
export const codeTip = (c) =>
  [codeName(c), c[2] != c[3] ? c[2] : '', c[3] ? 'RAL ' + c[3] : '', c[5] ? 'RAL ' + c[5] : '']
    .filter(Boolean)
    .join(' · ');
/** (v19.18.70, the owner's choice) a colour as the Products list shows it, short: "(WP) KL009", "KL005", or a
    colour's own name without its RAL ("White"); '' for none */
export function colShort(n) {
  const t = String(n ?? '').trim();
  if (!t || t == '-') return '';
  const c = codeIn(t);
  if (c) return codeName(c);
  /* (v19.18.78, the owner's request) a RAL colour shows as its RAL, not its name: "RAL 7021M" */
  const r = /\bRAL\s*(\d{4})\s*(MST|ST|M|S|G)?\b/i.exec(t);
  if (r) return ralShort(r[1], (r[2] || '').toUpperCase());
  const m = /^((?:\([A-Z]{1,4}\)\s*)?[A-Z]{1,5}\d{2,4}[A-Z]{0,3})\b/i.exec(t);
  return m ? m[1].toUpperCase() : colBase(t);
}
/** the colour code in a colour as written ("kl005", "KL005 (RAL 7016M)", "(BL) KL008", "BL"), or null */
export function codeIn(n) {
  const t = String(n ?? '')
    .trim()
    .toUpperCase();
  if (!t) return null;
  const m = /\b(KL\d{2,3}(?:ST)?|SEN\d{3}|CWD\d{3})\b/.exec(t);
  if (m) return CODES.find((c) => c[0] == m[1]) || null;
  return CODES.find((c) => c[1] && (t == c[1] || t.startsWith('(' + c[1] + ')'))) || null;
}

/** (v19.18.32) a colour name as the colour boxes write it: a preset's name gets its RAL ("White" -> "White (RAL 9016)");
    anything else (or one that already has it) is left as it is */
export const withRal = (n) => {
  const p = PRE.find(
    ([a]) =>
      a.toLowerCase() ==
      String(n ?? '')
        .trim()
        .toLowerCase()
  );
  return p ? preLabel(p) : n;
};
/** what a preset puts in the colour box: "White (RAL 9016)" */
export const preLabel = ([n, , ral]) => (ral ? n + ' (RAL ' + ral + ')' : n);
/** a colour name without the RAL it was shown with: "White (RAL 9016)" -> "White" */
export const colBase = (n) => String(n ?? '').replace(/\s*\(RAL \d{4}[^)]*\)\s*$/i, '');
/* swatch colour for a typed colour name: one of the colour codes, or an older preset name (grey when unknown) */
export const hex = (n) =>
  (codeIn(n) || [])[4] ||
  Object.fromEntries(PRE.map(([a, b]) => [a.toLowerCase(), b]))[colBase(n).trim().toLowerCase()] ||
  '#c9c6bd';
