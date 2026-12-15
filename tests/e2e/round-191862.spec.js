// v19.18.62 (the owner's requests): a new product's code and description are typed in capitals; a product in metres
// has no M in its quantity box; no "cut from full bars?" question; suppliers can always get past step 1 and jump to
// any step (discounts) from the start.
const { test, expect } = require('../helpers');

test('new product: capitals as typed, no M in the quantity, aluminium in metres goes to the optimiser by itself', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  await app.call('itemWindow', 'add');
  const p = app.page;
  await p.locator('#f_item').pressSequentially('abc-123');
  await expect(p.locator('#f_item')).toHaveValue('ABC-123');
  await p.locator('#f_desc').pressSequentially('outer frame 70mm');
  await expect(p.locator('#f_desc')).toHaveValue('OUTER FRAME 70MM');
  await p.selectOption('#f_unit', 'Meters (M)');
  await p.fill('#f_length', '4');
  await expect(p.locator('#f_qty').locator('xpath=..').locator('span')).toHaveText('');
  await expect(p.locator('#f_isBar')).toHaveCount(0);
  await p.selectOption('#f_material', 'Aluminium');
  await p.fill('#f_cInName', 'White');
  await p.fill('#f_cOutName', 'White');
  const sup = await app.run(() => state.suppliers[0].name);
  await p.selectOption('#f_supplier', sup);
  await p.fill('#f_qty', '3');
  await p.click('#mbox [data-act=ieSave]');
  const r = await app.run(() => {
    const x = products().find((y) => y.item == 'ABC-123');
    return x && { desc: x.desc, stock: x.stock, bar: (state.cutProf[x.pid] || {}).bar };
  });
  expect(r).toEqual({ desc: 'OUTER FRAME 70MM', stock: 3, bar: 4000 });
});

test('a supplier made from the Inventory window can be edited past step 1, and gets a Contact Book card', async ({
  app,
}) => {
  await app.role('beta');
  await app.run(() => {
    state.suppliers.push({ name: 'Sample Bars Ltd' });
  });
  await app.go('suppliers');
  const i = await app.run(() => state.suppliers.findIndex((s) => s.name == 'Sample Bars Ltd'));
  await app.call('editSup', i);
  await app.page.selectOption('#f_cat', { index: 1 });
  await app.page.click('#mbox [data-act=wzStep][data-args="[1]"]');
  await expect(app.page.locator('#f_discProfile')).toBeVisible();
  await app.page.fill('#f_discProfile', '12.5');
  await app.page.click('#mbox [data-act=wzSave]');
  const r = await app.run(() => ({
    disc: state.suppliers.find((s) => s.name == 'Sample Bars Ltd').discProfile,
    card: !!state.contacts.find((c) => c.co == 'Sample Bars Ltd' && c.type == 'Supplier'),
  }));
  expect(r).toEqual({ disc: 12.5, card: true });
});

test('a new supplier takes what the contact already says, and can jump to Account for its discounts', async ({
  app,
}) => {
  await app.role('beta');
  await app.run(() => {
    state.suppliers = [];
    state.contacts = state.contacts.filter((c) => c.type != 'Supplier');
  });
  await app.go('suppliers');
  await app.page.click('[data-act="editSup"]');
  const P = app.page;
  await P.fill('#c_co', 'Sample Profiles Ltd');
  await P.fill('#c_name', 'Sam Sample');
  await P.fill('#c_role', 'Sales');
  await P.selectOption('#c_cat', { index: 2 });
  const cat = await P.locator('#c_cat').inputValue();
  await P.fill('#mbox input[placeholder="Phone number"]', '01632 960000');
  await P.fill('#mbox input[placeholder=Email]', 'orders@sample.example.com');
  await P.fill('#c_addr', '1 Sample Road');
  await P.fill('#c_town', 'Sampletown');
  await P.fill('#c_pc', 'NR1 1AA');
  await P.click('#mbox .mact button:last-child');
  await expect(P.locator('#f_cat')).toHaveValue(cat);
  await expect(P.locator('#f_address')).toHaveValue('1 Sample Road, Sampletown, NR1 1AA');
  // straight to Account (discounts) without going through the steps in order
  await P.click('#mbox .stp.wz span:nth-child(2)');
  await expect(P.locator('#f_discComp')).toBeVisible();
  await P.fill('#f_discComp', '20');
  await P.click('#mbox [data-act=wzSave]');
  expect(await app.run(() => state.suppliers.map((s) => [s.name, s.cat, s.discComp]))).toEqual([
    ['Sample Profiles Ltd', cat, 20],
  ]);
});
