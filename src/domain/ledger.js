/* domain/ledger: a contract's finance lines, as AdminBase keeps them (v19.18.23, the owner's choice). Charges are
   typed on the Finance tab (`fin`); payments come from Make A Payment (`pay`). Each line has a VAT code; the VAT and
   gross are worked out from it. Plain functions, no screen code (tested in tests/unit). */

/** VAT codes as the accounts use them: [code, label, rate %] */
export const VAT_CODES = [
  ['T1', 'Standard', 20],
  ['T5', 'Reduced', 5],
  ['T0', 'Zero rated', 0],
  ['T2', 'Exempt', 0],
  ['T9', 'Outside VAT', 0],
];
export const vatPct = (code, std = 20) => {
  const c = VAT_CODES.find((x) => x[0] == code);
  return c ? (c[0] == 'T1' ? std : c[2]) : std;
};
const r2 = (n) => Math.round((+n || 0) * 100) / 100;

/** one charge line worked out: VAT and gross */
export function chargeLine(x, std = 20) {
  const net = r2(x.chg),
    pct = vatPct(x.vc || 'T1', std),
    vat = r2((net * pct) / 100);
  return { ...x, kind: 'charge', net, pct, vat, gross: r2(net + vat), paid: 0 };
}
/** every line, charges and payments, oldest first. Payments are outside VAT (T9), their gross is the amount paid. */
export function ledgerLines(fin, pay, std = 20) {
  const C = (fin || []).map((x, i) => ({ ...chargeLine(x, std), i })),
    P = (pay || []).map((p, i) => ({
      kind: 'payment',
      i,
      date: p.date || '',
      ini: p.by || '',
      det: [p.kind, p.method].filter(Boolean).join(' · ') || 'Payment',
      net: 0,
      paid: r2(p.amt),
      vc: 'T9',
      pct: 0,
      vat: 0,
      gross: r2(p.amt),
      inv: p.ref || '',
    }));
  return [...C, ...P].sort(
    (a, b) =>
      String(a.date || '9').localeCompare(String(b.date || '9')) || (a.kind == 'payment') - (b.kind == 'payment')
  );
}
/** the totals AdminBase shows beside the lines. `val` is the contract value including VAT, used when there are no
    charge lines yet. */
export function ledgerTotals(fin, pay, { val = 0, std = 20, dep = 0, paidSoFar = null } = {}) {
  const C = (fin || []).filter((x) => +x.chg).map((x) => chargeLine(x, std)),
    /* the contract's Paid So Far when given (it can hold money paid before payments were listed) */
    paid = paidSoFar != null ? r2(paidSoFar) : r2((pay || []).reduce((a, p) => a + (+p.amt || 0), 0));
  let net, vat;
  if (C.length) {
    net = r2(C.reduce((a, x) => a + x.net, 0));
    vat = r2(C.reduce((a, x) => a + x.vat, 0));
  } else {
    vat = r2(val - val / (1 + std / 100));
    net = r2(val - vat);
  }
  const gross = r2(net + vat),
    excl = r2(C.filter((x) => x.xr).reduce((a, x) => a + x.gross, 0));
  return {
    fromLines: C.length > 0,
    net,
    vat,
    gross,
    paid,
    paidPct: gross ? Math.round((100 * paid) / gross) : 0,
    outstanding: r2(gross - paid),
    invoiced: r2(C.filter((x) => x.inv).reduce((a, x) => a + x.gross, 0)),
    depositDue: r2(Math.max(0, (+dep || 0) - paid)),
    excl,
    reported: r2(gross - excl),
  };
}
