// v19.18.24: the owner's Inventory list. Admin-only boxes show the lock; Description is required; the unit's number
// box takes numbers only and sits before Product Group; notes are faint inside boxes; the different-barcode tick is
// inside the barcode box; a preset colour shows its RAL; Location, Area and Supplier can create a new one after a
// search finds nothing; stock reports start with Stock ID and the Report choices open as a menu at the button;
// Settings has a Change Log; a newer version shows the update window again even after Remind Me.
const { test, expect } = require('../helpers');

test.beforeEach(async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
});

test('item window: locks, required description, number box with its unit, notes inside the boxes', async ({ app }) => {
  const p = app.page;
  await app.call('itemWindow', 'edit', '0002');
  await expect(p.locator('label[for=f_item] .lockd')).toHaveCount(1);
  await expect(p.locator('label[for=f_pid] .lockd')).toHaveCount(1);
  await expect(p.locator('#mbox .hint:has-text("Only an admin")')).toHaveCount(0);
  await expect(p.locator('label[for=f_desc] .rq')).toHaveCount(1);
  /* Unit, its number, then Product Group */
  const order = await p.locator('#mbox .ie-f fieldset:nth-of-type(2) label').allTextContents();
  /* (v19.18.43) the unit has to be picked, so it has the star */
  expect(order.slice(0, 3).map((t) => t.replace(/\*.*$/, ''))).toEqual(['Unit', 'Length (m)', 'Product group']);
  await expect(p.locator('#f_length')).toHaveValue('6.5');
  await expect(p.locator('.ie-sfx > span')).toHaveText('M');
  /* the different-barcode tick is inside the barcode box */
  const [bx, cb] = await Promise.all([
    p.locator('#f_barcode').boundingBox(),
    p.locator('label:has(#bcx)').boundingBox(),
  ]);
  expect(cb.y).toBeGreaterThan(bx.y);
  expect(cb.y + cb.height).toBeLessThan(bx.y + bx.height);
  /* a preset colour shows its RAL */
  await expect(p.locator('#f_cInName')).toHaveValue('White (RAL 9016)');
  /* the bar length is in the Cutting choice, not a note under it */
  await expect(p.locator('#f_isBar option[value=Yes]')).toHaveText('Yes, 6,500mm bars');
  /* emptying the description is refused */
  await p.fill('#f_desc', '');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#mbox .ferr')).toContainText('Description');
  /* the same space under the last card as above the first */
  const gaps = await p.locator('#mbox .ie-f').evaluate((e) => {
    const a = e.getBoundingClientRect(),
      fs = [...e.querySelectorAll(':scope > fieldset')];
    e.scrollTop = 0;
    const t = fs[0].getBoundingClientRect().top - a.top;
    e.scrollTop = 1e5;
    return [t, a.bottom - fs[fs.length - 1].getBoundingClientRect().bottom];
  });
  expect(Math.abs(gaps[0] - gaps[1])).toBeLessThan(2);
  /* saving keeps the length as the rest of the app reads it */
  await p.fill('#f_desc', 'Sash 70mm');
  await p.click('#mbox [data-act=ieSave]');
  expect(await app.run(() => [prod('0002').length, prod('0002').unit])).toEqual(['6.5M', 'Meters (M)']);
});

test('Add Stock: reorder level starts at 0 (v19.18.31, was empty) and saves as 0', async ({ app }) => {
  const p = app.page;
  await app.call('stockForm', 'add');
  await expect(p.locator('#f_reorder')).toHaveValue('0');
  await p.fill('#f_item', 'SAMPLE-NEW-24');
  await p.fill('#f_desc', 'Sample new product');
  await p.selectOption('#f_supplier', { index: 1 });
  await p.selectOption('#f_unit', 'Each');
  await p.click('#mbox [data-act=ieSave]');
  expect(await app.run(() => products().find((r) => r.item == 'SAMPLE-NEW-24').reorder)).toBe(0);
});

test('Location, Area and Supplier: search first, then create one that is not there', async ({ app }) => {
  const p = app.page;
  await app.call('stockForm', 'add');
  for (const [id, name, check] of [
    ['#f_location', 'Bay 12 Sample Shelf', () => app.run(() => state.stockLists.locs.includes('Bay 12 Sample Shelf'))],
    ['#f_area', 'Sample Yard', () => app.run(() => state.stockAreas.includes('Sample Yard'))],
    [
      '#f_supplier',
      'Sample New Supplier Ltd',
      () => app.run(() => state.suppliers.some((s) => s.name == 'Sample New Supplier Ltd')),
    ],
  ]) {
    await p.locator(id).scrollIntoViewIfNeeded();
    await p.click(id);
    await expect(p.locator('#pkpop.open .pk-s input')).toBeFocused();
    /* nothing typed yet: no Create button */
    await expect(p.locator('#pkpop .pk-new')).toHaveCount(0);
    await p.keyboard.type(name);
    await p.click('#pkpop .pk-new');
    await expect(p.locator(id)).toHaveValue(name);
    expect(await check()).toBe(true);
  }
});

test('stock reports: Stock ID first; the Report choices open as a menu at the button', async ({ app }) => {
  const p = app.page;
  await p.locator('#main tbody tr').first().locator('button:has-text("Report")').click();
  await expect(p.locator('#fpop.open .rep-m .pm-i')).toHaveCount(2);
  await expect(p.locator('#modal')).not.toHaveClass(/open/);
  await p.mouse.click(700, 120);
  await p.click('#main button:has-text("Reports")');
  await expect(p.locator('#fpop.open .rep-all')).toBeVisible();
  await expect(p.locator('#fpop .pm-h')).not.toContainText(['Money']);
  for (const name of ['Find It On The Factory Floor', 'Full Stock List', 'Low Stock And Reorder']) {
    if (!(await p.locator('#fpop.open').count())) await p.click('#main button:has-text("Reports")');
    const [w] = await Promise.all([app.nextPopup(), p.click(`#fpop .pm-i:has-text("${name}")`)]);
    await w.waitForLoadState();
    await expect(w.locator('table.dt thead th').first()).toHaveText('Stock ID');
    await w.close();
  }
});

test('Settings: the Change Log shows the newest version only (v19.18.43)', async ({ app }) => {
  await app.go('settings');
  await app.page.click('#main [data-act=changeLog]');
  const h = app.page.locator('#mbox .chlog h4');
  expect(await h.count()).toBe(1);
  await expect(h.first()).toContainText(await app.run(() => 'Version ' + APP_BUILD));
});

test('a newer version shows the update window again, even after Remind Me', async ({ app }) => {
  await app.call('showUpdate', { version: '99.1.0', notes: [{ t: 'One', d: 'First.' }] });
  await expect(app.page.locator('#updWin')).toBeVisible();
  await app.call('updLater');
  await expect(app.page.locator('#updWin')).toHaveCount(0);
  /* the same version again: only the chip */
  await app.call('showUpdate', { version: '99.1.0', notes: [] });
  await expect(app.page.locator('#updWin')).toHaveCount(0);
  await expect(app.page.locator('#updChip')).toContainText('99.1.0');
  /* a newer one: the window is back */
  await app.call('showUpdate', { version: '99.2.0', notes: [{ t: 'Two', d: 'Second.' }] });
  await expect(app.page.locator('#updWin')).toBeVisible();
  await expect(app.page.locator('#updWin .updw-v')).toContainText('99.2.0');
});
