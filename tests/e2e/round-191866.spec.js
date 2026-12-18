// v19.18.66 (the owner's rules): Add Stock with a code already in Inventory lists nothing at the top and copies the
// code's details (description, notes, unit, group, profile type, supplier, cost and discount), never its colours,
// length, location or Stock ID; colour boxes search their cards; KL008 and KL009 show as BL and WP; the office's real
// stock is built in.
const { test, expect } = require('../helpers');

test('Add Stock: an existing code copies its details, not its colours, length or Stock ID', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const P = app.page;
  const ex = await app.run(() => {
    const x = products().find(
      (y) => y.unit == 'Meters (M)' && y.cInName && y.cInName != '-' && y.location && y.location != '-' && y.supplier
    );
    x.notes = 'Sample note';
    x.listCost = 20;
    x.discSpecial = 15;
    return { item: x.item, desc: x.desc, pid: x.pid, sup: x.supplier, group: x.group || '', mat: matOf(x.pid) };
  });
  await app.call('itemWindow', 'add');
  await P.locator('#f_item').pressSequentially(ex.item);
  await P.locator('#f_item').blur();
  await expect(P.locator('#iePick button')).toHaveCount(0);
  await expect(P.locator('#f_desc')).toHaveValue(ex.desc);
  await expect(P.locator('#f_notes')).toHaveValue('Sample note');
  await expect(P.locator('#f_unit')).toHaveValue('Meters (M)');
  await expect(P.locator('#f_group')).toHaveValue(ex.group);
  await expect(P.locator('#f_material')).toHaveValue(ex.mat);
  await expect(P.locator('#f_supplier')).toHaveValue(ex.sup);
  await expect(P.locator('#f_listCost')).toHaveValue('20');
  await expect(P.locator('#f_disc')).toHaveValue('15');
  await expect(P.locator('#f_netCost')).toHaveValue(/17/);
  // nothing that makes it a different product
  expect(await P.locator('#f_pid').inputValue()).not.toBe(ex.pid);
  await expect(P.locator('#f_cInName')).toHaveValue('');
  await expect(P.locator('#f_length')).toHaveValue('');
  // (v19.18.69, the owner's rule) it is usually kept in the same place: Location and Sub Area come with the code
  await expect(P.locator('#f_location')).not.toHaveValue('');
  // a new colour and length: saved as a new product with the copied cost
  await app.run(() => {
    pickC('cInName', 'Black (RAL 9005)', '#0a0a0a');
    pickC('cOutName', 'Black (RAL 9005)', '#0a0a0a');
  });
  await P.fill('#f_length', '3');
  await P.locator('#f_length').dispatchEvent('input');
  await P.click('#mbox [data-act=ieSave]');
  await expect(P.locator('.toast')).toContainText('Added 1');
  const made = await app.run(
    (it) =>
      products()
        .filter((y) => y.item == it && y.length == '3M')
        .map((y) => [y.supplier, y.cost, y.notes]),
    ex.item
  );
  // (v19.18.70, the owner's rule) aluminium in metres is priced by the full bar: 3M of a 6.5M bar is 3/6.5 of it
  expect(made).toEqual([[ex.sup, ex.mat == 'Aluminium' ? 7.85 : 17, 'Sample note']]);
});

test('a colour box searches its cards; one card left is picked; KL008 and KL009 show as BL and WP', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  await app.call('itemWindow', 'add');
  const P = app.page;
  const cards = P.locator('#sws_cInName .sw:visible');
  await expect(P.locator('#sws_cInName .sw:has-text("(BL) KL008")')).toHaveCount(1);
  await expect(P.locator('#sws_cInName .sw:has-text("(WP) KL009")')).toHaveCount(1);
  await P.locator('#f_cInName').pressSequentially('anthracite');
  await expect(cards).toHaveCount(3); // KL005, KL14ST and (v19.18.86) the RAL 7016 card
  await P.locator('#f_cInName').pressSequentially(' str');
  await expect(cards).toHaveCount(1);
  await P.locator('#f_cInName').press('Tab');
  await expect(P.locator('#f_cInName')).toHaveValue('KL14ST (RAL 7016MST)');
  await expect(P.locator('#sws_cInName .sw')).toHaveCount(await P.locator('#sws_cInName .sw:visible').count());
  // the short name finds its code
  await P.fill('#f_cOutName', '');
  await P.locator('#f_cOutName').pressSequentially('wp');
  await expect(P.locator('#sws_cOutName .sw:visible')).toHaveCount(1);
  await P.locator('#f_cOutName').pressSequentially('zz');
  await expect(P.locator('#sws_cOutName .sws-no')).toBeVisible();
});

test('the office’s built-in stock replaces the sample stock on a device', async ({ app }) => {
  const r = await app.run(() => {
    localStorage.removeItem('bb_sample_stock');
    const done = realStock();
    return { done, codes: [...new Set(products().map((p) => p.item))], sup: state.suppliers.map((s) => s.name) };
  });
  expect(r.done).toBe(true);
  expect(r.codes).toContain('ETC452');
  expect(r.sup.length).toBeGreaterThan(0);
});
