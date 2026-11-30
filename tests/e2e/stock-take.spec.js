// Inventory: exact-code search, the stock-take import, counting, count sheets, Excel export and applying counts.
const path = require('path');
const { test, expect } = require('../helpers');

const SAMPLE = path.join(__dirname, '..', 'fixtures', 'stock-take-sample.xlsx');

test.beforeEach(async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
});

const importSample = async (app) => {
  await app.run(() => setUI('inv.v', 'take'));
  await app.page.click('#main >> text=Import Stock Sheet >> nth=0');
  await app.page.setInputFiles('#mbox input[type=file]', SAMPLE);
  await expect(app.page.locator('#mbox')).toContainText('New Products');
  await app.page.click('#mbox >> text=/^Import \\d+ Lines$/');
  await expect(app.page.locator('#modal')).not.toHaveClass(/open/);
};

test('typing an exact Stock ID or code puts that product first and highlights it', async ({ app }) => {
  const code = await app.run(() => products()[3].item);
  await app.page.fill('#invQ', code.toLowerCase());
  await expect(app.page.locator('tr.xhit')).toHaveCount(1);
  await expect(app.page.locator('tbody tr').first()).toHaveClass(/xhit/);
  // the top search offers the same product first, and Enter opens it
  await app.page.fill('#sb input', code);
  await expect(app.page.locator('#sres .sri').first()).toHaveClass(/sri-x/);
});

test('import the stock sheet: one line per code and area, areas in sheet order', async ({ app }) => {
  await importSample(app);
  const r = await app.run(() => {
    const P = products().filter((p) => /sample/i.test(p.desc || ''));
    return {
      lines: P.map((p) => [p.nocode ? '' : p.item, p.area]).sort(),
      areas: state.stockAreas,
      moves: state.items.filter((x) => x.type == 'import' && x.qty == 0).length >= P.length,
    };
  });
  expect(r.lines).toEqual([
    ['', 'Stores'],
    ['SAMP100', 'Fitters Vans'],
    ['SAMP100', 'Stores'],
    ['SAMP200', 'Stores'],
    ['SAMP300', 'Fitters Vans'],
  ]);
  expect(r.areas).toEqual(['Stores', 'Fitters Vans']);
  expect(r.moves).toBe(true);
  // importing again updates instead of duplicating
  await importSample(app);
  expect(await app.run(() => products().filter((p) => /sample/i.test(p.desc || '')).length)).toBe(5);
});

test('count by area, print count sheets, export to Excel, then apply', async ({ app }) => {
  await importSample(app);
  await app.page.click('text=Start Stock Take');
  await app.page.click('#mbox >> text=Save');
  await app.page.click('.tk-areas >> text=Stores');
  const boxes = app.page.locator('input.cnt');
  await expect(boxes).toHaveCount(3);
  await boxes.nth(0).fill('12');
  await boxes.nth(0).press('Enter');
  await expect(app.page.locator('input.cnt').nth(1)).toBeFocused();
  await app.page.keyboard.type('4');
  await app.page.keyboard.press('Enter');
  await expect(app.page.locator('.kpis')).toContainText('2');

  await app.page.click('#main >> text=Count Sheets >> nth=0');
  await app.page.selectOption('#tkA', 'Stores');
  const [sheet] = await Promise.all([app.nextPopup(), app.page.click('#mbox >> text=/^Print$/')]);
  await sheet.waitForLoadState();
  await expect(sheet.locator('h1').first()).toHaveText('Stores');
  // (v19.18.26) more on each line: the Stock ID and the unit
  await expect(sheet.locator('section').first().locator('thead th')).toHaveText([
    'Stock ID',
    'Stock Code',
    'Description',
    'Unit',
    'Counted',
    'Location',
    'Notes',
  ]);
  await sheet.close();

  await app.page.click('#main >> text=Export To Excel >> nth=0');
  const [dl] = await Promise.all([app.page.waitForEvent('download'), app.page.click('text=With Counts So Far')]);
  expect(dl.suggestedFilename()).toMatch(/\.xlsx$/);
  const back = await app.page.evaluate(
    async (b64) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const s = await window.CRM.readXlsx(new Blob([bin]));
      return s.find((x) => x.name == 'Stores').rows.slice(0, 3);
    },
    require('fs')
      .readFileSync(await dl.path())
      .toString('base64')
  );
  expect(back[0]).toEqual([
    'Stock Code',
    'Description',
    'Colour Outside (A)',
    'Colour Inside (B)',
    'Quantity In Stock',
    'Location',
    'Notes',
  ]);
  expect(back[1][4]).toBe(12);

  await app.page.click('text=Finish And Apply Counts');
  await app.page.click('#modal >> text=Apply counts');
  const after = await app.run(() => ({
    done: state.stakes[0].status,
    stock: products()
      .filter((p) => p.area == 'Stores' && /sample/i.test(p.desc))
      .map((p) => p.stock)
      .sort(),
    audit: state.audit[0].a,
  }));
  expect(after).toEqual({ done: 'done', stock: [0, 12, 4].sort(), audit: 'Stock take applied' });
});

test('standard users count blind and cannot apply', async ({ app }) => {
  await importSample(app);
  await app.page.click('text=Start Stock Take');
  await app.page.click('#mbox >> text=Save');
  await app.role('staff');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'take'));
  await expect(app.page.locator('#main')).not.toContainText('Finish And Apply Counts');
  await expect(app.page.locator('#main thead')).not.toContainText('System');
  expect(await app.run(() => (takeApply(), state.stakes[0].status))).toBe('open');
});

test('every inventory report opens', async ({ app }) => {
  await importSample(app);
  const codes = [
    'all',
    'area',
    'sup',
    'loc',
    'val',
    'supcost',
    'dead',
    'low',
    'out',
    'qc',
    'expiry',
    'uncounted',
    'moves',
    'req',
  ];
  for (const c of codes) {
    await app.call('invRep');
    const [w] = await Promise.all([app.nextPopup(), app.call('invRun', c)]);
    await w.waitForLoadState();
    await expect(w.locator('h1').first(), c).not.toBeEmpty();
    await w.close();
  }
  expect(app.errors).toEqual([]);
});

test('a standard user can undo a stock movement for 15 minutes, and the audit log says who', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const pid = await app.run(() => products().find((r) => r.stock >= 5).pid); // a product with stock to take
  const before = await app.run((k) => prod(k).stock, pid);
  await app.call('stockForm', 'add', pid);
  await app.page.fill('#f_qty', '3');
  await app.page.click('#mbox .mact >> text=Add stock');
  expect(await app.run((k) => prod(k).stock, pid)).toBe(before + 3);
  await app.run(() => setUI('inv.v', 'moves'));
  await app.page.locator('#main tbody tr').first().locator('text=Undo').click();
  await app.page.click('#modal >> text=/^Undo$/');
  const r = await app.run((k) => ({ stock: prod(k).stock, audit: state.audit[0].a, by: state.audit[0].role }), pid);
  expect(r).toEqual({ stock: before, audit: 'Stock movement undone', by: 'staff' });
  await expect(app.page.locator('#main')).toContainText('Undone by');
  // after 15 minutes the button is gone
  await app.call('stockForm', 'remove', pid);
  await app.page.fill('#f_qty', '1');
  await app.page.click('#mbox .mact >> text=Remove stock');
  await expect(app.page.locator('#main tbody tr').first()).toContainText('Undo');
  await app.page.clock.setFixedTime(new Date('2026-11-08T10:16:00'));
  await app.run(() => render());
  await expect(app.page.locator('#main tbody tr').first()).not.toContainText('Undo');
});

test('Remove Stock never makes a new product: it offers the products with that code', async ({ app }) => {
  const before = await app.run(() => products().length);
  await app.call('stockForm', 'remove');
  await expect(app.page.locator('#f_pid')).toHaveValue('');
  // a code two products share (white and anthracite KL005), so the form offers both
  const code = await app.run(
    () => products().find((r) => r.stock >= 5 && products().filter((x) => x.item == r.item).length > 1).item
  );
  await app.page.fill('#f_item', code);
  await app.page.locator('#iePick button').first().click();
  const pid = await app.page.inputValue('#f_pid');
  expect(pid).not.toBe('');
  const stock = await app.run((k) => prod(k).stock, pid);
  await app.page.fill('#f_qty', '1');
  await app.page.click('#mbox .mact >> text=Remove stock');
  expect(await app.run((k) => [products().length, prod(k).stock], pid)).toEqual([before, stock - 1]);
  // an unknown code is refused
  await app.call('stockForm', 'remove');
  await app.page.fill('#f_item', 'NOSUCHCODE');
  await expect(app.page.locator('#iePick')).toContainText('No product has this code');
  await app.page.click('#mbox .mact >> text=Remove stock');
  expect(await app.run(() => products().length)).toBe(before);
});

test('Remove Stock: typing a Stock ID picks that product', async ({ app }) => {
  const p = await app.run(() => {
    const r = products()[2];
    return { pid: r.pid, item: r.item, stock: r.stock };
  });
  await app.call('stockForm', 'remove');
  await app.page.fill('#f_pid', p.pid);
  await expect(app.page.locator('#f_item')).toHaveValue(p.item);
  await expect(app.page.locator('#iePick')).toContainText('picked');
  // (v19.18.26) the quantity to remove starts empty
  await expect(app.page.locator('#f_qty')).toHaveValue('');
  await app.page.fill('#f_qty', '1');
  await app.page.click('#mbox .mact >> text=Remove stock');
  expect(await app.run((k) => prod(k).stock, p.pid)).toBe(p.stock - 1);
  await app.call('stockForm', 'remove');
  await app.page.fill('#f_pid', 'ZZ99');
  await expect(app.page.locator('#iePick')).toContainText('No product has Stock ID ZZ99');
});

test('the Length box follows the unit: metres and pieces must be numbers', async ({ app }) => {
  await app.call('stockForm', 'add');
  const lab = app.page.locator('label[for=f_length]');
  await expect(lab).toHaveText('Qty (how many in one)');
  await app.page.selectOption('#f_unit', 'Meters (M)');
  await expect(lab).toHaveText('Length (m)');
  await app.page.selectOption('#f_unit', 'PCS');
  await expect(lab).toHaveText('Pieces per pack');
  await app.page.fill('#f_item', 'UNITTEST1');
  // (v19.18.24) the box takes numbers only: letters never get in, and metres keep one decimal point
  await app.page.locator('#f_length').pressSequentially('lots12');
  await expect(app.page.locator('#f_length')).toHaveValue('12');
  await app.page.selectOption('#f_unit', 'Meters (M)');
  await app.page.fill('#f_length', '');
  await app.page.locator('#f_length').pressSequentially('6.5.1m');
  await expect(app.page.locator('#f_length')).toHaveValue('6.51');
  await expect(app.page.locator('.ie-sfx:has(#f_length) > span')).toHaveText('M');
});

test('a product is marked as a profile bar in its own window (Cutting), and the stages are numbered cards', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  const pid = await app.run(() => products()[0].pid);
  await app.call('stockForm', 'edit', pid);
  await expect(app.page.locator('#mbox .ie-f fieldset legend')).toHaveText([
    'Product',
    'Size And Quantity',
    'Barcode',
    'Colours',
    'Stock And Ordering',
    'Location And Supplier',
    'Cutting',
    'Quality Check',
    'Notes',
  ]);
  // (v19.18.6) materials are Aluminium and Timber only; only aluminium counted in Meters (M) can be cut from bars, and
  // its bar length is the Length (m) box (a PCS item is never asked for metres)
  await expect(app.page.locator('#f_material option')).toHaveText(['-', 'Aluminium', 'Timber']);
  await expect(app.page.locator('#f_isBar')).toBeHidden();
  await app.page.selectOption('#f_material', 'Timber');
  await expect(app.page.locator('#f_isBar')).toBeHidden();
  await app.page.selectOption('#f_material', 'Aluminium');
  await app.page.selectOption('#f_unit', 'PCS');
  await expect(app.page.locator('#f_isBar')).toBeHidden();
  await expect(app.page.locator('label[for=f_length]')).toHaveText('Pieces per pack');
  await expect(app.page.locator('#f_material').locator('xpath=..').locator('.hint')).toContainText('Meters (M)');
  await app.page.selectOption('#f_unit', 'Meters (M)');
  await expect(app.page.locator('label[for=f_length]')).toHaveText('Length (m)');
  await expect(app.page.locator('#f_isBar')).toBeVisible();
  await app.page.selectOption('#f_isBar', 'Yes');
  await app.page.fill('#f_length', '');
  await app.page.click('#mbox [data-act=ieSave]');
  await expect(app.page.locator('#mbox .ferr')).toContainText('full bar length');
  await app.page.fill('#f_length', '5.5');
  await expect(app.page.locator('#f_isBar option[value=Yes]')).toHaveText('Yes, 5,500mm bars');
  await app.page.click('#mbox [data-act=ieSave]');
  expect(await app.run((p) => [state.cutProf[p], state.prodMat[p]], pid)).toEqual([{ bar: 5500 }, 'Aluminium']);
  await app.call('stockForm', 'edit', pid);
  await expect(app.page.locator('#f_material')).toHaveValue('Aluminium');
  await app.page.fill('#f_length', '7');
  await app.page.click('#mbox [data-act=ieSave]');
  expect(await app.run((p) => state.cutProf[p], pid)).toEqual({ bar: 7000 });
  // and it can be switched off again
  await app.call('stockForm', 'edit', pid);
  await expect(app.page.locator('#f_isBar')).toHaveValue('Yes');
  await app.page.selectOption('#f_isBar', 'No');
  await app.page.click('#mbox [data-act=ieSave]');
  expect(await app.run((p) => state.cutProf[p], pid)).toBeUndefined();
  expect(app.errors).toEqual([]);
});
