/* features/stock/sub-areas: (v19.18.75, the owner's request) a Sub Area (a product's "location", e.g. R13) is typed, not
   picked from a drop-down: typing lists the ones already used, and a new one is added to Stock Lists when it is saved. */
import { audit } from '../../data/audit.js';
import { SAFE } from '../../data/sanitize.js';
import { state } from '../../data/state.js';
import { products } from '../../domain/stock.js';
import { stockLists } from '../../domain/stock-lists.js';
import { plugInCombo } from '../../ui/components/pickers.js';

/** every Sub Area known: the Stock Lists ones, then any a product already has */
export function subAreas(own) {
  const seen = new Set(),
    out = [];
  [...stockLists().locs, ...products().map((p) => p.location), own].forEach((x) => {
    const v = String(x || '').trim();
    if (!v || v == '-' || seen.has(v.toLowerCase())) return;
    seen.add(v.toLowerCase());
    out.push(v);
  });
  return out;
}

/** what is kept for a typed Sub Area: the existing spelling when it matches one (any capitals), otherwise the new
    one, added to Stock Lists. The caller saves (store) afterwards. */
export function subAreaPut(typed) {
  const v = SAFE.text(typed, 40).trim();
  if (!v || v == '-') return '';
  const hit = subAreas().find((x) => x.toLowerCase() == v.toLowerCase());
  if (hit) return hit;
  const L = (state.stockLists = state.stockLists || {});
  L.locs = Array.isArray(L.locs) ? L.locs : stockLists().locs.slice();
  L.locs.push(v);
  audit('Sub area added', v, '');
  return v;
}

/* start-up step (run once by main.js): the list shown under a Sub Area box as you type */
export function plugInSubAreas() {
  plugInCombo('subAreas', () => {
    const n = {};
    products().forEach((p) => {
      const k = String(p.location || '').toLowerCase();
      n[k] = (n[k] || 0) + 1;
    });
    return subAreas().map((v) => {
      const c = n[v.toLowerCase()] || 0;
      return { v, t: v, s: c ? c + ' product' + (c > 1 ? 's' : '') : 'No products yet' };
    });
  });
}
