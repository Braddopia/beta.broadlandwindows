// (v19.18.117, the owner's request) KL001 and KL003 match the printed colour guide; SEN003 shows its closest RAL
const { test, expect } = require('../helpers');

test('colour box: KL001 and KL003 have the new swatches, SEN003 shows its closest RAL but is still Sand', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('stock');
  const pid = await app.run(() => products()[0].pid);
  await app.call('editItem', pid);
  const card = (c) => app.page.locator(`#sws_cInName .sw[data-tip^=${c}]`);
  await expect(card('KL001').locator('i')).toHaveCSS('background-color', 'rgb(247, 226, 199)');
  await expect(card('KL003').locator('i')).toHaveCSS('background-color', 'rgb(19, 68, 98)');
  await expect(card('SEN003')).toContainText('RAL 7048M');
  const fits = await card('SEN003')
    .locator('small')
    .last()
    .evaluate((e) => e.scrollWidth <= e.clientWidth);
  expect(fits).toBe(true);
  await card('SEN003').click();
  await expect(app.page.locator('#f_cInName')).toHaveValue('SEN003 (Sand)');
  // typing the RAL itself still gives the RAL, not SEN003
  await app.page.fill('#f_cInName', '7048m');
  await app.page.locator('#f_cInName').blur();
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7048M');
  expect(app.errors).toEqual([]);
});

test('products saved with the old KL001 and KL003 swatches get the new ones; other colours stay', async ({ app }) => {
  const r = await app.run(() => {
    const [a, b] = state.items;
    Object.assign(a, { cInName: 'KL001 (RAL 1015M)', cIn: '#e6d690', cOutName: 'KL003 (RAL 5011M)', cOut: '#231A24' });
    Object.assign(b, { cInName: 'KL001 (RAL 1015M)', cIn: '#123456', cOutName: 'KL005 (RAL 7016M)', cOut: '#231a24' });
    reSwatch();
    return [a.cIn, a.cOut, b.cIn, b.cOut];
  });
  expect(r).toEqual(['#f7e2c7', '#134462', '#123456', '#231a24']);
});
