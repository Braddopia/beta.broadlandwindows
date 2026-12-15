/* domain/real-stock: the office's real stock and suppliers, built into the app until it has an online database
   (v19.18.60, the owner's request). The owner fills Inventory and Suppliers in on their desktop and sends a backup;
   scripts/import-stock.mjs keeps only the stock parts with pickStock() and writes src/data/real-stock.json, which
   start/migrations.js realStock() puts on every device (mergeStock()).
   The site and the code are public, so on the owner's instruction (15 Dec 2026) costs stay in, but phone numbers,
   addresses, contact people's names and staff names (shown as Office) are left out. Photos stay on the device they were taken on. */

/** the stock parts of the data, as kept in the app */
export const STOCK_KEYS = ['items', 'stockAreas', 'stockLists', 'cutProf', 'prodMat'];

/* a phone number, an address or a person's name: never built into the app */
const PRIVATE = /phone|mobile|^mob$|^tel|fax|addr|street|town|city|county|post(code)?$|^pc$|^contact$|^name2$|^person/i;
const isPhoto = (v) => typeof v == 'string' && /^(ph:|data:image)/.test(v);

/* who did something (a movement, a count, a save) is a staff member's name: shown as "Office" instead */
const WHO = /^(by|who|user|\w+By)$/;
const clean = (o) =>
  Object.fromEntries(
    Object.entries(o || {})
      .filter(([k, v]) => !PRIVATE.test(k) && k != 'photos' && k != 'photo' && !isPhoto(v))
      .map(([k, v]) => [
        k,
        WHO.test(k) && typeof v == 'string' && v
          ? 'Office'
          : v && typeof v == 'object' && !Array.isArray(v)
            ? clean(v)
            : v,
      ])
  );

/** from a full backup: the stock, the suppliers and their Contact Book cards, with nothing private.
    ver goes up by one so every device takes the new copy once. */
export function pickStock(backup, ver = 0) {
  const b = backup && typeof backup == 'object' ? backup : {};
  const out = { ver: ver + 1, at: new Date().toISOString().slice(0, 10) };
  for (const k of STOCK_KEYS) if (b[k] != null) out[k] = JSON.parse(JSON.stringify(b[k]));
  if (Array.isArray(out.stockAreas))
    out.stockAreas = out.stockAreas.map((a) => (a && typeof a == 'object' ? clean(a) : a));
  out.items = (Array.isArray(b.items) ? b.items : []).map((r) => clean(r));
  out.suppliers = (Array.isArray(b.suppliers) ? b.suppliers : []).map((s) => clean(s));
  /* a supplier's Contact Book card keeps the company, its type and email only */
  out.supContacts = (Array.isArray(b.contacts) ? b.contacts : [])
    .filter((c) => c && c.type == 'Supplier')
    .map((c) => {
      const k = clean(c);
      delete k.name;
      return k;
    });
  return out;
}

const key = (s) =>
  String((s && (s.co || s.name)) || '')
    .trim()
    .toLowerCase();

/** what a device's data becomes with the built-in stock: the stock parts are replaced; a supplier (or its Contact
    Book card) this device already knew keeps the phone numbers, address and names saved here; every other
    Contact Book card is untouched. Returns the new values to put on the device. */
export function mergeStock(R, cur) {
  const keepPrivate = (mine, theirs) => {
    const old = (mine || []).find((x) => key(x) == key(theirs));
    if (!old) return theirs;
    const priv = Object.fromEntries(Object.entries(old).filter(([k]) => PRIVATE.test(k) || k == 'name'));
    return { ...theirs, ...priv, ...(theirs.name ? { name: theirs.name } : {}) };
  };
  const out = {};
  for (const k of STOCK_KEYS) if (R[k] != null) out[k] = JSON.parse(JSON.stringify(R[k]));
  out.items = (R.items || []).map((r) => ({ ...r }));
  out.suppliers = (R.suppliers || []).map((s) => keepPrivate(cur.suppliers, { ...s }));
  const mineCards = (cur.contacts || []).filter((c) => c && c.type == 'Supplier');
  out.contacts = [
    ...(cur.contacts || []).filter((c) => !c || c.type != 'Supplier'),
    ...(R.supContacts || []).map((c) => keepPrivate(mineCards, { ...c })),
  ];
  return out;
}
