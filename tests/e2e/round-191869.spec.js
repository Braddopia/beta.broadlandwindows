// v19.18.69 (the owner's report): Add Stock with a code already in Inventory starts from the regular cost before the
// discount (worked back from what we pay when it was never kept), not from our cost with the discount taken off again;
// it takes the Location and Sub Area too; a new product keeps its regular cost; and nothing on the page behind the
// window keeps changing (the search hint redrew the blurred glass, which flickered).
const { test, expect } = require('../helpers');

test('Add Stock from a code: regular cost before the discount, same Location and Sub Area', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const P = app.page;
  const ex = await app.run(() => {
    const x = products().find((y) => y.unit == 'Meters (M)' && y.supplier && y.cInName && y.cInName != '-');
    const s = state.suppliers.find((y) => y.name == x.supplier);
    Object.assign(s, { disc: 42.5, discProfile: 42.5, discComp: 42.5 });
    prodRows(x.pid).forEach((r) => {
      r.cost = 121.19;
      delete r.listCost;
      r.discSpecial = null;
      r.area = 'Red Container';
      r.location = 'R13';
    });
    return { item: x.item };
  });
  await app.call('itemWindow', 'add');
  await P.locator('#f_item').pressSequentially(ex.item);
  await P.locator('#f_item').blur();
  await expect(P.locator('#f_listCost')).toHaveValue('210.77');
  await expect(P.locator('#f_disc')).toHaveValue('42.5');
  await expect(P.locator('#f_netCost')).toHaveValue(/121\.19/);
  await expect(P.locator('#f_area')).toHaveValue('Red Container');
  await expect(P.locator('#f_location')).toHaveValue('R13');
  // a new colour and length: the cost stays right, and the regular cost is kept on the new product
  await app.run(() => {
    pickC('cInName', 'Black (RAL 9005)', '#0a0a0a');
    pickC('cOutName', 'Black (RAL 9005)', '#0a0a0a');
  });
  await P.fill('#f_length', '3');
  await P.locator('#f_length').dispatchEvent('input');
  await P.locator('#f_length').dispatchEvent('change');
  // (v19.18.70, the owner's rule) 3M of a 6.5M aluminium bar costs 3/6.5 of the bar, less the discount
  await expect(P.locator('#f_netCost')).toHaveValue(/55\.94/);
  await P.click('#mbox [data-act=ieSave]');
  await expect(P.locator('.toast')).toContainText('Added 1');
  const made = await app.run(
    (it) =>
      products()
        .filter((y) => y.item == it && y.length == '3M')
        .map((y) => [y.cost, y.listCost, y.area, y.location]),
    ex.item
  );
  expect(made).toEqual([[55.94, 210.77, 'Red Container', 'R13']]);
});

test('the search hint stays still while a window is open', async ({ app }) => {
  test.setTimeout(30000);
  await app.role('beta');
  await app.go('stock');
  await app.call('itemWindow', 'add');
  const before = await app.page.locator('#q').getAttribute('placeholder');
  await app.page.waitForTimeout(8000);
  expect(await app.page.locator('#q').getAttribute('placeholder')).toBe(before);
});
