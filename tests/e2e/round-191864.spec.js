// v19.18.64 (the owner's request): adding a new product shows every box Edit does (ordering, quality check, notes),
// and all of them are saved, so a product is filled in once.
const { test, expect } = require('../helpers');

test('Add Stock: a new product is filled in once, quality check and notes included', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  await app.call('itemWindow', 'add');
  const P = app.page;
  await P.locator('#f_item').pressSequentially('NEW-77');
  await P.fill('#f_desc', 'Sample handle');
  await P.selectOption('#f_unit', 'Each');
  await P.fill('#f_length', '1');
  const sup = await app.run(() => state.suppliers[0].name);
  await P.selectOption('#f_supplier', sup);
  await P.fill('#f_qty', '5');
  await P.fill('#f_reorderQty', '20');
  await P.fill('#f_lead', '7');
  await P.selectOption('#f_qc', { index: 1 });
  await P.fill('#f_batch', 'LOT-9');
  await P.fill('#f_notes', 'Kept on the top shelf');
  const qc = await P.locator('#f_qc').inputValue();
  await P.click('#mbox [data-act=ieSave]');
  await expect(P.locator('.toast')).toContainText('Added 5');
  const r = await app.run(() => {
    const x = products().find((y) => y.item == 'NEW-77');
    return x && [x.stock, +x.reorderQty, +x.lead, x.qc, x.batch, x.notes];
  });
  expect(r).toEqual([5, 20, 7, qc, 'LOT-9', 'Kept on the top shelf']);
});
