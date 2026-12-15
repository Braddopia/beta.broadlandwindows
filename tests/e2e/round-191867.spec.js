// v19.18.67 (the owner's rule): a product's Location is where it is counted at stock take (Red Container), and its
// Sub Area the spot there (R13); they read together as "Red Container > R13".
const { test, expect } = require('../helpers');

test('Location then Sub Area in the product window; the list shows "Red Container > R13"', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const P = app.page;
  const pid = await app.run(() => {
    const x = products()[0];
    prodRows(x.pid).forEach((r) => Object.assign(r, { area: 'Red Container', location: 'R13' }));
    render();
    return x.pid;
  });
  const row = P.locator('#main .t-inv tbody tr', { has: P.locator(`code:text-is("${pid}")`) });
  await expect(row.locator('td.i-loc')).toHaveText('Red Container > R13');
  await app.call('editItem', pid);
  const labels = await P.locator('#mbox fieldset:has(#f_area) label').allInnerTexts();
  const i = labels.findIndex((t) => /^Location/.test(t)),
    j = labels.findIndex((t) => /^Sub Area/.test(t));
  expect(i).toBeGreaterThanOrEqual(0);
  expect(j).toBeGreaterThan(i);
  await expect(P.locator('#f_area')).toHaveValue('Red Container');
  await expect(P.locator('#f_location')).toHaveValue('R13');
});
