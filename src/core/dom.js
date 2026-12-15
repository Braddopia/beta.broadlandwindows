/* core/dom: Finding elements and escaping text for HTML. */

/* ==========================================================================
   01 · Core helpers: DOM, formatting, dates, validation & escaping
   ========================================================================== */
export const $ = (s) => document.querySelector(s);
export const $$ = (s) => [...document.querySelectorAll(s)];
/* ---- escaping (every piece of data that reaches innerHTML goes through esc) ---- */
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

/* put a cleaned value back in the box, keeping the cursor where it was (less any characters taken out) */
export function keepCursor(el, v) {
  if (v != el.value) {
    const at = el.selectionStart == null ? null : Math.max(0, el.selectionStart - (el.value.length - v.length));
    el.value = v;
    if (at != null) el.setSelectionRange(at, at);
  }
  return v;
}
/** (v19.18.62) capitals as the person types, the cursor staying put (product codes and descriptions, job stock tags) */
export function capsAsTyped(el) {
  if (el) el.addEventListener('input', () => keepCursor(el, el.value.toLocaleUpperCase('en-GB')));
}
