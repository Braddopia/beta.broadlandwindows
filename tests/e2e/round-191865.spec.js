// v19.18.65 (the owner's report): notes saved in Edit show straight away in the product window it came back to.
// (What Add Stock copies from a code already in Inventory is in round-191866.)
const { test, expect } = require('../helpers');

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
