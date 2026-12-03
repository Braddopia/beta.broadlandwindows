/* config/colours: the preset frame colours offered in the colour picker, and their swatch colours. */

/** (v19.18.5, the owner's wording) the faint note under every colour box marked (A) or (B) */
export const SIDE = { A: 'A – Typically Outside', B: 'B – Typically Inside' };
/* [name, swatch colour, RAL it is usually made in] (v19.18.24, the owner's choice: a preset shows its RAL in the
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
/* swatch colour for a typed colour name (grey when unknown) */
export const hex = (n) =>
  Object.fromEntries(PRE.map(([a, b]) => [a.toLowerCase(), b]))[colBase(n).trim().toLowerCase()] || '#c9c6bd';
