// v19.18.35: My Details picture in the person's own colour; Remove Stock locks everything but the quantity once the
// product is picked; the glow walks every box in every window.
const { test, expect } = require('../helpers');

test('My Details: the picture has the same colour as the side menu picture', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await p.click('#meBtn');
  const [side, pop] = await app.run(() => [
    getComputedStyle(document.querySelector('#av')).backgroundImage,
    getComputedStyle(document.querySelector('#mbox .pf .av2')).backgroundImage,
  ]);
  expect(pop).toContain('gradient');
  expect(pop).toBe(side);
});

test('Remove Stock: a Stock ID that matches locks every box but the quantity, and the glow goes to the quantity', async ({
  app,
}) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'remove');
  await expect(p.locator('#mbox .nx-glow #f_pid')).toHaveCount(1);
  await p.click('#f_pid');
  await p.keyboard.type('0007');
  await expect(p.locator('#mbox .nx-glow #f_qty')).toHaveCount(1);
  const open = await app.run(() =>
    [...document.querySelectorAll('#mbox .ie-f input, #mbox .ie-f select, #mbox .ie-f textarea')]
      .filter((e) => e.offsetParent && !e.readOnly && !e.disabled)
      .map((e) => e.id)
  );
  expect(open).toEqual(['f_pid', 'f_qty']);
  /* a Stock ID that matches nothing unlocks them again */
  await p.fill('#f_pid', '99');
  await expect(p.locator('#f_item')).toBeEditable();
});

test('Remove Stock opened for one product: only the quantity to type', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'remove', '0007');
  await expect(p.locator('#mbox .nx-glow #f_qty')).toHaveCount(1);
  await expect(p.locator('#f_item')).not.toBeEditable();
  await expect(p.locator('#f_cInName')).not.toBeEditable();
});
