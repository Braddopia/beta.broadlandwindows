// v19.18.26: the owner's Inventory list. Count sheets (one blank sheet that fills one A4 page, Stock ID and Unit on
// each line); Movements show In / Out in colour with the stock before -> after; Location and Area in their own
// columns; the item code uses the site's own list; the supplier's discount works out our cost and is kept on the
// supplier; product notes save as you type; Remove starts empty with its unit shown; a request keeps the product's
// colours and can ask for a paint charge; the stock take shows unit, in stock, cost and value; Apply with nothing
// counted says so; a redraw on the same page does not replay the page's entrance.
const { test, expect } = require('../helpers');

test('count sheets: one blank sheet by default that fills one A4 page, with Stock ID and Unit on each line', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  await app.call('takePrint');
  await expect(app.page.locator('#tkN')).toHaveValue('1');
  await expect(app.page.locator('#tkB')).toHaveValue('0');
  await app.page.selectOption('#tkA', { index: 1 });
  const [w] = await Promise.all([app.nextPopup(), app.call('takePrintRun')]);
  await w.waitForLoadState();
  const s = w.locator('section');
  await expect(s).toHaveCount(2);
  await expect(s.last().locator('tbody tr')).toHaveCount(27);
  await expect(s.first().locator('thead th').first()).toHaveText('Stock ID');
  const pdf = await w.pdf({ format: 'A4', preferCSSPageSize: true });
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length).toBe(2);
});

test('Movements: In green with +, Out red with -, the stock before -> after; Products has a Location column', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  // (v19.18.68) Location and Sub Area columns
  await expect(app.page.locator('#main .t-inv thead th.i-loc')).toHaveText(/Location/);
  await expect(app.page.locator('#main .t-inv thead th.i-area')).toHaveText(/Sub Area/);
  await app.run(() => setUI('inv.v', 'moves'));
  const add = app.page.locator('#main .t-mov tr.m-in').first();
  await expect(add.locator('.m-pill.in')).toHaveText(/^In \+\d+/);
  await expect(add.locator('.m-ba')).toHaveText(/^\d+→\d+$/);
  await expect(app.page.locator('#main .t-mov tr.m-out .m-pill.out').first()).toHaveText(/^Out −\d+/);
  /* the rows are not played in again on a redraw of the same page (that was the flash) */
  expect(await app.run(() => getComputedStyle(document.querySelector('#main .t-mov tbody tr')).animationName)).toBe(
    'none'
  );
});

test('item window: own list of codes, our cost from the supplier discount (kept on the supplier), notes save as you type', async ({
  app,
}) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  await app.call('stockForm', 'add');
  await expect(p.locator('#f_item')).toHaveAttribute('data-combo', 'stockCodes');
  await expect(p.locator('#f_item')).not.toHaveAttribute('list', /.+/);
  await expect(p.locator('#f_cInName')).toHaveAttribute('autocomplete', 'off');
  await app.closeAll();
  await app.call('itemWindow', 'edit', '0002');
  /* (v19.18.37) the discount is a drop-down of the supplier's discounts; a special % is typed and kept on the product */
  await p.click('#f_disc');
  await p.locator('#pkpop .pk-s input').fill('10');
  await p.locator('#pkpop .pk-s input').press('Enter');
  await expect(p.locator('#f_disc')).toHaveValue('10');
  await p.fill('#f_listCost', '20');
  await expect(p.locator('#f_netCost')).toHaveValue('£18.00');
  await p.fill('#f_notes', 'Keep off the floor');
  await expect(p.locator('#ieNoteSt')).toHaveText('Saved', { timeout: 3000 });
  expect(await app.run(() => prod('0002').notes)).toBe('Keep off the floor');
  await p.click('#mbox [data-act=ieSave]');
  expect(await app.run(() => [prod('0002').cost, prod('0002').listCost])).toEqual([18, 20]);
  expect(await app.run(() => prod('0002').discSpecial)).toBe(10);
});

test('Remove starts empty with its unit; a request keeps the colours and can ask for a paint charge', async ({
  app,
}) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'remove', '0006');
  await expect(p.locator('#f_qty')).toHaveValue('');
  // (v19.18.62, the owner's request) a product in metres is counted in bars: no M in the quantity box
  await expect(p.locator('.ie-sfx:has(#f_qty) > span')).toHaveText('');
  await app.closeAll();
  await app.call('stockForm', 'request', '0002');
  await expect(p.locator('#f_cInName')).toHaveAttribute('readonly', '');
  await p.check('#f_paint');
  await p.fill('#f_qty', '2');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('sent for approval');
  expect(await app.run(() => state.items.find((r) => r.pid == '0002' && r.type == 'request').paint)).toBe('Yes');
});

test('stock take: unit, in stock, cost and value before and after, the value difference coloured; Apply with nothing counted says so', async ({
  app,
}) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'take'));
  await p.click('text=Start Stock Take');
  await p.click('#mbox >> text=Save');
  await app.call('takeApply');
  await expect(p.locator('#toast')).toContainText('Nothing has been counted yet');
  await expect(p.locator('#modal')).not.toHaveClass(/open/);
  const row = p.locator('#main .tk-t tbody tr').first();
  await row.locator('input.cnt').fill('0');
  await row.locator('input.cnt').press('Enter');
  const r = p.locator('#main .tk-t tbody tr').first();
  await expect(r.locator('td.tk-m').last()).toHaveClass(/tk-dn/);
  await expect(r.locator('td.tk-m').last()).toHaveText(/^−£/);
  /* the count is the last cell, with who counted it just before */
  expect(
    await r.evaluate((e) => [e.lastElementChild.className, e.lastElementChild.previousElementSibling.className])
  ).toEqual(['tk-in', 'c-sm muted tk-by']);
});

test('an administrator saving a product without touching its cost keeps the cost (no discount applied unasked)', async ({
  app,
}) => {
  await app.role('beta');
  await app.run(() => {
    state.suppliers.find((s) => s.name == prod('0005').supplier).disc = 25;
  });
  const was = await app.run(() => prod('0005').cost);
  await app.go('stock');
  await app.call('itemWindow', 'edit', '0005');
  await app.page.fill('#f_desc', 'Window cill 150mm, sample');
  await app.page.click('#mbox [data-act=ieSave]');
  expect(await app.run(() => [prod('0005').cost, prod('0005').listCost])).toEqual([was, undefined]);
});
