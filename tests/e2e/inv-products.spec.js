// Inventory, Products tab and the product window, tested as a Standard User (the owner's account type): the problems
// found by clicking through them, so they stay fixed.
const { test, expect } = require('../helpers');

test.beforeEach(async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
});

const product = (app, pid) => app.run((k) => JSON.parse(JSON.stringify(prod(k))), pid);
const count = (app) => app.run(() => products().length);

test('Add Stock from the top: an existing code is picked, and adding to it keeps its reorder level and details', async ({
  app,
}) => {
  const p = app.page,
    before = await product(app, '0004'),
    n = await count(app);
  expect(before.reorder).toBe(6);
  await p.click('#main .head button:has-text("Add Stock")');
  await p.fill('#f_item', before.item);
  // (v19.18.65) it is listed at the top and picked from there to add stock to it
  await p.locator('#iePick [data-act=iePickProd]').first().click();
  await expect(p.locator('#iePick')).toContainText('adding to it');
  await expect(p.locator('#f_pid')).toHaveValue('0004');
  // the panel beside the photo shows the product, not "New Product"
  await expect(p.locator('#ieStats')).toContainText('In Stock');
  await expect(p.locator('#f_reorder')).toHaveValue('6');
  await expect(p.locator('#f_supplier')).toHaveValue(before.supplier);
  await expect(p.locator('#f_location')).toHaveValue(before.location);
  await p.fill('#f_qty', '2');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('now ' + (before.stock + 2));
  const after = await product(app, '0004');
  expect(await count(app)).toBe(n);
  expect([after.stock, after.reorder, after.supplier, after.location, after.desc]).toEqual([
    before.stock + 2,
    6,
    before.supplier,
    before.location,
    before.desc,
  ]);
});

test('Add Stock from the top to a profile keeps it in the Cutting Optimiser', async ({ app }) => {
  const p = app.page,
    was = await app.run(() => [state.cutProf['0002'], matOf('0002')]);
  expect(was[0]).toBeTruthy();
  await p.click('#main .head button:has-text("Add Stock")');
  await p.fill('#f_item', 'KL010');
  await p.locator('#iePick [data-act=iePickProd]').first().click();
  await expect(p.locator('#f_pid')).toHaveValue('0002');
  await expect(p.locator('#f_material')).toHaveValue('Aluminium');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('Added 1');
  expect(await app.run(() => [state.cutProf['0002'], matOf('0002')])).toEqual(was);
});

test('the Pending Requests tile opens the pending requests, not every request', async ({ app }) => {
  const pend = await app.run(() => state.items.filter((r) => r.type == 'request' && r.reqStatus == 'Pending').length);
  await app.page.click('#main .kpi:has-text("Pending Requests")');
  expect(await app.run(() => [uiState.inv.v, uiState.mov.f])).toEqual(['moves', 'pending']);
  await expect(app.page.locator('#main tbody tr')).toHaveCount(pend);
});

test('Add Stock from the top: a code two products share lists both; a new code is a new product', async ({ app }) => {
  const p = app.page,
    n = await count(app);
  await p.click('#main .head button:has-text("Add Stock")');
  await p.fill('#f_item', 'KL005');
  await expect(p.locator('#iePick button')).toHaveCount(2);
  // the boxes are not filled in until one is picked ((v19.18.31) the reorder level starts at 0)
  await expect(p.locator('#f_reorder')).toHaveValue('0');
  await p.locator('#iePick button:has-text("Anthracite")').click();
  await expect(p.locator('#f_pid')).toHaveValue('0003');
  await expect(p.locator('#f_reorder')).toHaveValue('8');
  await app.closeAll();
  await p.click('#main .head button:has-text("Add Stock")');
  await p.fill('#f_item', 'SAMPLE-NEW-9');
  await expect(p.locator('#iePick')).toHaveText('');
  // (v19.18.24) a new product needs a description
  await p.fill('#f_desc', 'Sample new product');
  await p.selectOption('#f_supplier', { index: 1 });
  // (v19.18.43) the unit starts on "-" and has to be picked
  await expect(p.locator('#f_unit')).toHaveValue('');
  await p.click('#mbox [data-act=ieSave]');
  expect(await count(app)).toBe(n);
  await p.selectOption('#f_unit', 'Each');
  await p.click('#mbox [data-act=ieSave]');
  expect(await count(app)).toBe(n + 1);
});

test('Request from the top: an existing product is picked, not made again, and keeps its reorder level', async ({
  app,
}) => {
  const p = app.page,
    n = await count(app),
    before = await product(app, '0011');
  await p.click('#main .head button:has-text("Request")');
  await p.fill('#f_item', before.item);
  await expect(p.locator('#f_pid')).toHaveValue('0011');
  await p.fill('#f_qty', '3');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('sent for approval');
  expect(await count(app)).toBe(n);
  const after = await product(app, '0011');
  expect([after.type, after.reqStatus, after.stock, after.reorder]).toEqual([
    'request',
    'Pending',
    before.stock,
    before.reorder,
  ]);
});

test('the product window says "1 movement", "In Stock" like the list, and the stock with its unit as the list does', async ({
  app,
}) => {
  const p = app.page;
  await p.click('#main .t-inv tbody tr:has(code:text-is("0002")) button:has-text("View")');
  await expect(p.locator('#ieSub')).toContainText('1 movement ·');
  await expect(p.locator('#ieSub .tag')).toHaveText('In Stock');
  await expect(p.locator('#ieStats')).toContainText('31 × 6.5M');
  await expect(p.locator('#main .t-inv tbody tr:has(code:text-is("0002")) .i-stock')).toContainText('31× 6.5M');
});

test('Batch Add: a line with only the code adds to the one product with it; a code that is several is refused', async ({
  app,
}) => {
  const p = app.page,
    n = await count(app),
    before = await product(app, '0002');
  await p.click('#main button:has-text("Batch Add")');
  await p.fill('#bn', 'KL005, 2, 18.40, Example Profiles Ltd');
  await p.click('#mbox [data-act=invNewRun]');
  await expect(p.locator('#toast')).toContainText('more than one product');
  expect(await count(app)).toBe(n);
  await p.fill('#bn', 'KL010, 2, 15.60, Example Profiles Ltd');
  await p.click('#mbox [data-act=invNewRun]');
  await expect(p.locator('#toast')).toContainText('1 product added');
  expect(await count(app)).toBe(n);
  expect((await product(app, '0002')).stock).toBe(before.stock + 2);
  // a line with no unit keeps the unit of the product it adds to (gasket counted in metres)
  const gasket = await product(app, '0006');
  expect(gasket.unit).toBe('Meters (M)');
  await p.click('#main button:has-text("Batch Add")');
  await p.fill('#bn', 'GB-24, 5');
  await p.click('#mbox [data-act=invNewRun]');
  const g2 = await product(app, '0006');
  expect([g2.stock, g2.unit]).toEqual([gasket.stock + 5, 'Meters (M)']);
});

test('on a phone Full List shows the inventory (scrolling inside its box), and Warehouse Screen goes back', async ({
  app,
}) => {
  await app.page.setViewportSize({ width: 390, height: 844 });
  await app.go('stock');
  await app.page.click('#main .pda-full');
  await expect(app.page.locator('#main .t-inv')).toBeVisible();
  expect(await app.run(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await app.page.click('#main >> text=Warehouse Screen');
  expect(await app.run(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('a Standard User edits a product: saved, logged, kept after a reload; code, cost and delete stay locked', async ({
  app,
}) => {
  const p = app.page;
  await app.call('editItem', '0005');
  await expect(p.locator('#f_item')).toHaveAttribute('readonly', '');
  await expect(p.locator('#f_pid')).toHaveAttribute('readonly', '');
  await expect(p.locator('#f_cost')).toHaveCount(0);
  await expect(p.locator('#mbox button:has-text("Delete product")')).toHaveCount(0);
  await p.fill('#f_desc', 'Window cill 150mm, sample');
  await p.fill('#f_stock', '7');
  await p.selectOption('#f_area', 'BTSS-02');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('saved');
  const moved = await app.run(() => [state.items[0].type, state.items[0].qty, state.items[0].note, state.audit[0].a]);
  expect(moved).toEqual(['add', 3, 'Stock adjusted in editor', 'Product edited']);
  await p.waitForTimeout(400);
  await p.reload();
  await p.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  const r = await product(app, '0005');
  expect([r.desc, r.stock, r.area]).toEqual(['WINDOW CILL 150MM, SAMPLE', 7, 'BTSS-02']);
});
