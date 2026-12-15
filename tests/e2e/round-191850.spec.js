// v19.18.50: the Warehouse tiles read "Read A Barcode"; Report Damaged has no icon and its words are centred; the damage
// report has a Stock ID box that matches the product, and a code Inventory does not have is made as a new product.
const { test, expect } = require('../helpers');

test('Warehouse tiles: Read A Barcode, and Report Damaged has no icon', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 402, height: 874 });
  await app.role('staff');
  await app.go('stock');
  await expect(p.locator('#main .pda-b.y small')).toHaveText(/read a barcode/i);
  await expect(p.locator('#main .pda-b.d .pda-i')).toHaveCount(0);
  expect(await p.locator('#main .pda-b.d').evaluate((e) => getComputedStyle(e).textAlign)).toBe('center');
});

test('Report Damaged: typing the Stock ID fills the code; a new code makes a product', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 402, height: 874 });
  await app.role('staff');
  await app.go('stock');
  const r = await app.run(() => products().find((x) => /^\d{4}$/.test(x.pid)));
  await app.call('pdaDamage');
  await expect(p.locator('#mbox .ff.dmg-new').first()).toBeHidden();
  await p.fill('#f_pid', String(+r.pid));
  await expect(p.locator('#f_code')).toHaveValue(r.item);
  await expect(p.locator('#dmgNote')).toContainText(r.item);
  // a typed code with one product fills the ID
  await p.fill('#f_pid', '');
  await p.fill('#f_code', 'NEWDMG1');
  await expect(p.locator('#mbox .ff.dmg-new').first()).toBeVisible();
  await expect(p.locator('#dmgNote')).toContainText('New product');
  await p.fill('#f_job', '1023421');
  await p.fill('#f_why', 'Bent in the van');
  await p.click('#saveBtn');
  // the new product needs its description and unit
  expect(await app.run(() => (state.damage || []).length)).toBe(0);
  await expect(p.locator('#mbox .dmg-f, #mbox.dmg-f')).toHaveCount(1);
  await p.fill('#f_desc', 'Sample handle');
  await p.selectOption('#f_unit', 'Each');
  await p.click('#saveBtn');
  const n = await app.run(() => products().find((x) => x.item == 'NEWDMG1'));
  expect([n.desc, n.unit, n.stock]).toEqual(['Sample handle', 'Each', 0]);
  expect(await app.run(() => [state.damage[0].code, state.damage[0].pid])).toEqual(['NEWDMG1', n.pid]);
  expect(app.errors).toEqual([]);
});

test('Add, Remove and Request show only the boxes that apply; the product window is solid', async ({ app }) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  const pid = await app.run(() => products()[0].pid);
  const shown = () =>
    app.run(() =>
      [...document.querySelectorAll('#mbox .ie-f [id^=f_]')].filter((e) => e.offsetParent).map((e) => e.id)
    );
  await app.call('stockForm', 'remove', pid);
  let s = await shown();
  expect(s).toEqual(expect.arrayContaining(['f_pid', 'f_item', 'f_qty', 'f_location']));
  for (const k of ['f_group', 'f_barcode', 'f_supplier', 'f_notes']) expect(s).not.toContain(k);
  await expect(p.locator('#mbox .ie-f .sws:visible')).toHaveCount(0);
  // a hidden box still holds the product's value, so the product is still matched
  expect(await app.run(() => document.querySelector('#f_area') != null)).toBe(true);
  await app.closeAll();
  await app.call('stockForm', 'add');
  s = await shown();
  expect(s).toEqual(expect.arrayContaining(['f_item', 'f_desc', 'f_unit', 'f_qty', 'f_supplier', 'f_cInName']));
  // (v19.18.64, the owner's request) Add shows every box Edit does, so a product is filled in once
  expect(s).toEqual(expect.arrayContaining(['f_qc', 'f_expiry', 'f_coshh', 'f_lead', 'f_notes', 'f_reorderQty']));
  await expect(p.locator('#mbox fieldset:has(#f_qc)')).toBeVisible();
  await app.closeAll();
  await app.call('stockForm', 'request', pid);
  s = await shown();
  for (const k of ['f_group', 'f_barcode', 'f_location', 'f_area']) expect(s).not.toContain(k);
  expect(s).toContain('f_note');
  expect(await app.run(() => getComputedStyle(document.querySelector('#mbox')).backdropFilter)).toBe('none');
  expect(app.errors).toEqual([]);
});

test('colour swatches are cards with the code and name', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'add');
  const c = app.page.locator('#sws_cInName .sw[data-g=KL]').first();
  await expect(c.locator('b')).toHaveText('KL001');
  await expect(c.locator('small')).toHaveText('Light Ivory');
  await c.click();
  await expect(app.page.locator('#f_cInName')).toHaveValue(/KL001/);
});
