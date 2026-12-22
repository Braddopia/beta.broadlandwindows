// Half days (H1 morning, H2 afternoon) and booking clashes.
import { test, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { replaceState } from '../../src/data/state.js';
import { HC, absCode, bookedDays, holClash, holLen, yearCounts } from '../../src/domain/holidays.js';

beforeEach(() => mock.timers.enable({ apis: ['Date'], now: new Date('2026-11-18T10:00:00') }));
afterEach(() => mock.timers.reset());
const S = { id: 'U1', name: 'Sample Person', allow: 25 };
const st = (hols) => replaceState({ staff: [S], hols, abs: {}, shut: {}, contracts: [] });
const H = (o) => ({ id: 'H' + Math.random(), sid: 'U1', status: 'Approved', paid: true, ...o });

test('a half day shows as H1 (morning) or H2 (afternoon) and counts half a day', () => {
  st([
    H({ from: '2026-12-08', to: '2026-12-08', days: 0.5, half: 'am' }),
    H({ from: '2026-12-09', to: '2026-12-09', days: 0.5, half: 'pm' }),
  ]);
  assert.equal(absCode(S, '2026-12-08'), 'H1');
  assert.equal(absCode(S, '2026-12-09'), 'H2');
  st([]);
  const none = bookedDays(S, 2026);
  st([H({ from: '2026-12-08', to: '2026-12-08', days: 0.5, half: 'am' })]);
  assert.equal(bookedDays(S, 2026) - none, 0.5);
});
test('a morning and an afternoon on the same day make a whole day', () => {
  st([
    H({ from: '2026-12-08', to: '2026-12-08', days: 0.5, half: 'am' }),
    H({ from: '2026-12-08', to: '2026-12-08', days: 0.5, half: 'pm' }),
  ]);
  assert.equal(absCode(S, '2026-12-08'), 'H');
});
test('waiting for approval shows P; unpaid shows U', () => {
  st([H({ from: '2026-12-08', to: '2026-12-08', days: 0.5, half: 'am', status: 'Pending' })]);
  assert.equal(absCode(S, '2026-12-08'), 'P');
  st([H({ from: '2026-12-08', to: '2026-12-08', days: 0.5, half: 'am', paid: false })]);
  assert.equal(absCode(S, '2026-12-08'), 'U');
});
test('a booking cannot cover days already booked, but the other half of a half day can be booked', () => {
  st([
    H({ id: 'A', from: '2026-12-01', to: '2026-12-03', days: 3 }),
    H({ id: 'B', from: '2026-12-08', to: '2026-12-08', days: 0.5, half: 'am' }),
  ]);
  assert.equal(holClash('U1', '2026-12-03', '2026-12-04', '').id, 'A');
  assert.equal(holClash('U1', '2026-12-04', '2026-12-05', ''), null);
  assert.equal(holClash('U1', '2026-12-08', '2026-12-08', 'pm'), null);
  assert.equal(holClash('U1', '2026-12-08', '2026-12-08', 'am').id, 'B');
  assert.equal(holClash('U1', '2026-12-08', '2026-12-08', '').id, 'B');
  assert.equal(holClash('U1', '2026-12-01', '2026-12-01', '', 'A'), null);
});
test('turned-down requests do not block the days', () => {
  st([H({ from: '2026-12-01', to: '2026-12-03', days: 3, status: 'Rejected' })]);
  assert.equal(holClash('U1', '2026-12-02', '2026-12-02', ''), null);
});
test('how long a booking is, in words', () => {
  assert.equal(holLen({ days: 2 }), '2 days');
  assert.equal(holLen({ days: 1 }), '1 day');
  assert.equal(holLen({ days: 0.5, half: 'pm' }), 'Half day (afternoon)');
});
test('a whole year counted at once gives the same codes as asking day by day', () => {
  const O = { id: 'U2', name: 'Other Person' };
  const hols = [
    H({ from: '2026-03-02', to: '2026-03-06', days: 5 }),
    H({ from: '2026-04-14', to: '2026-04-14', days: 0.5, half: 'am' }),
    H({ from: '2026-04-14', to: '2026-04-14', days: 0.5, half: 'pm', status: 'Pending' }),
    H({ from: '2026-05-11', to: '2026-05-12', days: 2, paid: false }),
    H({ from: '2026-06-01', to: '2026-06-05', days: 5, status: 'Rejected' }),
    H({ from: '2026-07-01', to: '2026-07-03', days: 3, sid: 'U2' }),
  ];
  replaceState({ staff: [S, O], hols, abs: { U1: { '2026-08-03': 'S' } }, shut: {}, contracts: [] });
  for (const P of [S, O]) {
    const byDay = {};
    for (let d = new Date(2026, 0, 1); d.getFullYear() == 2026; d.setDate(d.getDate() + 1)) {
      const k =
        d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const c = absCode(P, k);
      if (c && HC[c]) byDay[c] = (byDay[c] || 0) + 1;
    }
    assert.deepEqual(yearCounts(P, 2026), byDay);
  }
});
