// (v19.18.108, the owner's request) the typed signature uses a font inside the app, so it looks the same everywhere
const { test, expect } = require('../helpers');

test('guarantee certificate: the signature font is built in and loads in the print window', async ({ app }) => {
  await app.role('staff');
  await app.call('docOpen', 'guarantee', 'c:1023421');
  await app.page.fill('#dd', '2026-12-01');
  await app.page.fill('#ds', 'Sample Person');
  const [w] = await Promise.all([app.page.context().waitForEvent('page'), app.page.click('#mbox [data-act=docGo]')]);
  await expect(w.locator('.sn')).toHaveText('Sample Person');
  await expect
    .poll(() => w.evaluate(() => [...document.fonts].map((f) => f.family.replace(/"/g, '') + ' ' + f.status)))
    .toEqual(['Broadland Signature loaded']);
  expect(await w.locator('.sn').evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"Broadland Signature"/);
  expect(app.errors).toEqual([]);
});
