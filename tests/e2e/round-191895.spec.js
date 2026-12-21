// (v19.18.95, the owner's requests) Stock Value beside Our Cost on Inventory; Sundays by appointment; the price
// increase typed in Edit Supplier
const { test, expect } = require('../helpers');

test('Inventory: Stock Value sits next to Our Cost, for staff too', async ({ app }) => {
  await app.page.setViewportSize({ width: 1600, height: 1000 });
  await app.role('staff');
  await app.go('stock');
  const th = app.page.locator('.t-inv thead th.i-cost + th');
  await expect(th).toHaveText(/Stock Value/);
  const [cost, stock] = await app.run(() => {
    const r = products().find((p) => p.stock > 0 && p.cost > 0);
    return [r.cost, r.stock];
  });
  expect(cost * stock).toBeGreaterThan(0);
  await expect(app.page.locator('.t-inv tbody td.i-val').first()).toHaveText(/£/);
});

test('Settings: Sunday reads Sun Closed (By Appointment), and an older saved "Sun closed" is updated', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('settings');
  await expect(app.page.locator('.set-dl').first()).toContainText('Sun Closed (By Appointment)');
  const h = await app.run(() => {
    state.co.hours = 'Mon to Fri 9am to 5pm · Sun closed';
    coLoad();
    return state.co.hours;
  });
  expect(h).toBe('Mon to Fri 9am to 5pm · Sun Closed (By Appointment)');
});

test('Edit Supplier: Price Increase (%) on the Account step raises the costs once, on save', async ({ app }) => {
  await app.role('beta');
  const [i, name, pid, cost] = await app.run(() => {
    const i = state.suppliers.findIndex((s) => products().some((p) => p.supplier == s.name && p.cost > 0));
    const s = state.suppliers[i],
      p = products().find((p) => p.supplier == s.name && p.cost > 0);
    return [i, s.name, p.pid, p.cost];
  });
  await app.call('editSup', i);
  if (!(await app.page.inputValue('#f_cat'))) await app.page.selectOption('#f_cat', { index: 1 });
  await app.call('wzGo', 1);
  await expect(app.page.locator('label[for=f_rise]')).toHaveText(/Price Increase \(%\)/);
  await app.page.fill('#f_rise', '5');
  await app.page.click('#mbox [data-act=wzSave]');
  const now = await app.run((k) => products().find((p) => p.pid == k).cost, pid);
  expect(now).toBeCloseTo(Math.round(cost * 105) / 100, 2);
  const s = await app.run((n) => state.suppliers.find((x) => x.name == n), name);
  expect(s.rises[0].pct).toBe(5);
  expect(s.rise).toBeUndefined();
  /* staff never sees the box */
  await app.closeAll();
  await app.role('staff');
  await app.call('editSup', i);
  if (!(await app.page.inputValue('#f_cat'))) await app.page.selectOption('#f_cat', { index: 1 });
  await app.call('wzGo', 1);
  await expect(app.page.locator('#f_rise')).toHaveCount(0);
});

test('Supplier Details: a preview in the Edit Supplier style; Change opens Edit Supplier at that step', async ({
  app,
}) => {
  await app.role('beta');
  const n = await app.run(() => {
    state.suppliers[0].cat = state.suppliers[0].cat || 'Timber';
    return state.suppliers[0].name;
  });
  await app.call('supOpen', n);
  await expect(app.page.locator('#mbox .sfp-s h3 i')).toHaveText(['1', '2', '3', '4', '5', '6']);
  await expect(app.page.locator('#mbox .sfp .sfv').first()).toHaveText(n);
  await app.page.locator('#mbox .sfp-s', { hasText: 'Ordering' }).locator('h3 .mini').click();
  await expect(app.page.locator('#mbox .wz-d')).toContainText('Step 3 of 6');
  expect(app.errors).toEqual([]);
});
