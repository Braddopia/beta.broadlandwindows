// v19.18.65 (the owner's report): Add Stock with a code already in Inventory takes only its code, description and
// notes, so another colour of the same profile is a new product with every other box filled in for it; and notes
// saved in Edit show straight away in the product window it came back to.
const { test, expect } = require('../helpers');

test('Add Stock: an existing code copies only its description and notes', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const P = app.page;
  const ex = await app.run(() => {
    const x = products().find((y) => y.cInName && y.cInName != '-' && y.location && y.location != '-');
    x.notes = 'Sample note';
    return { item: x.item, desc: x.desc, pid: x.pid, n: products().filter((y) => y.item == x.item).length };
  });
  await app.call('itemWindow', 'add');
  await P.locator('#f_item').pressSequentially(ex.item);
  await P.locator('#f_item').blur();
  await expect(P.locator('#f_desc')).toHaveValue(ex.desc);
  await expect(P.locator('#f_notes')).toHaveValue('Sample note');
  // nothing else of the old product: not its Stock ID, colours, length or location
  expect(await P.locator('#f_pid').inputValue()).not.toBe(ex.pid);
  await expect(P.locator('#f_cInName')).toHaveValue('');
  await expect(P.locator('#f_length')).toHaveValue('');
  await expect(P.locator('#f_location')).toHaveValue('');
  // the notes can be taken out for the new one
  await P.fill('#f_notes', '');
  await P.locator('#f_item').dispatchEvent('input');
  await expect(P.locator('#f_notes')).toHaveValue('');
});

test('Edit: notes saved show at once in the product window', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const P = app.page;
  const pid = await app.run(() => products()[0].pid);
  await app.call('viewItem', pid);
  await app.call('editItem', pid);
  await P.fill('#f_notes', 'Fresh note here');
  await P.click('#mbox [data-act=ieSave]');
  await expect(P.locator('.toast')).toContainText('saved');
  await expect(P.locator('#mbox.ie-view #f_notes')).toHaveValue('Fresh note here');
  expect(await app.run((k) => prod(k).notes, pid)).toBe('Fresh note here');
});
