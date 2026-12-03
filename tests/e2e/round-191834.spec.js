// v19.18.34: on a phone (iPhone 7 size) the CRM is a basic warehouse PDA: one big check-stock box and four big buttons.
const { test, expect } = require('../helpers');

test('phone: the warehouse screen has a check-stock box and four big buttons, one under the other', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 375, height: 667 });
  await app.role('staff');
  await app.go('stock');
  await expect(p.locator('#main .pda-head h1')).toHaveText('Warehouse');
  await expect(p.locator('#main .pda-b b')).toHaveText(['Scan Barcode', 'Add Stock', 'Remove Stock', 'Request Stock']);
  const r = await app.run(() => {
    const B = [...document.querySelectorAll('#main .pda-b')].map((b) => b.getBoundingClientRect());
    return {
      w: Math.min(...B.map((b) => b.width)),
      h: Math.min(...B.map((b) => b.height)),
      col: B.every((b, i) => !i || b.top > B[i - 1].bottom - 1),
      sw: document.documentElement.scrollWidth,
    };
  });
  expect(r.w).toBeGreaterThan(320);
  expect(r.h).toBeGreaterThanOrEqual(80);
  expect(r.col).toBe(true);
  expect(r.sw).toBeLessThanOrEqual(375);
  /* the top bar keeps only the menu and the bell */
  expect(
    await app.run(() =>
      ['#mnb', '#bell', '#sb', '#thb', '#helpBtn'].map((s) => !!document.querySelector(s).offsetParent)
    )
  ).toEqual([true, true, false, false, false]);
});

test('phone: typing a code shows its stock big, with Add and Remove for that item', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 375, height: 667 });
  await app.role('staff');
  await app.go('stock');
  await p.fill('#pdaQ', 'esp-h');
  await expect(p.locator('#pdaRes .pda-hit').first()).toContainText('ESP-H');
  await expect(p.locator('#pdaQ')).toBeFocused();
  await p.locator('#pdaRes .pda-s.r').first().click();
  await expect(p.locator('#mbox h2')).toContainText('Remove');
  await app.closeAll();
  await p.fill('#pdaQ', 'nothing-like-this');
  await expect(p.locator('#pdaRes')).toContainText('Nothing in stock matches');
});

test('phone: the CRM opens on the warehouse screen; a computer still opens on Home', async ({ app }) => {
  await app.page.setViewportSize({ width: 375, height: 667 });
  expect(await app.run(() => HOME())).toBe('stock');
  await app.page.setViewportSize({ width: 1280, height: 800 });
  expect(await app.run(() => HOME())).toBe('home');
});
