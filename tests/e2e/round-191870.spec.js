// v19.18.70 (the owner's requests): the cost boxes show in View and Edit for everyone (locked for staff); Inventory shows
// Colour A and Colour B in their own short columns and "Our Cost"; typing straight after Add Stock goes in the window;
// aluminium in metres is priced by the full bar; different A/B colours mean a paint charge; Backup sits in Testing Tools.
const { test, expect } = require('../helpers');

test('View and Edit show the cost boxes: worked back for admin, locked for staff', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const P = app.page;
  const pid = await app.run(() => {
    const x = products().find((y) => y.unit == 'Each' && y.supplier && +y.cost > 0);
    prodRows(x.pid).forEach((r) => {
      r.cost = 80;
      delete r.listCost;
      r.discSpecial = 20;
    });
    return x.pid;
  });
  await app.call('itemWindow', 'edit', pid);
  await expect(P.locator('#f_listCost')).toHaveValue('100');
  await expect(P.locator('#f_disc')).toHaveValue('20');
  await expect(P.locator('#f_netCost')).toHaveValue(/80/);
  await app.closeAll();
  await app.role('staff');
  await app.go('stock');
  await app.call('itemWindow', 'view', pid);
  await expect(P.locator('#f_listCost')).toBeVisible();
  await expect(P.locator('#f_netCost')).toHaveValue(/80/);
  await app.closeAll();
  await app.call('itemWindow', 'edit', pid);
  await expect(P.locator('#f_listCost')).toHaveAttribute('readonly', /.*/);
  expect(app.errors).toEqual([]);
});

test('Inventory: Colour A and Colour B in short form, and the Our Cost header', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const th = await app.run(() =>
    [...document.querySelectorAll('#main .t-inv thead th')].map((t) => t.innerText.replace(/[▲▼]/g, '').trim())
  );
  expect(th).toContain('Colour A');
  expect(th).toContain('Colour B');
  expect(th).toContain('Our Cost');
  const cells = await app.run(() => [...document.querySelectorAll('#main .t-inv td.i-ca')].map((t) => t.innerText));
  // (v19.18.78, the owner's rule) a RAL colour shows as its RAL (RAL 7021M), never its long name
  expect(cells.some((t) => /\(RAL/.test(t))).toBe(false);
  // the short form of a code colour: (WP) KL009, not its long name with the RAL
  expect(await app.run(() => colShort('White Pearl (RAL 9016)'))).toBe('RAL 9016');
});

test('typing straight after Add Stock goes into the window, not the page', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  await app.page.locator('#main button', { hasText: 'Add Stock' }).first().click();
  await expect(app.page.locator('#mbox.ie-win')).toBeVisible();
  await app.page.waitForTimeout(150);
  await app.page.keyboard.type('ABC');
  await expect(app.page.locator('#f_item')).toHaveValue('ABC');
  // the window putting the cursor there opens no list over the boxes
  await expect(app.page.locator('#q')).toHaveValue('');
});

test('aluminium in metres: a shorter length costs its share of the full bar', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const P = app.page;
  await app.call('itemWindow', 'add');
  await P.locator('#f_item').pressSequentially('TESTBAR1');
  await P.selectOption('#f_unit', 'Meters (M)');
  await P.locator('#f_unit').dispatchEvent('change');
  await P.selectOption('#f_material', 'Aluminium');
  await P.locator('#f_material').dispatchEvent('change');
  await expect(P.locator('#f_fullLen')).toBeVisible();
  await P.fill('#f_length', '3');
  await P.locator('#f_length').dispatchEvent('input');
  await P.fill('#f_fullLen', '6');
  await P.locator('#f_fullLen').dispatchEvent('input');
  await P.fill('#f_listCost', '100');
  await P.locator('#f_listCost').dispatchEvent('input');
  await expect(P.locator('#f_netCost')).toHaveValue(/50\.00/);
  await P.fill('#f_length', '6');
  await P.locator('#f_length').dispatchEvent('input');
  await expect(P.locator('#f_netCost')).toHaveValue(/100\.00/);
  // not aluminium: no full bar box, the regular cost is each
  await P.selectOption('#f_material', { index: 0 });
  await P.locator('#f_material').dispatchEvent('change');
  await expect(P.locator('#f_fullLen')).toBeHidden();
});

test('the built-in stock: shorter ETC452 lengths that carried the full bar price get their share', async ({ app }) => {
  const r = await app.run(() => {
    const M = 'Meters (M)';
    state.prodMat = { ...(state.prodMat || {}), Z1: 'Aluminium', Z2: 'Aluminium' };
    state.items.unshift(
      { pid: 'Z1', item: 'ZZBAR', unit: M, length: '6.5M', cost: 121.19, stock: 1 },
      { pid: 'Z2', item: 'ZZBAR', unit: M, length: '3M', cost: 121.19, stock: 1 }
    );
    barShareCosts();
    return [prod('Z1').cost, prod('Z2').cost, prod('Z2').fullLen];
  });
  expect(r).toEqual([121.19, 55.93, 6.5]);
});

test('A and B in different colours: the paint charge reads Yes until changed', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const P = app.page;
  await app.call('itemWindow', 'add');
  await expect(P.locator('#f_paintCharge')).toHaveValue('');
  await app.run(() => {
    pickC('cOutName', 'Black (RAL 9005)', '#0a0a0a');
    pickC('cInName', 'White (RAL 9016)', '#f1f0ea');
  });
  await expect(P.locator('#f_paintCharge')).toHaveValue('Yes');
  await app.run(() => pickC('cInName', 'Black (RAL 9005)', '#0a0a0a'));
  await expect(P.locator('#f_paintCharge')).toHaveValue('');
});

test('Download Backup and Restore live in Settings only (v19.18.83, the owner moved them out of the Admin Console)', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('settings');
  const box = app.page.locator('#main .set-c', { has: app.page.locator('h2', { hasText: 'Security And Backups' }) });
  await expect(box.locator('[data-act=backupDl]')).toBeVisible();
  await expect(box.locator('label:has-text("Choose File") input[type=file]')).toHaveCount(1);
  await app.go('admin');
  await expect(
    app.page.locator('#main [data-act=backupDl], #main [data-act=chPin], #main [data-act=editRatings]')
  ).toHaveCount(0);
});
