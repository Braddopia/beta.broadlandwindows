// the Supplier Contact Board: cards, panels and pages (sample names only)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardColours, boardPages, boardPanel, contrast } from '../../src/domain/supplier-board.js';

const P = (n, o = {}) => ({ role: 'Technical', name: 'Person ' + n, tel: '', email: '', ...o });
const panel = (name, n) =>
  boardPanel(
    { name },
    Array.from({ length: n + 1 }, (_, i) => P(i)),
    '',
    '#034ea2'
  );

test('the first person shown is Contact First, the second contact leads the cards, and Leave Off is left off', () => {
  const b = boardPanel(
    { name: 'Example Ltd', cat: 'Glass', boardName: 'Example' },
    [P(1, { board: 'Leave Off' }), P(2, { job: 'Orders' }), P(3, { role: 'Other' }), P(4, { board: 'Contact Second' })],
    '01632 960 001',
    '#034ea2'
  );
  assert.equal(b.name, 'Example');
  assert.equal(b.sub, 'Glass');
  assert.equal(b.first.name, 'Person 2');
  assert.equal(b.first.job, 'Orders');
  assert.deepEqual(
    b.cards.map((c) => [c.name, c.job, c.second]),
    [
      ['Person 4', 'Technical', true],
      ['Person 3', '', false],
    ]
  );
});

const shape = (pages) => pages.map((p) => p.shelves.map((g) => g.panels.map((x) => x.name + x.cols)));

test('three big suppliers fill one page side by side, the fullest one double width', () => {
  const pages = boardPages([panel('A', 6), panel('B', 12), panel('C', 8)]);
  assert.deepEqual(shape(pages), [[['A1', 'B2', 'C1']]]);
  assert.equal(pages[0].shelves[0].rows, 8);
});

test('small suppliers sit in shelves and are enlarged to fill the page', () => {
  const [p, ...more] = boardPages(['A', 'B', 'C', 'D', 'E', 'F'].map((n) => panel(n, 2)));
  assert.equal(more.length, 0);
  assert.equal(p.shelves.length, 2);
  assert.ok(p.zoom > 1);
});

test('nobody is dropped, the order is kept and every page has room for its cards, whatever is ticked', () => {
  const mixes = [
    [0],
    [1],
    [8],
    [39],
    [0, 0],
    [4, 4],
    [2, 0, 5],
    [12, 3, 9, 1, 0, 6],
    Array(17).fill(1),
    Array(9).fill(7),
  ];
  for (const mix of mixes) {
    const L = mix.map((n, i) => panel('S' + i + '-', n)),
      pages = boardPages(L),
      out = pages.flatMap((p) => p.shelves.flatMap((g) => g.panels));
    assert.deepEqual(
      out.map((p) => p.name),
      L.map((p) => p.name),
      String(mix)
    );
    pages.forEach((p) => {
      p.shelves.forEach((g) => g.panels.forEach((x) => assert.ok(x.across * g.rows >= x.cards.length, String(mix))));
      if (p.shelves.some((g) => g.rows)) assert.ok(p.card >= 19.4, String(mix));
    });
  }
});

test('suppliers are spread evenly when they need more than one page', () => {
  const pages = boardPages(Array.from({ length: 5 }, (_, i) => panel('S' + i, 8)));
  assert.deepEqual(
    pages.map((p) => p.shelves.flatMap((g) => g.panels).length),
    [3, 2]
  );
});

test('every brand colour stays readable, light ones too', () => {
  for (const c of ['#ffd002', '#3182ba', '#a2093a', '#ffffff', '#000000']) {
    const k = boardColours(c);
    assert.ok(contrast(k.dark, k.tint) >= 4.5, c);
    assert.ok(contrast(k.ink, c) >= 3, c);
  }
});
