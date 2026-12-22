/* core/safe-json: reading JSON that came from outside this window (the saved copy, another tab, a backup file) without
   letting it reach Object.prototype.

   JSON.parse keeps a key called "__proto__" as an ordinary own key, but code that later copies or merges the data
   (`out[k] = v`, `(G[k] = G[k] || {})[id] = at`) would then write onto Object.prototype and change every object in
   the app. parseJson drops the keys "__proto__", "constructor" and "prototype" wherever they appear. Data the app
   wrote itself never has them, so for the usual case (none of them, and no \u escapes that could spell one) it is
   plain JSON.parse at full speed. */

const BAD = new Set(['__proto__', 'constructor', 'prototype']);

/** false for a key that must never be used to index a plain object built from outside data */
export const safeKey = (k) => !BAD.has(String(k));

const MAYBE = /"(?:__proto__|constructor|prototype)"|\\u/;

/** JSON.parse that drops "__proto__", "constructor" and "prototype" keys at every depth */
export function parseJson(text) {
  const s = String(text);
  return MAYBE.test(s) ? JSON.parse(s, (k, v) => (BAD.has(k) ? undefined : v)) : JSON.parse(s);
}
