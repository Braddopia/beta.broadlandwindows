// (v19.18.94, the owner's requests) Settings cards are the same width in every group; a supplier's Price Increase
// raises the cost of every stock line from that supplier
const { test, expect } = require('../helpers');

test('Settings: every card is the same width, group to group', async ({ app }) => {
  await app.page.setViewportSize({ width: 1440, height: 1000 });
  await app.role('beta');
  await app.go('settings');
  const W = await app.page.$$eval('.set>.set-c:not(.set-w)', (S) =>
    S.map((c) => Math.round(c.getBoundingClientRect().width))
  );
  expect(W.length).toBeGreaterThan(4);
  expect(new Set(W).size).toBe(1);
});

test('Suppliers: Price Increase raises every stock line from that supplier by the %', async ({ app }) => {
  await app.role('staff');
  const name = await app.run(() => state.suppliers.find((s) => products().some((p) => p.supplier == s.name)).name);
  await app.call('supWin', name);
  await expect(app.page.locator('#mbox .rw-bar')).toBeVisible();
  /* (v19.18.99, the owner's choice) every account has it */
  await expect(app.page.locator('#mbox .rw-bar button', { hasText: 'Price Increase' })).toHaveCount(1);
  await app.closeAll();

  await app.role('beta');
  const before = await app.run(
    (n) =>
      products()
        .filter((p) => p.supplier == n)
        .map((p) => [p.pid, +p.cost || 0, p.listCost]),
    name
  );
  const other = await app.run(
    (n) =>
      products()
        .filter((p) => p.supplier && p.supplier != n)
        .map((p) => [p.pid, +p.cost || 0]),
    name
  );
  await app.call('supWin', name);
  await app.page.locator('#mbox .rw-bar button', { hasText: 'Price Increase' }).click();
  await expect(app.page.locator('label[for=f_pct]')).toContainText('Price Increase (%)');
  await app.page.fill('#f_pct', '10');
  await app.page.click('#saveBtn');
  const after = await app.run(
    (n) =>
      products()
        .filter((p) => p.supplier == n)
        .map((p) => [p.pid, +p.cost || 0, p.listCost]),
    name
  );
  after.forEach(([pid, c, lc], k) => {
    expect(pid).toBe(before[k][0]);
    expect(c).toBeCloseTo(Math.round(before[k][1] * 110) / 100, 2);
    if (+before[k][2] > 0) expect(+lc).toBeCloseTo(Math.round(+before[k][2] * 110) / 100, 2);
  });
  const otherAfter = await app.run(
    (n) =>
      products()
        .filter((p) => p.supplier && p.supplier != n)
        .map((p) => [p.pid, +p.cost || 0]),
    name
  );
  expect(otherAfter).toEqual(other);
  const rise = await app.run((n) => state.suppliers.find((s) => s.name == n).rises[0], name);
  expect(rise.pct).toBe(10);
  expect(rise.lines).toBe(before.length);
  await expect(app.page.locator('#mbox .rw')).toContainText('Last Price Increase');
});
