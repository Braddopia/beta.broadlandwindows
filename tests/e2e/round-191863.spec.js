// v19.18.63 (the owner's requests): supplier delivery days are any of Monday to Sunday; Add Stock with a code that is
// already in Inventory can make a new product with it (another colour), even when the colour is picked in the colour
// window, and the existing product is left alone.
const { test, expect } = require('../helpers');

test('Add Stock: a code already in Inventory, picked colours, makes a new product with its own Stock ID', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  const x = await app.run(() => {
    const c = {};
    products().forEach((p) => (c[p.item] = (c[p.item] || 0) + 1));
    const p = products().find((p) => c[p.item] == 1 && p.unit == 'Meters (M)');
    return { pid: p.pid, item: p.item, stock: p.stock, n: products().length };
  });
  await app.call('itemWindow', 'add');
  const P = app.page;
  await P.locator('#f_item').pressSequentially(x.item);
  await P.locator('#iePick [data-act=iePickProd]').first().click();
  await expect(P.locator('#f_pid')).toHaveValue(x.pid);
  await expect(P.locator('#iePick')).toContainText('found, adding to it');
  // the colour picked the way the colour window picks it (no typing): the window follows
  await app.run(() => {
    pickC('cInName', 'Black (RAL 9005)', '#0a0a0a');
    pickC('cOutName', 'Black (RAL 9005)', '#0a0a0a');
  });
  await expect(P.locator('#f_pid')).not.toHaveValue(x.pid);
  const newPid = await P.locator('#f_pid').inputValue();
  // (v19.18.65) the product found first gave its supplier; the new one is filled in for itself
  await expect(P.locator('#f_supplier')).toHaveValue('');
  await P.selectOption('#f_supplier', { index: 1 });
  await P.selectOption('#f_material', 'Aluminium');
  await P.fill('#f_qty', '2');
  await P.click('#mbox [data-act=ieSave]');
  await expect(P.locator('.toast')).toContainText('Added 2');
  const r = await app.run(
    ([pid, np]) => ({
      old: prod(pid).stock,
      made: !!prod(np),
      cIn: prod(np) && prod(np).cInName,
      n: products().length,
    }),
    [x.pid, newPid]
  );
  expect(r).toEqual({ old: x.stock, made: true, cIn: 'Black (RAL 9005)', n: x.n + 1 });
});

test('Add Stock: New Product With This Code clears the length and colours and gives a new Stock ID', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  const x = await app.run(() => {
    const c = {};
    products().forEach((p) => (c[p.item] = (c[p.item] || 0) + 1));
    const p = products().find((p) => c[p.item] == 1 && p.unit == 'Meters (M)');
    return { pid: p.pid, item: p.item, desc: p.desc };
  });
  await app.call('itemWindow', 'add');
  const P = app.page;
  await P.locator('#f_item').pressSequentially(x.item);
  await P.locator('#iePick [data-act=iePickProd]').first().click();
  await expect(P.locator('#f_pid')).toHaveValue(x.pid);
  await P.click('#iePick [data-act=ieNewSame]');
  await expect(P.locator('#f_pid')).not.toHaveValue(x.pid);
  await expect(P.locator('#f_length')).toHaveValue('');
  await expect(P.locator('#f_cInName')).toHaveValue('');
  await expect(P.locator('#f_item')).toHaveValue(x.item);
  await expect(P.locator('#f_desc')).toHaveValue(x.desc);
});

test('supplier Delivery Days: any of Monday to Sunday, older choices read in', async ({ app }) => {
  await app.role('beta');
  const i = await app.run(() => {
    state.suppliers[0].days = 'Tue and Thu';
    state.suppliers[0].cat = state.suppliers[0].cat || 'Profiles';
    if (!conOf(state.suppliers[0].name)) contactFromSup(state.suppliers[0].name, state.suppliers[0]);
    return 0;
  });
  await app.go('suppliers');
  await app.call('editSup', i);
  await app.page.click('#mbox .stp.wz span:nth-child(3)');
  const days = app.page.locator('#mbox .days .day');
  await expect(days).toHaveText(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  await expect(app.page.locator('#mbox .days .day.on')).toHaveText(['Tue', 'Thu']);
  await days.filter({ hasText: 'Sat' }).click();
  await days.filter({ hasText: 'Tue' }).click();
  await days.filter({ hasText: 'Mon' }).click();
  await app.page.click('#mbox [data-act=wzSave]');
  expect(await app.run(() => state.suppliers[0].days)).toBe('Mon, Thu, Sat');
});
