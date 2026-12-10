// data/changes (v19.18.58, production plan step 1): what changed since the last save, record by record.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { noteSeen, startTracking, stopTracking, takeChanges } from '../../src/data/changes.js';

const T = { who: 'Sample User', now: 5000 };
let data;
beforeEach(() => {
  data = {
    _rev: 3,
    leads: [
      { id: 'L1', name: 'Alpha', _meta: { createdAt: 1, updatedAt: 1, version: 1 } },
      { id: 'L2', name: 'Beta' },
    ],
    items: [{ uid: 'u1', pid: '0001', stock: 4 }],
    dash: { a: 1 },
  };
  startTracking(data);
});

test('nothing changed: no changes, and bookkeeping (_rev, _saved) never counts', () => {
  data._rev = 4;
  data._saved = 99;
  assert.deepEqual(takeChanges(data, T), []);
});

test('a record changed in place without the repository is stamped and sent with the version it was made on', () => {
  data.leads[0].name = 'Alpha 2';
  const c = takeChanges(data, T);
  assert.deepEqual(
    c.map((x) => [x.collection, x.id, x.op, x.baseVersion]),
    [['leads', 'L1', 'put', 1]]
  );
  assert.deepEqual(data.leads[0]._meta, { createdAt: 1, updatedAt: 5000, updatedBy: 'Sample User', version: 2 });
  assert.deepEqual(takeChanges(data, T), [], 'already taken');
});

test('a record the repository already stamped is not stamped twice', () => {
  data.leads[0].name = 'Alpha 3';
  data.leads[0]._meta = { ...data.leads[0]._meta, version: 2, updatedAt: 4000 };
  takeChanges(data, T);
  assert.equal(data.leads[0]._meta.version, 2);
  assert.equal(data.leads[0]._meta.updatedAt, 4000);
});

test('a new record without _meta gets one; a stock line counts as a record by its uid', () => {
  data.items.unshift({ uid: 'u2', pid: '0002', stock: 1 });
  const c = takeChanges(data, T);
  assert.deepEqual(
    c.map((x) => [x.collection, x.id, x.op, x.baseVersion]),
    [['items', 'u2', 'put', 0]]
  );
  assert.equal(data.items[0]._meta.createdBy, 'Sample User');
  assert.equal(data.items[0]._meta.version, 1);
});

test('a record filtered out of its list is a delete, noted in _deleted so a merge does not bring it back', () => {
  data.leads = data.leads.filter((l) => l.id != 'L2');
  const c = takeChanges(data, T);
  assert.deepEqual(c, [{ collection: 'leads', id: 'L2', op: 'delete', baseVersion: 0 }]);
  assert.deepEqual(data._deleted, { leads: { L2: 5000 } });
});

test('a list emptied altogether deletes every record in it', () => {
  data.items = [];
  assert.deepEqual(takeChanges(data, T), [{ collection: 'items', id: 'u1', op: 'delete', baseVersion: 0 }]);
});

test('settings and other values are sent whole when they change', () => {
  data.dash.a = 2;
  data.stockLists = { groups: ['Profiles'] };
  assert.deepEqual(takeChanges(data, T), [
    { key: 'dash', op: 'set', data: { a: 2 } },
    { key: 'stockLists', op: 'set', data: { groups: ['Profiles'] } },
  ]);
});

test('noteSeen takes another copy as seen (another window, a restore): its records are not this window’s changes', () => {
  const other = structuredClone(data);
  other.leads.push({ id: 'L3', name: 'Gamma' });
  noteSeen(other);
  assert.deepEqual(takeChanges(other, T), []);
});

test('nothing is tracked before startTracking or after stopTracking', () => {
  stopTracking();
  data.leads[0].name = 'Changed';
  assert.deepEqual(takeChanges(data, T), []);
  assert.equal(data.leads[0]._meta.version, 1);
});

test('a record put back after a delete (Undo) is no longer deleted and is stamped as changed now', () => {
  const L2 = data.leads[1];
  data.leads = data.leads.filter((l) => l !== L2);
  takeChanges(data, T);
  data.leads.push(L2);
  const c = takeChanges(data, { ...T, now: 6000 });
  assert.deepEqual(
    c.map((x) => [x.id, x.op]),
    [['L2', 'put']]
  );
  assert.deepEqual(data._deleted.leads, {});
  assert.equal(L2._meta.updatedAt, 6000);
});
