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
  /* (v19.18.99, the owner's choice) staff sees the box too */
  await app.closeAll();
  await app.role('staff');
  await app.call('editSup', i);
  if (!(await app.page.inputValue('#f_cat'))) await app.page.selectOption('#f_cat', { index: 1 });
  await app.call('wzGo', 1);
  await expect(app.page.locator('#f_rise')).toBeVisible();
});

test('Suppliers: a supplier card opens Edit Supplier, as the Contact Book does', async ({ app }) => {
  await app.role('beta');
  await app.go('suppliers');
  const n = await app.run(() => state.suppliers[0].name);
  await app.page.locator('.sups .supw').first().click();
  await expect(app.page.locator('#mbox h2')).toHaveText('Edit ' + n);
  await expect(app.page.locator('#mbox .stp.wz')).toBeVisible();
  expect(app.errors).toEqual([]);
});

test('Light or dark: with nothing picked the site follows the device and changes with it; a pick is kept', async ({
  app,
}) => {
  const P = app.page;
  await app.run(() => setTh('auto'));
  await P.emulateMedia({ colorScheme: 'dark' });
  await expect(P.locator('body')).toHaveAttribute('data-theme', 'dark');
  await P.emulateMedia({ colorScheme: 'light' });
  await expect(P.locator('body')).toHaveAttribute('data-theme', 'light');
  await app.run(() => setTh('dark'));
  await P.emulateMedia({ colorScheme: 'light' });
  await expect(P.locator('body')).toHaveAttribute('data-theme', 'dark');
  expect(await app.run(() => themePick())).toBe('dark');
  await app.role('beta');
  await app.go('settings');
  await P.click('.seg >> text=Match Device');
  expect(await app.run(() => themePick())).toBe('auto');
  await expect(P.locator('body')).toHaveAttribute('data-theme', 'light');
});

test('Messages: a 12-person team chat fits in the People column on a laptop screen, no scrolling', async ({ app }) => {
  await app.page.setViewportSize({ width: 1440, height: 820 });
  await app.role('beta');
  await app.go('messages');
  const [n, ch, sh] = await app.run(() => {
    const l = document.querySelector('.msn-pl');
    return [l.children.length, l.clientHeight, l.scrollHeight];
  });
  expect(n).toBeGreaterThanOrEqual(12);
  expect(sh).toBeLessThanOrEqual(ch + 1);
});

test("Install The Desktop App pop-up: styled like the What's New window, says how, and Not Now waits 14 days", async ({
  app,
}) => {
  await app.call('installAsk');
  const W = app.page.locator('#instWin.updw');
  await expect(W.locator('.updw-h h2')).toHaveText('Install The Desktop App');
  await expect(W.locator('.updw-s h3', { hasText: 'How To Install' })).toBeVisible();
  await W.locator('.updw-l', { hasText: 'Not Now' }).click();
  await expect(app.page.locator('#instWin')).toHaveCount(0);
  const t = await app.run(() => +localStorage.getItem('bb_inst_ask') - Date.now());
  expect(Math.round(t / 864e5)).toBe(14);
  expect(app.errors).toEqual([]);
});

test('reports: money minus before the pound, quantities worded like the Unit column, colours B then A', async ({
  app,
}) => {
  expect(await app.run(() => [money(-12.5), m0(-1234), money(3)])).toEqual(['-£12.50', '-£1,234', '£3.00']);
  const q = await app.run(() => products().map((r) => qtyText(r)));
  for (const t of q) expect(t).toMatch(/^-?\d+(\.\d+)? × \S+/);
  expect(
    await app.run(() => [
      colTxt({ cInName: 'White', cOutName: 'Anthracite' }),
      colTxt({ cInName: 'White', cOutName: 'White' }),
      colTxt({ cOutName: 'Black' }),
    ])
  ).toEqual(['B White / A Anthracite', 'B & A White', 'A Black']);
});

test('count sheets: Stock ID number order and the stock now for every account; My Details rows without labels', async ({
  app,
}) => {
  await app.role('staff');
  const ids = await app.run(() => areaLines(products(), 'Warehouse').map((r) => r.pid));
  expect(ids).toEqual([...ids].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));
  await app.call('takePrint');
  await expect(app.page.locator('#tkS')).toBeChecked();
  await app.closeAll();
  await app.call('editProfile');
  await expect(app.page.locator('#p_emer')).not.toContainText('Person');
  await app.page.click('#p_emd > summary');
  const w = await app.run(() =>
    ['#pe_f0', '#pe_l0', '#pe_r0', '#pe_t0'].map((s) =>
      Math.round(document.querySelector(s).getBoundingClientRect().width)
    )
  );
  expect(Math.max(...w) - Math.min(...w)).toBeLessThanOrEqual(1);
});

test('photos are added only to a new or edited product; the RAL finish pops up under the card', async ({ app }) => {
  await app.role('staff');
  const pid = await app.run(() => products()[0].pid);
  for (const m of ['remove', 'add', 'request']) {
    await app.call('stockForm', m, pid);
    await expect(app.page.locator('#iePhUp')).toBeHidden();
    await app.closeAll();
  }
  for (const m of ['remove', 'request']) {
    await app.call('stockForm', m);
    await expect(app.page.locator('#iePhUp')).toBeHidden();
    await app.closeAll();
  }
  await app.call('stockForm', 'add');
  await expect(app.page.locator('#iePhUp')).toBeVisible();
  await app.closeAll();
  await app.role('beta');
  await app.call('editItem', pid);
  await expect(app.page.locator('#iePhUp')).toBeVisible();
});

test("Remove Stock: picking a product by its Stock ID shows that product's saved photos, with nothing to upload", async ({
  app,
}) => {
  await app.role('staff');
  const DOT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const [a, b] = await app.page.evaluate((dot) => {
    const L = window.CRM.products().filter((p) => p.pid && p.item);
    const a = L[0],
      b = L.find((p) => p.item != a.item && p.pid != a.pid);
    window.CRM.state.pphotos[a.pid] = [dot];
    delete window.CRM.state.pphotos[b.pid];
    return [a.pid, b.pid];
  }, DOT);
  await app.call('stockForm', 'remove');
  const box = app.page.locator('#f_pid');
  await box.fill(a);
  await box.dispatchEvent('input');
  await expect(app.page.locator('#ieMain img')).toHaveCount(1);
  await expect(app.page.locator('#iePhUp')).toBeHidden();
  /* another product, with no photos: the last one's photo goes */
  await box.fill(b);
  await box.dispatchEvent('input');
  await expect(app.page.locator('#ieMain img')).toHaveCount(0);
  await box.fill(a);
  await box.dispatchEvent('input');
  await expect(app.page.locator('#ieMain img')).toHaveCount(1);
  await box.fill('');
  await box.dispatchEvent('input');
  await expect(app.page.locator('#ieMain img')).toHaveCount(0);
  await expect(app.page.locator('#iePhUp')).toBeHidden();
});
