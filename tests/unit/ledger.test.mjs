// domain/ledger: a contract's finance lines (v19.18.23).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargeLine, ledgerLines, ledgerTotals, vatPct } from '../../src/domain/ledger.js';

test('VAT codes: T1 is the standard rate, T5 reduced, T0 / T2 / T9 none', () => {
  assert.deepEqual(
    ['T1', 'T5', 'T0', 'T2', 'T9'].map((c) => vatPct(c, 20)),
    [20, 5, 0, 0, 0]
  );
  assert.deepEqual(chargeLine({ chg: 0.83, vc: 'T1' }), {
    chg: 0.83,
    vc: 'T1',
    kind: 'charge',
    net: 0.83,
    pct: 20,
    vat: 0.17,
    gross: 1,
    paid: 0,
  });
});

test('totals from charge lines: net, VAT, gross, paid, outstanding, invoiced, reported', () => {
  const fin = [
    { date: '2026-01-02', chg: 1000, vc: 'T1', inv: '119531' },
    { date: '2026-01-03', chg: 200, vc: 'T0', xr: true },
  ];
  const T = ledgerTotals(fin, [{ amt: 400 }]);
  assert.deepEqual(
    [T.fromLines, T.net, T.vat, T.gross, T.paid, T.paidPct, T.outstanding, T.invoiced, T.excl, T.reported],
    [true, 1200, 200, 1400, 400, 29, 1000, 1200, 200, 1200]
  );
});

test('no charge lines: the totals come from the contract value; Paid So Far wins when given', () => {
  const T = ledgerTotals([], [{ amt: 100 }], { val: 1200, std: 20, dep: 300, paidSoFar: 250 });
  assert.deepEqual([T.fromLines, T.net, T.vat, T.gross, T.paid, T.depositDue], [false, 1000, 200, 1200, 250, 50]);
});

test('lines come oldest first, a charge before a payment on the same day', () => {
  const L = ledgerLines(
    [{ date: '2026-02-01', chg: 10 }],
    [
      { amt: 5, date: '2026-02-01' },
      { amt: 1, date: '2026-01-01' },
    ]
  );
  assert.deepEqual(
    L.map((x) => [x.kind, x.date]),
    [
      ['payment', '2026-01-01'],
      ['charge', '2026-02-01'],
      ['payment', '2026-02-01'],
    ]
  );
});
