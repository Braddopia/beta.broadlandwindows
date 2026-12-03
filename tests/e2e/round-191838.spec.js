// v19.18.38: pieces pick their board, the same name always has the same colour, and a plan with boards in different
// colours says so clearly. (v19.18.40: Saw Settings is a button again; printing never touches stock or clears the list.)
const { test, expect } = require('../helpers');

const SHEETS = [
  { id: 'B-a', label: 'MFC Board', L: 2440, W: 1220, T: 18, cIn: 'White', cOut: 'White', qty: 0 },
  { id: 'B-b', label: 'Oak Board', L: 2440, W: 1220, T: 18, cIn: 'Oak', cOut: 'Oak', qty: 0 },
];

test('(v19.18.40) both optimisers: Start Again, Saw Settings and Print; the saw settings in their own window, no stock tick', async ({
  app,
}) => {
  await app.role('staff');
  const tools = () =>
    app.run(() =>
      [...document.querySelectorAll('#main .head .tools button')]
        .filter((b) => !b.hidden)
        .map((b) => b.textContent.trim())
    );
  await app.go('cutting');
  expect(await tools()).toEqual(['Start Again', 'Saw Settings', 'Print Plan']);
  expect(await app.page.locator('#main .cut-set, #cut_take, #cut_opt_kerf').count()).toBe(0);
  await app.page.click('#cutSet');
  await expect(app.page.locator('#mbox h2')).toHaveText('Saw Settings');
  await app.page.fill('#f_kerf', '4');
  await app.page.click('#saveBtn');
  expect(await app.run(() => state.cut.kerf)).toBe(4);
  await app.go('bars');
  expect(await tools()).toEqual(['Start Again', 'Saw Settings', 'Print Cutting List']);
  expect(await app.page.locator('#main .cut-set, #bar_take, #bar_set_kerf').count()).toBe(0);
  await app.page.click('#barSet');
  await app.page.fill('#f_keep', '500');
  await app.page.click('#saveBtn');
  expect(await app.run(() => state.bars.keep)).toBe(1000);
  expect(app.errors).toEqual([]);
});

test('Panel Optimiser: the same name is always the same colour, whatever the capitals or spaces', async ({ app }) => {
  await app.role('staff');
  await app.run(() => {
    cutData().parts = [
      { label: 'SIDE OF HALL', L: 600, W: 300, qty: 1, turn: true },
      { label: 'Shelf', L: 500, W: 300, qty: 1, turn: true },
      { label: 'side of hall ', L: 400, W: 300, qty: 1, turn: true },
      { label: 'Back', L: 700, W: 300, qty: 1, turn: true },
    ];
  });
  await app.go('cutting');
  const h = await app.run(() =>
    [...document.querySelectorAll('#main .cut-r-parts .cut-dot')].map((d) => d.style.getPropertyValue('--h'))
  );
  expect(h[0]).toBe(h[2]);
  expect(new Set([h[0], h[1], h[3]]).size).toBe(3);
});

test('Panel Optimiser: a piece picks its board, and a plan with boards in different colours says so when printed', async ({
  app,
}) => {
  await app.role('staff');
  await app.run((S) => {
    const D = cutData();
    D.sheets = JSON.parse(JSON.stringify(S));
    D.parts = [
      { label: 'Door', L: 700, W: 400, qty: 2, turn: true, on: 'B-b' },
      { label: 'Carcass', L: 700, W: 500, qty: 2, turn: true, on: '' },
    ];
  }, SHEETS);
  await app.go('cutting');
  await expect(app.page.locator('#cut_parts_0_on')).toHaveValue('B-b');
  await expect(app.page.locator('#cut_parts_0_on option')).toHaveText([
    'Any board',
    'MFC Board · White / White',
    'Oak Board · Oak / Oak',
  ]);
  // the doors are only ever on the oak board
  const onOak = await app.run(() =>
    planOf(cutData())
      .boards.filter((b) => b.pieces.some((p) => p.label == 'Door'))
      .map((b) => b.sheet)
  );
  expect([...new Set(onOak)]).toEqual(['Oak Board']);
  // change a piece's board from the drop-down
  await app.page.selectOption('#cut_parts_1_on', 'B-a');
  expect(await app.run(() => state.cut.parts[1].on)).toBe('B-a');
  const [w] = await Promise.all([app.nextPopup(), app.page.click('#main >> text=Print Plan')]);
  await w.waitForLoadState();
  await expect(w.locator('.cbwarn')).toContainText('2 different colours');
  await expect(w.locator('.cbset').first()).toContainText('Colour Set');
  await expect(w.locator('table').first()).toContainText('Cut from');
  await expect(w.locator('table').first()).toContainText('Oak Board (Set B)');
  await w.close();
  expect(app.errors).toEqual([]);
});

test('(v19.18.40) printing only prints: no stock is taken, and the list stays on screen', async ({ app }) => {
  await app.role('staff');
  const p = await app.run(() => {
    const r = products().find((x) => x.stock >= 5);
    const D = cutData();
    D.sheets = [{ id: 'B-s', label: r.item, L: 2440, W: 1220, T: 18, cIn: '', cOut: '', qty: 0 }];
    D.parts = [{ label: 'Panel', L: 1000, W: 1000, qty: 3, turn: true, on: '' }];
    const b = products().find((r) => (state.cutProf || {})[r.pid] && r.stock >= 5);
    return { pid: r.pid, stock: r.stock, bpid: b.pid, bitem: b.item, bstock: b.stock };
  });
  await app.go('cutting');
  let [w] = await Promise.all([app.nextPopup(), app.page.click('#main >> text=Print Plan')]);
  await w.close();
  expect(await app.run((pid) => prod(pid).stock, p.pid)).toBe(p.stock);
  expect(await app.run(() => state.cut.parts[0].label)).toBe('Panel');
  await app.go('bars');
  await app.page.fill('#bar_p_0_code', p.bitem);
  await app.page.fill('#bar_c_0_0_len', '2400');
  await app.page.fill('#bar_c_0_0_qty', '2');
  [w] = await Promise.all([app.nextPopup(), app.page.click('#main >> text=Print Cutting List')]);
  await w.close();
  expect(await app.run((pid) => prod(pid).stock, p.bpid)).toBe(p.bstock);
  expect(app.errors).toEqual([]);
});
