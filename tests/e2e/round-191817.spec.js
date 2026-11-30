// v19.18.17: inventory reports. A product's Basic report has where it is kept (first and big), how many and what it
// is, no supplier and no movement history; Detailed adds them. Movement history on stock lists is Detailed only. The
// barcode sits once, in the bottom right corner of the last page.
const { test, expect } = require('../helpers');

test.beforeEach(async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
});

const open = async (app, fn, ...args) => {
  const [w] = await Promise.all([app.nextPopup(), app.call(fn, ...args)]);
  await w.waitForLoadState();
  return w;
};

test('product report: Basic leaves out the supplier and history and puts where it is kept first; Detailed adds them', async ({
  app,
}) => {
  const pid = await app.run(() => products().find((r) => r.supplier && r.location).pid);
  await app.page.locator(`#main tr:has(code:text-is("${pid}")) .i-rep`).click();
  // (v19.18.24) the choices open as a menu at the button
  await expect(app.page.locator('#fpop.open .pm-i')).toHaveText([/Basic Report/, /Detailed Report/]);
  await app.call('closeFpop');

  const b = await open(app, 'prodReport', pid, 0);
  const basic = await b.evaluate(() => ({
    text: document.body.innerText,
    firstBlock: document.querySelector('.c').firstElementChild.className,
  }));
  expect(basic.firstBlock).toBe('where');
  expect(basic.text).toMatch(/WHERE IT IS KEPT/i);
  expect(basic.text).not.toMatch(/Supplier/);
  expect(basic.text).not.toMatch(/Movement History/i);
  await b.close();

  const d = await open(app, 'prodReport', pid, 1);
  const det = await d.evaluate(() => document.body.innerText);
  expect(det).toMatch(/Supplier/);
  expect(det).toMatch(/Movement History/i);
  await d.close();
  expect(app.errors).toEqual([]);
});

test('stock lists: movement history can only be added to a Detailed report', async ({ app }) => {
  await app.call('invRep');
  await expect(app.page.locator('#rhist')).toBeDisabled();
  await app.page.check('#rdet');
  await expect(app.page.locator('#rhist')).toBeEnabled();
  await app.page.uncheck('#rdet');
  await expect(app.page.locator('#rhist')).toBeDisabled();
  await expect(app.page.locator('#rhist')).not.toBeChecked();
});

test('the barcode sits in the bottom right of the page, and Location and Area stand out on stock lists', async ({
  app,
}) => {
  await app.call('invRep');
  const w = await open(app, 'invRun', 'all');
  const r = await w.evaluate(() => {
    const pg = document.querySelector('.pg').getBoundingClientRect(),
      bc = document.querySelector('.bcode').getBoundingClientRect(),
      em = document.querySelectorAll('.dt tbody tr:first-child td.em').length;
    return {
      right: pg.right - bc.right,
      bottom: pg.bottom - bc.bottom,
      em,
      cls: document.querySelector('.pg').className,
    };
  });
  expect(r.cls).toContain('hasbc');
  expect(r.right).toBeLessThan(80); // 15mm from the right edge
  expect(r.bottom).toBeLessThan(60); // at the foot of the page
  expect(r.em).toBe(2);
  // printed: only one barcode, and the page is stretched to whole A4 pages so it is in the last page's corner
  expect(await w.locator('.bcode').count()).toBe(1);
  await w.emulateMedia({ media: 'print' });
  await expect
    .poll(() => w.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.pg')).minHeight)))
    .toBeGreaterThan(1000);
  await w.close();
});
