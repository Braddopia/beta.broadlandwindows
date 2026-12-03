// v19.18.46: Batch Add asks a new product for every box the Add Stock window needs; Inventory tabs go Products,
// Damaged, Movements, Stock Take; the Stock ID under a product window's title is in the page font; the Change Log
// reads like What's New; the colour picker has our colour codes only (no window and door finishes), and pointing at a
// swatch no longer reads it out.
const { test, expect } = require('../helpers');

test('Batch Add: an existing product needs only its code and quantity; a new one needs every box', async ({ app }) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  const n0 = await app.run(() => products().length);
  await p.click('#main button:has-text("Batch Add")');
  await expect(p.locator('#mbox .bn-rules')).toContainText('New product');
  // a new code with no description or unit is refused, and says what it is missing
  await p.fill('#bn', 'NEWPART9, 4, 2.50, Example Profiles Ltd');
  await p.click('#mbox [data-act=invNewRun]');
  await expect(p.locator('#toast')).toContainText('NEWPART9 is new, so it needs its description, unit');
  expect(await app.run(() => products().length)).toBe(n0);
  // a length in metres also needs both colours
  await p.fill('#bn', 'NEWBAR9, 2, 9.00, Example Profiles Ltd, Sample bar, Each, , 6.5M');
  await p.click('#mbox [data-act=invNewRun]');
  await expect(p.locator('#toast')).toContainText('both colours');
  // complete: added, with its description and unit
  await p.fill('#bn', 'NEWPART9, 4, 2.50, Example Profiles Ltd, Sample part, Each, door locks');
  await p.click('#mbox [data-act=invNewRun]');
  const r = await app.run(() => products().find((x) => x.item == 'NEWPART9'));
  expect([r.desc, r.unit, r.stock, r.location]).toEqual(['Sample part', 'Each', 4, 'Door Locks']);
  // an existing product: code and quantity only
  const g = await app.run(() => products().find((x) => x.item == 'GB-24'));
  await p.click('#main button:has-text("Batch Add")');
  await p.fill('#bn', 'GB-24, 3');
  await p.click('#mbox [data-act=invNewRun]');
  const g2 = await app.run((pid) => products().find((x) => x.pid == pid), g.pid);
  expect([g2.stock, g2.unit, g2.supplier, g2.cost]).toEqual([g.stock + 3, g.unit, g.supplier, g.cost]);
  expect(app.errors).toEqual([]);
});

test('Inventory tabs: Products, Damaged, Movements, Stock Take', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const t = await app.run(() =>
    [...document.querySelectorAll('#main .seg2 button')].map((b) => b.firstChild.textContent.trim())
  );
  expect(t).toEqual(['Products', 'Damaged', 'Movements', 'Stock Take']);
});

test('the Stock ID under a product window title is in the page font', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  await app.call('itemWindow', 'view', await app.run(() => products()[0].pid));
  const f = await app.run(() => [
    getComputedStyle(document.querySelector('#ieSub code.sid')).fontFamily,
    getComputedStyle(document.querySelector('#ieSub')).fontFamily,
  ]);
  expect(f[0]).toBe(f[1]);
});

test('Change Log: title, then the version and date in grey, then the notes', async ({ app }) => {
  await app.role('staff');
  await app.go('settings');
  await app.call('changeLog');
  const h = app.page.locator('#mbox .chlog h4');
  await expect(h).toHaveText(await app.run(() => new RegExp('^Version ' + APP_BUILD.replace(/\./g, '\\.') + ' · ')));
  expect(await h.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
});

test('colour picker: our colour codes only, grouped and scrolling; no read-out on a swatch', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'add');
  await app.call('cpOpen', 'cInName');
  await expect(p.locator('#cpop')).not.toContainText('Window and door finishes');
  await expect(p.locator('#cpop .cp-rg')).toHaveText(['KL', 'SEN', 'CWD']);
  await expect(p.locator('#cpop .cp-codes .cp-s')).toHaveCount(56);
  expect(await app.run(() => getComputedStyle(document.querySelector('#cpop .cp-codes')).overflowY)).toBe('auto');
  await p.locator('#cpop .cp-s:has-text("KL005")').click();
  await expect(p.locator('#f_cInName')).toHaveValue('KL005 (RAL 7016M)');
  await expect(p.locator('#sws_cInName .sws-h')).toHaveCount(0);
  expect(app.errors).toEqual([]);
});
