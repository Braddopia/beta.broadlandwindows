// data/merge: two windows saving the same data (v19.18.32). Nothing made in either is lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeGone, mergeList, mergeState } from '../../src/data/merge.js';

const rec = (id, at, more = {}) => ({ id, ...more, _meta: { createdAt: at, updatedAt: at } });
const ids = (L) => L.map((r) => r.id);

test('a service call made in the other window (an older version still open) is kept', () => {
  assert.deepEqual(ids(mergeList([rec('S1', 500), rec('S2', 1500)], [rec('S1', 500)])), ['S1', 'S2']);
});

test('a call made in this window is kept too, and changes to different calls in each window both survive', () => {
  const saved = [rec('S1', 1200, { st: 'theirs' }), rec('S2', 500)],
    mine = [rec('S3', 1300), rec('S1', 500), rec('S2', 1400, { st: 'mine' })];
  const m = mergeList(saved, mine);
  assert.deepEqual(ids(m), ['S3', 'S1', 'S2']);
  assert.equal(m.find((r) => r.id == 'S1').st, 'theirs');
  assert.equal(m.find((r) => r.id == 'S2').st, 'mine');
});

test('the same record changed in both: the later change wins, a tie keeps this window', () => {
  assert.equal(mergeList([rec('S1', 1500, { v: 'a' })], [rec('S1', 1600, { v: 'b' })])[0].v, 'b');
  assert.equal(mergeList([rec('S1', 1700, { v: 'a' })], [rec('S1', 1600, { v: 'b' })])[0].v, 'a');
  assert.equal(mergeList([rec('S1', 1600, { v: 'a' })], [rec('S1', 1600, { v: 'b' })])[0].v, 'b');
});

test('deletes: only a record a window actually deleted stays gone', () => {
  /* this window deleted S1 */
  assert.deepEqual(ids(mergeList([rec('S1', 5), rec('S2', 5)], [rec('S2', 5)], {}, { S1: 9 })), ['S2']);
  /* the other window deleted S2 */
  assert.deepEqual(ids(mergeList([rec('S1', 5)], [rec('S1', 5), rec('S2', 5)], { S2: 9 }, {})), ['S1']);
  /* nobody recorded deleting it: when in doubt, keep */
  assert.deepEqual(ids(mergeList([rec('S1', 5)], [rec('S2', 5)])), ['S2', 'S1']);
});

test('deletion lists join, and entries over 60 days old are dropped', () => {
  const now = 100 * 864e5;
  assert.deepEqual(mergeGone({ calls: { A: now - 864e5 } }, { calls: { B: now - 90 * 864e5 }, leads: { C: now } }, now), {
    calls: { A: now - 864e5 },
    leads: { C: now },
  });
});

test('whole data: record lists merge, settings keep this window, keys only on disk are kept', () => {
  const saved = { calls: [rec('S1', 1500)], items: [], theme: 'dark', newKey: 1 },
    mine = { calls: [rec('S2', 1600)], items: [], theme: 'light' };
  const { data, theirs } = mergeState(saved, mine);
  assert.deepEqual(ids(data.calls), ['S2', 'S1']);
  assert.equal(data.theme, 'light');
  assert.equal(data.newKey, 1);
  assert.equal(theirs, 1);
});

test('(v19.18.58) a record changed after it was deleted elsewhere (put back with Undo) is kept', () => {
  /* the other window deleted S1 at 9; this window put it back at 20 */
  assert.deepEqual(ids(mergeList([rec('S2', 5)], [rec('S1', 20), rec('S2', 5)], { S1: 9 }, {})), ['S1', 'S2']);
  /* and the other way round */
  assert.deepEqual(ids(mergeList([rec('S1', 20), rec('S2', 5)], [rec('S2', 5)], {}, { S1: 9 })), ['S1', 'S2']);
});
