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

test('three suppliers fill one page, the fullest one double width; nobody is dropped', () => {
  const [p, ...more] = boardPages([panel('A', 6), panel('B', 12), panel('C', 8)]);
  assert.equal(more.length, 0);
  assert.deepEqual(
    p.panels.map((x) => x.cols),
    [1, 2, 1]
  );
  assert.equal(p.rows, 8);
});

test('more suppliers than fit go on another page, and a very long list gets more rows', () => {
  const pages = boardPages(['A', 'B', 'C', 'D', 'E'].map((n) => panel(n, 3)));
  assert.deepEqual(
    pages.map((p) => p.panels.length),
    [4, 1]
  );
  assert.equal(pages[1].panels[0].cols, 4);
  assert.equal(boardPages([panel('Long', 39)])[0].rows, 10);
  assert.deepEqual(
    boardPages([panel('A', 4), panel('B', 4)])[0].panels.map((x) => x.cols),
    [2, 2]
  );
});

test('a few cards sit side by side only as far as they fill the page down', () => {
  const one = boardPages([panel('A', 8)])[0];
  assert.deepEqual([one.panels[0].cols, one.panels[0].across, one.rows], [4, 2, 4]);
  assert.equal(boardPages([panel('A', 0)])[0].panels[0].across, 1);
});

test('every brand colour stays readable, light ones too', () => {
  for (const c of ['#ffd002', '#3182ba', '#a2093a', '#ffffff', '#000000']) {
    const k = boardColours(c);
    assert.ok(contrast(k.dark, k.tint) >= 4.5, c);
    assert.ok(contrast(k.ink, c) >= 3, c);
  }
});
