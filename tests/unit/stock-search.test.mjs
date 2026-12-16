// (v19.18.81) searching stock the way the office talks: sizes, codes, colour names, and which side each colour is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colourText, parseStockQuery, stockMatch } from '../../src/domain/stock-search.js';

const cill = {
  pid: '0031',
  item: 'ETC123',
  desc: '85MM CILL',
  length: '6.5M',
  cInName: '(WP) KL009 (SA018E)',
  cOutName: 'KL005 (RAL 7016M)',
  area: 'Red Container',
  location: 'R13',
};
const flipped = { ...cill, pid: '0032', cInName: cill.cOutName, cOutName: cill.cInName };

test('a search splits into words for anywhere and colour words for each side', () => {
  assert.deepEqual(parseStockQuery('85mm cill white (wp) inside grey(kl005) outside'), {
    any: ['85mm', 'cill'],
    in: ['white', 'wp'],
    out: ['grey', 'kl005'],
  });
  assert.deepEqual(parseStockQuery('cill inside white outside kl005'), {
    any: ['cill'],
    in: ['white'],
    out: ['kl005'],
  });
});

test('a colour answers to its code, short name, colour name, alias and RAL', () => {
  const t = colourText('KL005 (RAL 7016M)');
  for (const w of ['kl005', 'anthracite', 'grey', '7016', '7016m']) assert.ok(t.includes(w), w);
  assert.ok(colourText('(WP) KL009 (SA018E)').includes('white'));
  assert.ok(colourText('RAL 7021M').includes('7021m'));
});

test('the owner’s example finds the right bar and not the one with the colours the other way round', () => {
  const q = '85mm cill white (wp) inside grey(kl005) outside';
  assert.equal(stockMatch(cill, q), true);
  assert.equal(stockMatch(flipped, q), false);
  // without sides, both have both colours
  assert.equal(stockMatch(flipped, '85mm cill white grey'), true);
  // sizes both ways, Sub Area, Stock ID
  assert.equal(stockMatch(cill, '6500mm r13'), true);
  assert.equal(stockMatch(cill, '0031'), true);
  assert.equal(stockMatch(cill, 'cill black'), false);
  assert.equal(stockMatch(cill, 'gray anthracite'), true);
});
