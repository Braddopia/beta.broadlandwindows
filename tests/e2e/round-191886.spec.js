// (v19.18.86, the owner's request) RAL colours have their own tab in every colour box, and the finish (M, S, G, ST,
// MST or none) is picked on pill buttons, there and in the colour picker, instead of a drop-down
const { test, expect } = require('../helpers');

test('colour box: the RAL tab picks a RAL with its finish, and the box opens on it again', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const pid = await app.run(() => products()[0].pid);
  await app.call('editItem', pid);
  const w = app.page.locator('#sws_cInName');
  // (v19.18.87, the owner's report) the finish sits in the top row beside the tabs, only while RAL is open
  await expect(w.locator('.sws-t .sws-fin')).toBeHidden();
  await w.locator('.sws-t .sgt:has-text("RAL")').click();
  await expect(w).toHaveAttribute('data-g', 'RAL');
  await expect(w.locator('.sws-t .sws-fin')).toBeVisible();
  await expect(w.locator('.sws-fin .sgt.on')).toHaveText('M');
  await expect(w.locator('.sws-r .sws-fin')).toHaveCount(0);
  await w.locator('.sw[data-ral="7016"]').click();
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7016M'); // Matt unless another finish is picked
  await w.locator('.sws-fin .sgt[data-fin="ST"]').click();
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7016ST');
  await expect(w.locator('.sw.on')).toHaveAttribute('data-ral', '7016');
  // typed with its finish: the finish lights up
  await app.page.fill('#f_cInName', '7021g');
  await app.page.locator('#f_cInName').dispatchEvent('change');
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7021G');
  await expect(w.locator('.sws-fin .sgt.on')).toHaveText('G');
  // the picker's finish is the same pills, no drop-down
  await app.page.locator('#cb_cInName').click();
  await expect(app.page.locator('#cpop select')).toHaveCount(0);
  await expect(app.page.locator('#cpFin .sgt.on')).toHaveText('G');
  await app.page.locator('#cpFin .sgt[data-fin="MST"]').click();
  await app.page.locator('#cpop [data-act=cpUse]').click();
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7021MST');
  await app.page.click('#mbox [data-act=ieSave]');
  await app.call('editItem', pid);
  await expect(app.page.locator('#sws_cInName')).toHaveAttribute('data-g', 'RAL');
  await expect(app.page.locator('#sws_cInName')).toHaveAttribute('data-fin', 'MST');
  await expect(app.page.locator('#sws_cInName .sw.on')).toHaveAttribute('data-ral', '7021');
  // a search finds RAL cards by number
  await app.page.fill('#f_cInName', '9005');
  await app.page.locator('#f_cInName').dispatchEvent('input');
  await expect(app.page.locator('#sws_cInName .sw[data-ral="9005"]')).toBeVisible();
  expect(app.errors).toEqual([]);
});
