// (v19.18.86, the owner's request) RAL colours have their own tab in every colour box, and the finish (M, S, G, ST,
// MST or none) is picked on pill buttons, there and in the colour picker, instead of a drop-down
const { test, expect } = require('../helpers');

test('colour box: the RAL tab picks a RAL with its finish, and the box opens on it again', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const pid = await app.run(() => products()[0].pid);
  await app.call('editItem', pid);
  const w = app.page.locator('#sws_cInName');
  // (v19.18.102, the owner's request) the finish pops up under the RAL card picked, in the order M, G, S, ST, MST
  await expect(w.locator('.sws-t .sws-fin')).toHaveCount(0);
  await w.locator('.sws-t .sgt:has-text("RAL")').click();
  await expect(w).toHaveAttribute('data-g', 'RAL');
  await w.locator('.sw[data-ral="7016"]').click();
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7016M'); // Matt unless another finish is picked
  const pop = w.locator('.sws-pop');
  await expect(pop).toBeVisible();
  await expect(pop.locator('.sgt')).toHaveText(['M', 'G', 'S', 'ST', 'MST', 'None']);
  await expect(pop.locator('.sgt.on')).toHaveText('M');
  const [card, box] = await app.run(() =>
    ['#sws_cInName .sw[data-ral="7016"]', '#sws_cInName .sws-pop'].map((s) =>
      document.querySelector(s).getBoundingClientRect()
    )
  );
  expect(box.top).toBeGreaterThanOrEqual(card.bottom);
  expect(box.top - card.bottom).toBeLessThan(12);
  await pop.locator('.sgt[data-fin="ST"]').click();
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7016ST');
  await expect(w.locator('.sws-pop')).toHaveCount(0);
  await expect(w.locator('.sw.on')).toHaveAttribute('data-ral', '7016');
  // typed with its finish: the finish lights up
  await app.page.fill('#f_cInName', '7021g');
  await app.page.locator('#f_cInName').dispatchEvent('change');
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7021G');
  await expect(w).toHaveAttribute('data-fin', 'G');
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
