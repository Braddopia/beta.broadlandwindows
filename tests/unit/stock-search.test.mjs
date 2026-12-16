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
const match = (r, q) => stockMatch(r, q, Object.values(r).join(' '));

test('a search splits into words for anywhere and colour words for each side', () => {
  const q = (s) => parseStockQuery(s);
  assert.deepEqual(q('85mm cill white (wp) inside grey(kl005) outside'), {
    any: ['85mm', 'cill'],
    in: ['white', 'wp'],
    out: ['grey', 'kl005'],
  });
  assert.deepEqual(q('cill inside white outside kl005'), { any: ['cill'], in: ['white'], out: ['kl005'] });
  assert.deepEqual(q('cill ext 7021m and int white'), { any: ['cill'], in: ['white'], out: ['7021m'] });
  assert.deepEqual(q(''), { any: [], in: [], out: [] });
});

test('a colour answers to its code, short name, colour name, alias and RAL', () => {
  const t = colourText('KL005 (RAL 7016M)');
  for (const w of ['kl005', 'anthracite', 'grey', '7016', '7016m']) assert.ok(t.includes(w), w);
  assert.ok(colourText('(WP) KL009 (SA018E)').includes('white'));
  assert.ok(colourText('RAL 7021M').includes('7021m'));
  assert.equal(colourText('-'), '');
  assert.equal(colourText(undefined), '');
});

test('the owner’s example finds the right bar and not the one with the colours the other way round', () => {
  const q = '85mm cill white (wp) inside grey(kl005) outside';
  assert.equal(match(cill, q), true);
  assert.equal(match(flipped, q), false);
  assert.equal(match(flipped, '85mm cill white grey'), true); // without sides, both have both colours
  assert.equal(match(cill, '6500mm r13'), true); // sizes both ways, Sub Area
  assert.equal(match(cill, '0031'), true);
  assert.equal(match(cill, 'cill black'), false);
  assert.equal(match(cill, 'gray anthracite'), true);
  assert.equal(match(cill, 'cills'), true); // plurals
  assert.equal(match(cill, ''), true);
});
