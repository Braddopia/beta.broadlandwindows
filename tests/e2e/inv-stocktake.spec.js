// Inventory, Stock Take: blind counts, counts that cannot go wrong, Excel round trips, two tabs and phones.
const fs = require('fs');
const path = require('path');
const { test, expect, APP_URL } = require('../helpers');

const startTake = async (app) => {
  await app.role('beta');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'take'));
  await app.page.click('text=Start Stock Take');
  await app.page.click('#mbox >> text=Save');
  await expect(app.page.locator('input.cnt').first()).toBeVisible();
};
const exportFile = async (app, choice, name) => {
  await app.page.click('#main >> text=Export To Excel >> nth=0');
  const [dl] = await Promise.all([app.page.waitForEvent('download'), app.page.click('#mbox >> text=' + choice)]);
  const f = test.info().outputPath(name);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.copyFileSync(await dl.path(), f);
  return f;
};
/** import a file; returns the numbers the import window showed */
const importFile = async (app, file, { counts } = {}) => {
  await app.page.click('#main >> text=Import Stock Sheet >> nth=0');
  await app.page.setInputFiles('#mbox input[type=file]', file);
  await expect(app.page.locator('#mbox')).toContainText('New Products');
  const kpi = async (t) => +(await app.page.locator('#mbox .kpi', { hasText: t }).locator('b').innerText());
  const plan = { lines: await kpi('Lines'), fresh: await kpi('New Products'), updated: await kpi('Updated') };
  if (counts === false) await app.page.uncheck('#tkQ');
  await app.page.click('#mbox >> text=/^Import \\d+ Lines$/');
  await expect(app.page.locator('#modal')).not.toHaveClass(/open/);
  return plan;
};

test('a standard user counts blind: no over and under figures, no difference report until it is applied', async ({
  app,
}) => {
  await startTake(app);
  await expect(app.page.locator('#main .kpis')).toContainText('Over');
  await expect(app.page.locator('#main')).toContainText('Difference Report');
  await app.role('staff');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'take'));
  await app.page.locator('input.cnt').first().fill('999');
  await app.page.locator('input.cnt').first().press('Enter');
  await expect(app.page.locator('#main .kpis')).toContainText('Counted');
  await expect(app.page.locator('#main .kpis')).not.toContainText('Over');
  await expect(app.page.locator('#main .kpis')).not.toContainText('Under');
  await expect(app.page.locator('#main')).not.toContainText('Difference Report');
  // the report cannot be opened another way either, and a Differences filter left from a manager is dropped
  const id = await app.run(() => openTake().id);
  const before = app.popups().length;
  await app.call('takeReport', id);
  await expect(app.page.locator('#toast')).toContainText('needs an administrator account');
  expect(app.popups().length).toBe(before);
  await app.run(() => setUI('take.f', 'diff'));
  expect(await app.run(() => uiState.take.f)).toBe('all');
  // nor can they start, cancel or apply one
  for (const fn of ['takeCancel', 'takeApply', 'takeStart']) await app.call(fn);
  await expect(app.page.locator('#modal')).not.toHaveClass(/open/);
  expect(await app.run(() => state.stakes.map((t) => t.status))).toEqual(['open']);
});

test('a manager sees the difference as a plain table cell, red when under', async ({ app }) => {
  await startTake(app);
  // (v19.18.25) a manager sees the system quantities without asking
  await expect(app.page.locator('#main .tk-t th:has-text("In Stock")')).toHaveCount(1);
  const box = app.page.locator('input.cnt').first();
  await box.fill('0');
  await box.press('Enter');
  const cell = app.page.locator('#main .tk-t tbody tr').first().locator('td.i-diff.tk-dn');
  await expect(cell).toHaveText(/^-\d+$/);
  expect(await cell.evaluate((e) => getComputedStyle(e).display)).toBe('table-cell');
});

test('a count below 0 is refused and the box goes back to the last count', async ({ app }) => {
  await startTake(app);
  const box = app.page.locator('input.cnt').first();
  const pid = await box.getAttribute('data-pid');
  await box.fill('4');
  await box.press('Enter');
  // (v19.18.25) the box takes numbers only: a minus sign cannot be typed
  await box.fill('');
  await box.pressSequentially('-3');
  await expect(box).toHaveValue('3');
  await box.fill('4');
  await box.press('Enter');
  // and a count below 0 sent another way is still refused
  await app.call('takeSet', pid, '-3');
  await expect(app.page.locator('#toast')).toContainText('cannot be less than 0');
  await expect(app.page.locator('input.cnt').first()).toHaveValue('4');
  expect(await app.run((p) => openTake().counts[p].q, pid)).toBe(4);
  // and the count survives a reload
  await app.page.reload();
  await app.page.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  expect(await app.run((p) => openTake().counts[p].q, pid)).toBe(4);
});

test('exporting and importing again keeps colour variants apart and puts each count on its own product', async ({
  app,
}) => {
  await startTake(app);
  // KL005 white and KL005 white / anthracite: same code, description and area
  const twins = await app.run(() =>
    products()
      .filter((r) => r.item == 'KL005')
      .map((r) => r.pid)
  );
  expect(twins.length).toBe(2);
  const n = await app.run(() => products().length);
  await app.call('takeSet', twins[0], '11');
  await app.call('takeSet', twins[1], '3');
  const file = await exportFile(app, 'With Counts So Far', 'counts.xlsx');
  await app.call('takeSet', twins[0], '');
  await app.call('takeSet', twins[1], '');
  const plan = await importFile(app, file);
  expect(plan).toEqual({ lines: n, fresh: 0, updated: n });
  const r = await app.run(
    (t) => ({
      n: products().length,
      q: t.map((p) => openTake().counts[p] && openTake().counts[p].q),
      desc: t.map((p) => prod(p).desc),
    }),
    twins
  );
  expect(r).toEqual({ n, q: [11, 3], desc: ['Outer frame 70mm', 'Outer frame 70mm'] });
  expect(app.errors).toEqual([]);
});

test('an area whose name Excel cannot use as a sheet name, and codes with odd characters, import again without doubling up', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'take'));
  const csv = test.info().outputPath('odd.csv');
  fs.mkdirSync(path.dirname(csv), { recursive: true });
  fs.writeFileSync(
    csv,
    'Stock Code,Description,Quantity In Stock,Location,Notes,Area\nAB+12,Sample odd code,,R1,,Racks / Bay 1\n,Sample no code,,R2,,Racks / Bay 1\n'
  );
  expect((await importFile(app, csv)).fresh).toBe(2);
  expect(await importFile(app, csv)).toEqual({ lines: 2, fresh: 0, updated: 2 });
  const n = await app.run(() => products().length);
  const xlsx = await exportFile(app, 'Blank Count Sheets', 'blank.xlsx');
  const plan = await importFile(app, xlsx);
  expect(plan.fresh).toBe(0);
  expect(await app.run(() => products().length)).toBe(n);
  expect(
    await app.run(() =>
      products()
        .filter((r) => /^Sample (odd|no) code$/.test(r.desc))
        .map((r) => r.area)
    )
  ).toEqual(['Racks / Bay 1', 'Racks / Bay 1']);
});

test('applying counts makes stock-take movements that cannot be undone one by one', async ({ app }) => {
  await startTake(app);
  const pid = await app.run(() => products().find((r) => r.stock > 2).pid);
  const was = await app.run((p) => prod(p).stock, pid);
  await app.call('takeSet', pid, String(was - 2));
  await app.page.click('text=Finish And Apply Counts');
  await app.page.click('#modal >> text=Apply counts');
  const m = await app.run((p) => {
    const r = state.items.find((x) => x.pid == p && x.stake);
    return { type: r.type, qty: r.qty, stock: prod(p).stock, undo: canUndo(r) };
  }, pid);
  expect(m).toEqual({ type: 'remove', qty: 2, stock: was - 2, undo: false });
  await app.run(() => setUI('inv.v', 'moves'));
  await expect(app.page.locator('#main tbody tr').first()).not.toContainText('Undo');
});

test('two tabs: a count being typed is kept when the other tab saves', async ({ app, context }) => {
  await startTake(app);
  await app.role('staff');
  const b = await context.newPage();
  await b.goto(APP_URL);
  await b.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  await b.evaluate(() => {
    CRM.setRole('staff');
    CRM.go('stock');
    CRM.setUI('inv.v', 'take');
  });
  const A = app.page.locator('input.cnt'),
    B = b.locator('input.cnt');
  await A.nth(0).fill('5');
  await A.nth(0).press('Tab');
  await expect(B.nth(0)).toHaveValue('5');
  // B starts typing 75; A saves another count before B finishes
  await B.nth(1).click();
  await b.keyboard.type('7');
  await A.nth(2).fill('9');
  await A.nth(2).press('Tab');
  await expect(B.nth(2)).toHaveValue('9');
  await expect(B.nth(1)).toBeFocused();
  await b.keyboard.type('5');
  await b.keyboard.press('Enter');
  await expect(A.nth(1)).toHaveValue('75');
  const counts = (pg) => pg.evaluate(() => Object.values(CRM.openTake().counts).map((c) => c.q));
  expect(await counts(app.page)).toEqual([5, 9, 75]);
  expect(await counts(b)).toEqual([5, 9, 75]);
});

test('on a phone the count box is on screen and a line with no code shows no empty code box', async ({ app }) => {
  await app.page.setViewportSize({ width: 390, height: 844 });
  await startTake(app);
  const pid = await app.page.locator('input.cnt').first().getAttribute('data-pid');
  await app.run((p) => {
    prodRows(p).forEach((x) => Object.assign(x, { nocode: true }));
    render();
  }, pid);
  const tw = await app.run(() => {
    const e = document.querySelector('#main .tw');
    return [e.scrollWidth, e.clientWidth, document.documentElement.scrollWidth];
  });
  expect(tw[0]).toBeLessThanOrEqual(tw[1]);
  expect(tw[2]).toBeLessThanOrEqual(390);
  const box = await app.page.locator('input.cnt').first().boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await expect(app.page.locator('#main .tk-t tbody tr').first().locator('td.i-item code')).toHaveCount(0);
});
