// v19.18.38: the optimisers: Start Again and Print only (like Job Stock Tags), the settings on the page, printing takes
// the stock used (tick, on), the Panel Optimiser clears after printing or 10 minutes, pieces pick their board, the
// same name always has the same colour, and a plan with boards in different colours says so clearly.
const { test, expect } = require('../helpers');

const SHEETS = [
  { id: 'B-a', label: 'MFC Board', L: 2440, W: 1220, T: 18, cIn: 'White', cOut: 'White', qty: 0 },
  { id: 'B-b', label: 'Oak Board', L: 2440, W: 1220, T: 18, cIn: 'Oak', cOut: 'Oak', qty: 0 },
];

test('Panel Optimiser: Start Again and Print Plan only, the settings on the page with the take-from-stock tick on', async ({
  app,
}) => {
  await app.role('staff');
  await app.go('cutting');
  const shown = await app.run(() =>
    [...document.querySelectorAll('#main .head .tools button')]
      .filter((b) => !b.hidden)
      .map((b) => b.textContent.trim())
  );
  expect(shown).toEqual(['Start Again', 'Print Plan']);
  await expect(app.page.locator('#main .cut-set h2')).toContainText('Cutting Settings');
  await expect(app.page.locator('#cut_opt_kerf')).toBeVisible();
  await expect(app.page.locator('#cut_take')).toBeChecked();
  await app.page.fill('#cut_opt_kerf', '4');
  expect(await app.run(() => state.cut.kerf)).toBe(4);
  await app.page.click('#cut_take');
  expect(await app.run(() => state.cut.take)).toBe(false);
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
  await app.run(() => (state.cut.take = false));
  const [w] = await Promise.all([app.nextPopup(), app.page.click('#main >> text=Print Plan')]);
  await w.waitForLoadState();
  await expect(w.locator('.cbwarn')).toContainText('2 different colours');
  await expect(w.locator('.cbset').first()).toContainText('Colour Set');
  await expect(w.locator('table').first()).toContainText('Cut from');
  await expect(w.locator('table').first()).toContainText('Oak Board (Set B)');
  await w.close();
  expect(app.errors).toEqual([]);
});

test('Panel Optimiser: printing takes the boards off stock and clears the list; 10 minutes untouched clears it too', async ({
  app,
}) => {
  await app.role('staff');
  const p = await app.run(() => {
    const r = products().find((x) => x.stock >= 5);
    const D = cutData();
    D.sheets = [{ id: 'B-s', label: r.item, L: 2440, W: 1220, T: 18, cIn: '', cOut: '', qty: 0 }];
    D.parts = [{ label: 'Panel', L: 1000, W: 1000, qty: 3, turn: true, on: '' }];
    D.jobNo = '1023421';
    return { pid: r.pid, stock: r.stock };
  });
  await app.go('cutting');
  const used = await app.run(() => planOf(cutData()).stats.boards);
  expect(used).toBeGreaterThan(0);
  const [w] = await Promise.all([app.nextPopup(), app.page.click('#main >> text=Print Plan')]);
  await w.close();
  expect(await app.run((pid) => prod(pid).stock, p.pid)).toBe(p.stock - used);
  await expect(app.page.locator('#toast')).toContainText('Taken off stock');
  // the list is clear for the next one; the settings stay
  expect(await app.run(() => [state.cut.parts.length, state.cut.jobNo || '', state.cut.take])).toEqual([1, '', true]);
  await expect(app.page.locator('#cut_parts_0_L')).toHaveValue('');
  // 10 minutes with nothing typed: cleared
  await app.run(() => {
    state.cut.parts[0].label = 'Left Over';
    state.cut.touched = Date.now() - 11 * 60 * 1000;
    cutIdle();
  });
  expect(await app.run(() => state.cut.parts[0].label)).toBe('Piece 1');
  expect(app.errors).toEqual([]);
});

test('Cutting Optimiser: the same list printed twice is only taken off stock once; unticked takes nothing', async ({
  app,
}) => {
  const page = app.page;
  await app.role('staff');
  const p = await app.run(() => {
    const r = products().find((r) => (state.cutProf || {})[r.pid] && r.stock >= 5);
    return { pid: r.pid, item: r.item, stock: r.stock };
  });
  await app.go('bars');
  await expect(page.locator('#bar_take')).toBeChecked();
  await page.fill('#bar_p_0_code', p.item);
  await page.fill('#bar_c_0_0_len', '2400');
  await page.fill('#bar_c_0_0_qty', '2');
  for (let i = 0; i < 2; i++) {
    const [w] = await Promise.all([app.nextPopup(), page.click('#main >> text=Print Cutting List')]);
    await w.close();
  }
  const after = await app.run((pid) => prod(pid).stock, p.pid);
  expect(after).toBeLessThan(p.stock);
  await expect(page.locator('#toast')).toContainText('already taken off stock');
  // a new list, unticked: nothing taken
  await page.fill('#bar_c_0_0_qty', '3');
  await page.click('#bar_take');
  const [w] = await Promise.all([app.nextPopup(), page.click('#main >> text=Print Cutting List')]);
  await w.close();
  expect(await app.run((pid) => prod(pid).stock, p.pid)).toBe(after);
  expect(app.errors).toEqual([]);
});
