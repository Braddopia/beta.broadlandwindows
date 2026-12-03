// v19.18.25: the owner's follow-ups. The item window never scrolls as a whole (only the form does); the
// different-barcode tick is centred in its box; Request only picks a product already in Inventory; a manager's stock
// take shows the system figures, laid out like the Inventory list, with up and down buttons and numbers only; the
// update window shows the moment the screen saver closes.
const { test, expect } = require('../helpers');

test('Add Stock: the window stays put (only the form scrolls) and the barcode tick sits in the middle of its box', async ({
  app,
}) => {
  const p = app.page;
  await p.setViewportSize({ width: 1440, height: 900 });
  await app.role('staff');
  await app.go('stock');
  await app.call('itemWindow', 'add');
  await p.mouse.move(600, 100);
  for (let i = 0; i < 6; i++) await p.mouse.wheel(0, 400);
  await p.waitForTimeout(200);
  expect(
    await app.run(() => [
      document.querySelector('#mbox').scrollTop,
      document.querySelector('#mbox').scrollHeight - document.querySelector('#mbox').clientHeight,
    ])
  ).toEqual([0, 0]);
  const [bx, cb] = await Promise.all([
    p.locator('#f_barcode').boundingBox(),
    p.locator('label:has(#bcx)').boundingBox(),
  ]);
  expect(Math.abs(bx.y + bx.height / 2 - (cb.y + cb.height / 2))).toBeLessThan(1.5);
  await expect(p.locator('#f_reorder')).not.toHaveAttribute('placeholder', /.+/);
});

test('Request: only a product already in Inventory; a new code is refused, no new product is made', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  const n = await app.run(() => products().length);
  await p.click('#main .head button:has-text("Request")');
  await expect(p.locator('#f_pid')).toHaveValue('');
  await expect(p.locator('#ieSub')).toContainText('then pick the product');
  await p.fill('#f_item', 'SAMPLE-NOT-THERE');
  // (v19.18.43) nothing picked: every box but the Stock ID and item code stays locked
  await expect(p.locator('#f_qty')).not.toBeEditable();
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('Only a product already in Inventory can be requested');
  expect(await app.run(() => products().length)).toBe(n);
  expect(await app.run(() => state.items.some((r) => r.item == 'SAMPLE-NOT-THERE'))).toBe(false);
});

test('stock take, manager: system figures shown, rows like Inventory, up and down buttons, numbers only', async ({
  app,
}) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  await app.run(() => setUI('inv.v', 'take'));
  await p.click('text=Start Stock Take');
  await p.click('#mbox >> text=Save');
  await expect(p.locator('#main .tk-t thead th')).toContainText([
    'ID',
    'Item',
    'Location',
    'Colours',
    'Unit',
    'In Stock',
    'Diff',
    'Cost Each',
    'Value Before',
    'Value After',
    'Value Diff',
    '',
    'Counted By',
    'Counted',
  ]);
  const row = p.locator('#main .tk-t tbody tr').first(),
    pid = await row.locator('input.cnt').getAttribute('data-pid');
  await expect(row.locator('td.i-id code')).toHaveText(pid);
  await row.locator('.cnt-st button').first().click();
  await row.locator('.cnt-st button').first().click();
  await expect.poll(() => app.run((k) => openTake().counts[k].q, pid)).toBe(2);
  await p.locator('#main .tk-t tbody tr').first().locator('.cnt-st button').last().click();
  await expect.poll(() => app.run((k) => openTake().counts[k].q, pid)).toBe(1);
  const box = p.locator('#main .tk-t tbody tr').first().locator('input.cnt');
  await box.fill('');
  await box.pressSequentially('1a2e+');
  await expect(box).toHaveValue('12');
  /* a Standard User still counts blind */
  await app.role('staff');
  await app.go('stock');
  await expect(p.locator('#main .tk-t thead th:has-text("In Stock")')).toHaveCount(0);
});

test('the update window shows within a second of the screen saver closing', async ({ app }) => {
  await app.call('saverTry');
  await expect(app.page.locator('#saver.on')).toHaveCount(1);
  await app.call('showUpdate', { version: '99.5.0', notes: [] });
  await expect(app.page.locator('#updWin')).toHaveCount(0);
  /* the saver ignores the first moment (the click that opened it) */
  await app.page.waitForTimeout(800);
  await app.page.keyboard.press('Escape');
  await expect(app.page.locator('#saver.on')).toHaveCount(0);
  await expect(app.page.locator('#updWin')).toBeVisible({ timeout: 2500 });
});
