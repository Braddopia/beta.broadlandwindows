// v19.18.37: product window: supplier card first with the supplier's discounts to pick; paint charge kept on the
// product (a request knows it); the request tick on one line; metres need the profile type; aluminium at least 1 M.
const { test, expect } = require('../helpers');

test('add product: Location And Supplier comes before Stock And Ordering; the discount lists the supplier’s discounts', async ({
  app,
}) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  const sup = await app.run(() => {
    const x = state.suppliers[0];
    Object.assign(x, { discProfile: 42.5, discComp: 30, disc: 0 });
    return x.name;
  });
  await app.call('stockForm', 'add');
  const L = await app.run(() => [...document.querySelectorAll('#mbox .ie-f legend')].map((l) => l.textContent));
  expect(L.indexOf('Location And Supplier')).toBeLessThan(L.indexOf('Stock And Ordering'));
  await p.selectOption('#f_supplier', sup);
  const opts = await app.run(() => [...document.querySelectorAll('#f_disc option')].map((o) => o.textContent));
  expect(opts).toEqual(['Profile discount 42.5%', 'Component discount 30%', 'No discount 0%']);
  /* a component (not in metres): the component discount is picked */
  await expect(p.locator('#f_disc')).toHaveValue('30');
});

test('paint charge is set on the product, and a request for it is ticked and locked; the tick is on its line', async ({
  app,
}) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  await app.call('itemWindow', 'edit', '0007');
  await p.selectOption('#f_paintCharge', 'Yes');
  await p.click('#mbox [data-act=ieSave]');
  expect(await app.run(() => prod('0007').paintCharge)).toBe('Yes');
  await app.role('staff');
  await app.call('stockForm', 'request', '0007');
  await expect(p.locator('#f_paint')).toBeChecked();
  await expect(p.locator('#f_paint')).toBeDisabled();
  const [b, l] = await app.run(() =>
    [document.querySelector('#f_paint'), document.querySelector('label[for=f_paint]')].map((e) =>
      e.getBoundingClientRect()
    )
  );
  expect(Math.abs(b.top + b.height / 2 - (l.top + l.height / 2))).toBeLessThan(6);
});

test('a product in metres needs its profile type; an aluminium profile under 1 metre is refused', async ({ app }) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  await app.call('stockForm', 'add');
  await p.fill('#f_item', 'SAMPLE-ALU');
  await p.fill('#f_desc', 'Sample aluminium profile');
  await p.selectOption('#f_unit', 'Meters (M)');
  await p.fill('#f_length', '0.5');
  await p.selectOption('#f_supplier', { index: 1 });
  await p.locator('#mbox .ff:has(#f_cInName) .sws .mini').click();
  await p.locator('#mbox .ff:has(#f_cOutName) .sws .mini').click();
  await expect(p.locator('label[for=f_material] .rq')).toHaveCount(1);
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('profile type');
  await p.selectOption('#f_material', 'Aluminium');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('at least 1 metre');
  await p.fill('#f_length', '6.5');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#modal')).not.toHaveClass(/open/);
});
