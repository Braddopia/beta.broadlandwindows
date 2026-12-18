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

test('(v19.18.89) Report Damaged: a Complaint Number like the Stock ID, Job Name needed, nothing to do with stock', async ({
  app,
}) => {
  const p = app.page;
  await p.setViewportSize({ width: 402, height: 874 });
  await app.role('staff');
  await app.go('stock');
  const before = await app.run(() => JSON.stringify(state.items));
  await app.call('pdaDamage');
  // the number is given, read-only, as the Stock ID is; no Stock ID box and no new-product boxes
  await expect(p.locator('#f_no')).toHaveValue('R-0001');
  await expect(p.locator('#mbox label[for=f_no]')).toHaveText('Report Number');
  await expect(p.locator('#f_no')).toHaveAttribute('readonly', '');
  await expect(p.locator('#f_pid')).toHaveCount(0);
  await expect(p.locator('#f_desc, #f_unit, #dmgNote')).toHaveCount(0);
  await expect(p.locator('#mbox label[for=f_jobName]')).toContainText('Job Name');
  await p.fill('#f_code', 'not-stocked-part-1');
  await p.fill('#f_job', '1023421');
  await p.fill('#f_why', 'Bent in the van');
  await p.click('#saveBtn');
  // Job Name is needed
  expect(await app.run(() => (state.damage || []).length)).toBe(0);
  await p.fill('#f_jobName', 'Sample Customer');
  await p.click('#saveBtn');
  await expect(p.locator('#toast')).toContainText('Report R-0001 sent');
  const d = await app.run(() => state.damage[0]);
  expect([d.no, d.jobName, d.job, d.code, d.pid]).toEqual([
    'R-0001',
    'Sample Customer',
    '1023421',
    'NOT-STOCKED-PART-1',
    undefined,
  ]);
  // Inventory is untouched: no product made, no stock changed
  expect(await app.run(() => JSON.stringify(state.items))).toBe(before);
  // (v19.18.90) a report numbered 1-0001 on v19.18.89 counts as R-0001
  await app.run(() => (state.damage[0].no = '1-0001'));
  // the next report gets the next number
  await app.call('pdaDamage');
  await expect(p.locator('#f_no')).toHaveValue('R-0002');
  await app.closeAll();
  // the office's list shows the number and the job name
  await app.role('beta');
  await app.go('stock');
  await p.setViewportSize({ width: 1280, height: 800 });
  await app.run(() => setUI('inv.v', 'damaged'));
  const row = p.locator('.t-dmg tbody tr').first();
  await expect(row.locator('.d-no')).toHaveText('R-0001');
  await expect(p.locator('.t-dmg th.d-no')).toHaveText('Report No');
  await expect(row.locator('.d-job')).toContainText('Sample Customer');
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
