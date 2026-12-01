// v19.18.28: the product window's glow goes top to bottom through every box; on Remove it starts on the Stock ID and
// then the quantity; number boxes have no up/down arrows (they covered the unit); suppliers have Profile, Component
// and General discounts, and a product takes the one for its kind.
const { test, expect } = require('../helpers');

const glowing = (app) =>
  app.run(() => {
    const g = document.querySelector('#mbox .nx-glow');
    return g ? g.querySelector('input,select,textarea').id : '';
  });

test('adding a product: the glow goes down the boxes in order, top to bottom', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'add');
  await expect.poll(() => glowing(app)).toBe('f_item');
  await p.fill('#f_item', 'SAMPLE-NEW');
  await expect.poll(() => glowing(app)).toBe('f_desc');
  await p.fill('#f_desc', 'Sample part');
  await expect.poll(() => glowing(app)).not.toBe('f_desc');
  /* then on down the window, not jumping to a required box further down */
  const next = await glowing(app);
  const tops = await app.run(
    (id) => [document.querySelector('#f_desc'), document.getElementById(id)].map((e) => e.getBoundingClientRect().top),
    next
  );
  expect(tops[1]).toBeGreaterThan(tops[0]);
  expect(next).not.toBe('f_supplier');
});

test('removing: the Stock ID glows first, then the quantity; number boxes have no arrows over the unit', async ({
  app,
}) => {
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'remove');
  await expect.poll(() => glowing(app)).toBe('f_pid');
  await app.closeAll();
  await app.call('stockForm', 'remove', '0006');
  await expect.poll(() => glowing(app)).toBe('f_qty');
  expect(await app.run(() => getComputedStyle(document.querySelector('#f_qty')).appearance)).toBe('textfield');
});

test('suppliers have Profile, Component and General discounts; a product takes the one for its kind', async ({
  app,
}) => {
  const p = app.page;
  await app.role('beta');
  const sup = await app.run(() => prod('0002').supplier);
  await app.run((n) => {
    Object.assign(
      state.suppliers.find((s) => s.name == n),
      { discProfile: 20, discComp: 5, disc: 10 }
    );
    delete state.suppliers.find((s) => s.name == n).discount;
  }, sup);
  await app.go('stock');
  /* a profile (sold in 6.5M bars) takes the profile discount */
  await app.call('itemWindow', 'edit', '0002');
  await expect(p.locator('#f_disc')).toHaveValue('20');
  await app.closeAll();
  /* a component takes the component discount, and General when that is empty */
  /* 0006: a gasket sold by the metre, from the same supplier */
  const comp = '0006';
  await app.call('itemWindow', 'edit', comp);
  await expect(p.locator('#f_disc')).toHaveValue('5');
  await app.closeAll();
  await app.run((n) => (state.suppliers.find((s) => s.name == n).discComp = 0), sup);
  await app.call('itemWindow', 'edit', comp);
  await expect(p.locator('#f_disc')).toHaveValue('10');
  await app.closeAll();
  /* the supplier window shows all three */
  await app.go('suppliers');
  await app.call('supWin', sup);
  for (const t of ['Profile Discount', 'Component Discount', 'General Discount'])
    await expect(p.locator('#mbox .sw-d .rf', { hasText: t })).toHaveCount(1);
});
