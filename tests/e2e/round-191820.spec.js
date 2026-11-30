// v19.18.20: stock reports have a Unit column (6.5M for a bar, PCS, Pairs, M) in place of Length.
const { test, expect } = require('../helpers');

test('Find It and the stock list show Unit, not Length', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  for (const sc of ['find', 'all']) {
    await app.call('invRep');
    const [w] = await Promise.all([app.nextPopup(), app.call('invRun', sc)]);
    await w.waitForLoadState();
    const t = w.locator('table.dt').first();
    await expect(t.locator('thead th')).not.toContainText(['Length']);
    const i = await t.locator('thead th').evaluateAll((h) => h.findIndex((x) => x.textContent == 'Unit'));
    expect(i).toBeGreaterThan(0);
    const units = await t.locator('tbody tr').evaluateAll((rs, i) => rs.map((r) => r.children[i].textContent), i);
    expect(units).toContain('6.5M');
    expect(units.every((u) => ['PCS', 'Pairs', 'M'].includes(u) || /^\d+(\.\d+)?M$/.test(u))).toBe(true);
    await w.close();
    await app.closeAll();
  }
});
