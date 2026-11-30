// v19.18.21: the owner's answers on Inventory. A stock take applies the difference it found (anything moved since a
// line was counted is kept); a phone shows where each line is kept; profile bars are counted in Meters (M); part of
// an order received keeps the rest open; taking stock below its reorder level raises an alert that only a manager
// can clear; the Suppliers "Lines To Reorder" tile opens Inventory; a Standard User's Overview has Out Of Stock;
// the Movements tab exports CSV.
const fs = require('fs');
const { test, expect } = require('../helpers');

const stockOf = (app, pid) => app.run((k) => prod(k).stock, pid);

test('stock take: applying keeps anything booked in after a line was counted', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'take'));
  await app.page.click('text=Start Stock Take');
  await app.page.click('#mbox >> text=Save');
  const pid = '0002',
    was = await stockOf(app, pid);
  /* counted 2 fewer than the system said */
  await app.call('takeSet', pid, String(was - 2));
  /* then 5 are booked in before the counts are applied */
  await app.run((k) => {
    const r = prod(k);
    state.items.unshift(moveRow(r, 'add', 5, r.stock + 5, {}));
  }, pid);
  expect(await stockOf(app, pid)).toBe(was + 5);
  await app.call('takeApply');
  await app.page.click('#mbox [data-act=askGo]');
  /* 2 short, but the 5 that came in are kept */
  expect(await stockOf(app, pid)).toBe(was + 3);
  expect(await app.run((k) => prod(k).note, pid)).toContain('plus 5 moved since');
});

test('stock take on a phone: where each line is kept shows under its description', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'take'));
  await app.page.click('text=Start Stock Take');
  await app.page.click('#mbox >> text=Save');
  const loc = app.page.locator('#main .tk-t .tk-loc').first();
  await expect(loc).toBeHidden();
  await app.page.setViewportSize({ width: 390, height: 844 });
  await expect(loc).toBeVisible();
  await expect(loc).not.toHaveText('');
});

test('profile bars linked to the Cutting Optimiser are counted in Meters (M), and still read as whole bars', async ({
  app,
}) => {
  const bars = await app.run(() =>
    products()
      .filter((r) => (state.cutProf || {})[r.pid])
      .map((r) => [r.unit, qtyText(r)])
  );
  expect(bars.length).toBeGreaterThan(2);
  for (const [unit, q] of bars) {
    expect(unit).toBe('Meters (M)');
    expect(q).toMatch(/^\d+ × [\d.]+M$/);
  }
  /* a copy saved before this version is moved over once */
  await app.run(() => {
    prodRows('0002').forEach((x) => (x.unit = 'Each'));
    delete state.bars19;
    barsToMetres();
  });
  expect(await app.run(() => prod('0002').unit)).toBe('Meters (M)');
});

test('part of an approved order received: the rest stays open and Receive offers what is still to come', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  const uid = await app.run(() => {
    const r = prod('0011');
    const q = moveRow(r, 'request', 10, r.stock, { reqStatus: 'Approved', ord: 'P9001' });
    state.items.unshift(q);
    return q.uid;
  });
  await app.call('reqReceive', uid);
  await expect(app.page.locator('#f_qty')).toHaveValue('10');
  await app.page.fill('#f_qty', '4');
  await app.page.click('#mbox [data-act=ieSave]');
  expect(await app.run((u) => [byUid(u).reqStatus, byUid(u).received], uid)).toEqual(['Approved', 4]);
  await app.call('reqReceive', uid);
  await expect(app.page.locator('#f_qty')).toHaveValue('6');
  await app.page.click('#mbox [data-act=ieSave]');
  expect(await app.run((u) => byUid(u).reqStatus, uid)).toBe('Cleared');
});

test('taking stock below its reorder level raises an alert; a Standard User cannot clear it, a manager can', async ({
  app,
}) => {
  await app.role('staff');
  await app.go('stock');
  const p = await app.run(() => {
    const r = products().find((r) => r.stock >= ro(r) + 1 && ro(r) > 0);
    return { pid: r.pid, take: r.stock - ro(r) + 1 };
  });
  await app.call('stockForm', 'remove', p.pid);
  await app.page.fill('#f_qty', String(p.take));
  await app.page.click('#mbox [data-act=ieSave]');
  await expect(app.page.locator('#toast')).toContainText('the office is alerted');
  const uid = await app.run((k) => prodRows(k)[0].uid, p.pid);
  expect(await app.run((u) => [byUid(u).flag, byUid(u).why], uid)).toEqual([
    true,
    expect.stringMatching(/reorder level|out of stock/),
  ]);
  /* a Standard User cannot clear it, even by calling the action */
  await app.call('moveClear', uid);
  expect(await app.run((u) => byUid(u).flag, uid)).toBe(true);
  await app.role('beta');
  await app.call('moveClear', uid);
  expect(await app.run((u) => byUid(u).flag, uid)).toBe(false);
});

test('Suppliers "Lines To Reorder" opens Inventory; a Standard User has Out Of Stock on the Overview', async ({
  app,
}) => {
  await app.role('staff');
  await app.go('suppliers');
  await app.page.click('#main .kpi:has-text("Lines To Reorder")');
  const go = app.page.locator('button:has-text("Go To Inventory")');
  if (await go.count()) await go.click();
  await expect.poll(() => app.run(() => [view, uiState.inv.f])).toEqual(['stock', 'reorder']);
  await app.go('home');
  await expect(app.page.locator('#main .kpi:has-text("Out Of Stock")')).toHaveCount(1);
});

test('the Movements tab exports the movements shown as CSV', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'moves'));
  const [dl] = await Promise.all([app.page.waitForEvent('download'), app.page.click('#main [data-act=movCsv]')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  expect(csv.split('\n')[0]).toContain('"Order No.","Time","Type","Status"');
  expect(csv.split('\n').length).toBeGreaterThan(5);
});
