// v19.18.44: Inventory, Damaged (every damage report, kept to look back on); Job Stock Tags "Same As" the tag before;
// Stock Lists colour codes are the office colour sheet; phone fixes found by the sweep (record window heads, the
// contract window's columns, Inventory's four tabs).
const { test, expect } = require('../helpers');

const report = (app, done) =>
  app.run((done) => {
    state.damage = [
      {
        id: 'D-T1',
        code: 'CYL-4050',
        cIn: 'KL005 (RAL 7016M)',
        cOut: '',
        job: '1023421',
        qty: 2,
        why: 'Glass cracked',
        by: 'Fitter A',
        at: Date.now(),
        time: '09:12',
        photos: [],
        done,
      },
    ];
  }, done);

test('Inventory, Damaged: reports are kept; the office marks one Sorted and it leaves the bell', async ({ app }) => {
  const p = app.page;
  await app.role('beta');
  await report(app, false);
  await app.go('stock');
  await p.click('#main .seg2 button:has-text("Damaged")');
  await expect(p.locator('#main .seg2 button:has-text("Damaged") .cnt')).toHaveText('1');
  await expect(p.locator('#main .t-dmg tbody tr')).toHaveCount(1);
  await expect(p.locator('#main .t-dmg')).toContainText('CYL-4050');
  await expect(p.locator('#main .t-dmg')).toContainText('1023421');
  expect(await app.run(() => ncData().alr.some((x) => x.key == 'dmg:D-T1'))).toBe(true);
  await p.click('#main .t-dmg button:has-text("Mark Sorted")');
  expect(await app.run(() => state.damage[0].done)).toBe(true);
  expect(await app.run(() => ncData().alr.some((x) => x.key == 'dmg:D-T1'))).toBe(false);
  // Open is empty now; Sorted and All still have it
  await expect(p.locator('#main .t-dmg tbody tr')).toHaveCount(1);
  await expect(p.locator('#main .t-dmg .empty')).toHaveCount(1);
  await p.click('#main .chip:has-text("Sorted")');
  await expect(p.locator('#main .t-dmg')).toContainText('CYL-4050');
  await p.click('#main .t-dmg button:has-text("Reopen")');
  expect(await app.run(() => state.damage[0].done)).toBe(false);
  expect(app.errors).toEqual([]);
});

test('Inventory, Damaged: a standard user can look but not sort or delete', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await report(app, false);
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'damaged'));
  await expect(p.locator('#main .t-dmg')).toContainText('CYL-4050');
  await expect(p.locator('#main .t-dmg button')).toHaveCount(0);
  await app.run(() => dmgDone('D-T1', 1));
  expect(await app.run(() => state.damage[0].done)).toBe(false);
});

test('Job Stock Tags: each tag ticked "Same As" follows the tag before it', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('tags');
  await p.fill('#tag_0_jobNo', '1023421');
  await p.click('#main .jt-tab.add');
  await expect(p.locator('label:has(#tag_1_same)')).toHaveText(/Same As Tag 1/);
  await p.check('#tag_1_same');
  await p.click('#main .jt-tab.add');
  await expect(p.locator('label:has(#tag_2_same)')).toHaveText(/Same As Tag 2/);
  await p.check('#tag_2_same');
  await expect(p.locator('#tag_2_jobNo')).toHaveValue('1023421');
  // tag 1 changes: 2 follows 1, and 3 follows 2
  await p.click('#main .jt-tab >> nth=0');
  await p.fill('#tag_0_jobNo', '1023557');
  expect(await app.run(() => state.jobTags.list.map((t) => t.jobNo))).toEqual(['1023557', '1023557', '1023557']);
  // tag 2 unticked and given its own job: tag 3 now follows tag 2
  await p.click('#main .jt-tab >> nth=1');
  await p.uncheck('#tag_1_same');
  await p.fill('#tag_1_jobNo', '1023421');
  expect(await app.run(() => state.jobTags.list.map((t) => t.jobNo))).toEqual(['1023557', '1023421', '1023421']);
  expect(app.errors).toEqual([]);
});

test('Stock Lists colour codes are the office colour sheet; codes the office added stay', async ({ app }) => {
  const C = await app.run(() => stockLists().colours);
  expect(C.find((c) => c.code == 'KL14ST')).toEqual({ code: 'KL14ST', ral: '7016', fin: 'Matt Structured' });
  expect(C.find((c) => c.code == 'KL017')).toEqual({ code: 'KL017', ral: '7038', fin: 'Matt' });
  expect(C.some((c) => c.code == 'WW' || c.code == 'RAL2001')).toBe(false);
  // an older list: the old sheet's codes go, one the office added stays
  const L = await app.run(() => {
    state.stockLists.colours = [
      { code: 'RAL2001', ral: '2001', fin: '' },
      { code: 'ZZ9', ral: '9016', fin: 'Gloss' },
    ];
    state.colSheet44 = 0;
    colourSheet();
    return state.stockLists.colours;
  });
  expect(L.length).toBe(57);
  expect(L.some((c) => c.code == 'RAL2001')).toBe(false);
  expect(L.find((c) => c.code == 'ZZ9')).toEqual({ code: 'ZZ9', ral: '9016', fin: 'Gloss' });
  // typing a sheet code reads as the sheet writes it
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'add');
  await app.page.fill('#f_cInName', 'kl016');
  await app.page.dispatchEvent('#f_cInName', 'change');
  await expect(app.page.locator('#f_cInName')).toHaveValue('KL016 (RAL 7032M)');
});

test('phone: record window heads wrap, the contract window is one column, Inventory tabs fit', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 375, height: 667 });
  await app.role('beta');
  await app.go('contracts');
  await p.locator('#main .clk-r').first().click();
  await expect(p.locator('#mbox .rw-h')).toBeVisible();
  const r = await app.run(() => {
    const m = document.querySelector('#mbox'),
      R = m.getBoundingClientRect(),
      hk = document.querySelector('#mbox .rw-hk').getBoundingClientRect(),
      abd = document.querySelector('#mbox .abd');
    return {
      sw: m.scrollWidth - m.clientWidth,
      hk: hk.right <= R.right + 1,
      cols: abd ? getComputedStyle(abd).gridTemplateColumns.split(' ').length : 1,
    };
  });
  expect(r).toEqual({ sw: 0, hk: true, cols: 1 });
  await app.closeAll();
  await app.run(() => {
    uiState.inv.full = 1;
    setUI('inv.v', 'damaged');
  });
  await app.go('stock');
  const t = await app.run(() =>
    [...document.querySelectorAll('#main .inv-nav .seg2 button')].map(
      (b) => b.getBoundingClientRect().right <= innerWidth
    )
  );
  expect(t).toEqual([true, true, true, true]);
  expect(app.errors).toEqual([]);
});
