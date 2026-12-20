// (v19.18.93, the owner's report) Remove Stock: the Stock ID box takes the short number on the label ("3" for 0003)
const { test, expect } = require('../helpers');

test('Remove Stock: typing the short Stock ID picks the product, digit by digit, and the stock comes off it', async ({
  app,
}) => {
  await app.role('staff');
  await app.go('stock');
  const [p1, p10, p3] = await app.run(() => ['0001', '0010', '0003'].map((id) => products().find((p) => p.pid == id)));
  await app.call('stockForm', 'remove');
  const box = app.page.locator('#f_pid');
  await expect(box).toHaveAttribute('inputmode', 'numeric');
  await box.click();
  await app.page.keyboard.type('1');
  await expect(app.page.locator('#f_item')).toHaveValue(p1.item);
  await expect(box).toHaveValue('1'); // left as typed, so the next digit still works
  await app.page.keyboard.type('0');
  await expect(app.page.locator('#f_item')).toHaveValue(p10.item);
  await box.fill('');
  await app.page.keyboard.type('3');
  await expect(app.page.locator('#f_item')).toHaveValue(p3.item);
  await app.page.fill('#f_qty', '1');
  await app.page.click('#mbox [data-act=ieSave]');
  expect(await app.run(() => products().find((p) => p.pid == '0003').stock)).toBe(p3.stock - 1);
  expect(app.errors).toEqual([]);
});
