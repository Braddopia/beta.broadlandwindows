/* domain/bar-price: (v19.18.70, the owner's rule) an aluminium profile counted in metres is priced by the full bar it
   comes from. The regular cost is the full bar's price, so a 3M length of a 6M bar costs half of it, less the
   supplier's discount, and a full 6M bar costs all of it. No DOM, no storage. */

/** a length as metres: "6.5M" -> 6.5, "6500mm" -> 6.5, "4" -> 4, anything else -> 0 */
export function metresOf(s) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(m|mm)?\s*$/i.exec(String(s ?? ''));
  if (!m) return 0;
  return (m[2] || '').toLowerCase() == 'mm' ? +m[1] / 1000 : +m[1];
}

/** whether a product is priced by the full bar: aluminium, counted in metres */
export const barPriced = (unit, material) => unit == 'Meters (M)' && material == 'Aluminium';

/** how much of a full bar this length is (1 when either is not known) */
export function barShare(len, full) {
  const l = metresOf(len),
    f = metresOf(full);
  return l > 0 && f > 0 ? l / f : 1;
}

/** the longest length among some products, in metres (0 when none has one) */
export const longestOf = (rows) => rows.reduce((a, r) => Math.max(a, metresOf(r.length)), 0);

const pence = (n) => Math.round(n * 100) / 100;

/**
 * One-off fix for products saved before the rule: every length of a code carried the full bar's cost. For each code
 * priced by the bar, the longest length is taken as the full bar; a shorter length that has the same cost as that full
 * bar has its cost cut to its share. Each product then keeps its full bar length (fullLen), so it is done once.
 * `items` are stock rows (several per product, newest first); `matOf(pid)` gives a product's material.
 * Returns how many rows changed.
 */
export function shareCosts(items, matOf) {
  const first = new Map();
  items.forEach((r) => {
    if (r && r.pid != null && !first.has(r.pid)) first.set(r.pid, r);
  });
  const byCode = new Map();
  first.forEach((p) => {
    if (!p.item || !barPriced(p.unit, matOf(p.pid))) return;
    if (!byCode.has(p.item)) byCode.set(p.item, []);
    byCode.get(p.item).push(p);
  });
  let n = 0;
  byCode.forEach((L) => {
    const full = longestOf(L);
    if (!full) return;
    const fullCosts = new Set(L.filter((p) => metresOf(p.length) == full).map((p) => +p.cost || 0));
    L.forEach((p) => {
      if (p.fullLen != null) return;
      const len = metresOf(p.length),
        cut = len > 0 && len < full && +p.cost > 0 && fullCosts.has(+p.cost);
      const cost = cut ? pence((+p.cost * len) / full) : null;
      items.forEach((r) => {
        if (r.pid != p.pid) return;
        r.fullLen = full;
        if (cost != null) r.cost = cost;
        n++;
      });
    });
  });
  return n;
}
