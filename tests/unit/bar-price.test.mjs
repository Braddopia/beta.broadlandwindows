// (v19.18.70) aluminium in metres is priced by the full bar: a shorter length costs its share of the bar's price.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barPriced, barShare, longestOf, metresOf, shareCosts } from '../../src/domain/bar-price.js';

test('lengths read as metres, and a length is its share of the full bar', () => {
  assert.equal(metresOf('6.5M'), 6.5);
  assert.equal(metresOf('6500mm'), 6.5);
  assert.equal(metresOf('EA'), 0);
  assert.equal(barShare('3M', '6M'), 0.5);
  assert.equal(barShare('6M', '6M'), 1);
  assert.equal(barShare('3M', ''), 1);
  assert.equal(longestOf([{ length: '4M' }, { length: '6.5M' }, { length: '-' }]), 6.5);
  assert.equal(barPriced('Meters (M)', 'Aluminium'), true);
  assert.equal(barPriced('Meters (M)', 'PVC'), false);
  assert.equal(barPriced('Each', 'Aluminium'), false);
});

test('shorter lengths that carried the full bar cost get their share; done once', () => {
  const M = 'Meters (M)';
  const items = [
    { pid: '1', item: 'ETC452', unit: M, length: '6.5M', cost: 121.19 },
    { pid: '2', item: 'ETC452', unit: M, length: '3M', cost: 121.19 },
    { pid: '2', item: 'ETC452', unit: M, length: '3M', cost: 121.19, type: 'add' },
    { pid: '3', item: 'ETC452', unit: M, length: '4M', cost: 50 },
    { pid: '4', item: 'H1', unit: 'Each', length: '', cost: 9 },
  ];
  const n = shareCosts(items, (pid) => (pid == '4' ? '' : 'Aluminium'));
  assert.equal(n, 4);
  assert.equal(items[0].cost, 121.19);
  assert.equal(items[1].cost, 55.93);
  assert.equal(items[2].cost, 55.93);
  // priced on its own already: kept
  assert.equal(items[3].cost, 50);
  assert.equal(items[1].fullLen, 6.5);
  assert.equal(items[4].fullLen, undefined);
  assert.equal(
    shareCosts(items, () => 'Aluminium'),
    0
  );
  assert.equal(items[1].cost, 55.93);
});
