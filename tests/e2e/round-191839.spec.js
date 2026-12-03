// v19.18.39: the phone is a simple warehouse handheld: Warehouse only, one screen with no scrolling, four big buttons
// and Report Damaged Item For Job, no Report A Problem button, and every pop-up a full-width sheet that fits.
const { test, expect } = require('../helpers');

for (const [name, w, h] of [
  ['iPhone 7', 375, 667],
  ['iPhone 16', 393, 852],
  ['iPhone 16 Pro Max', 440, 956],
]) {
  test(`phone (${name}): the Warehouse screen fits with no scrolling and no Report A Problem button`, async ({
    app,
  }) => {
    const p = app.page;
    await p.setViewportSize({ width: w, height: h });
    /* opened on the phone, as it would be: the page starts at the phone's size */
    await p.reload();
    await p.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
    await app.role('staff');
    await app.go('stock');
    await expect(p.locator('#main .pda-w')).toBeVisible();
    const r = await app.run(() => {
      const B = [...document.querySelectorAll('#main .pda-b')].map((b) => b.getBoundingClientRect());
      return {
        scrollH: document.scrollingElement.scrollHeight - innerHeight,
        scrollW: document.documentElement.scrollWidth - innerWidth,
        onScreen: B.every((b) => b.bottom <= innerHeight && b.top >= 0),
        tall: Math.min(...B.map((b) => b.height)),
        rpb: !!document.querySelector('#rpb').offsetParent,
      };
    });
    expect(r.scrollH).toBeLessThanOrEqual(1);
    expect(r.scrollW).toBeLessThanOrEqual(1);
    expect(r.onScreen).toBe(true);
    expect(r.tall).toBeGreaterThanOrEqual(64);
    expect(r.rpb).toBe(false);
    // typing swaps the buttons for the best three matches; the clear button brings them back
    await p.fill('#pdaQ', 'a');
    await expect(p.locator('#main .pda')).toBeHidden();
    expect(await p.locator('#pdaRes .pda-hit').count()).toBeLessThanOrEqual(3);
    await p.click('.pda-x');
    await expect(p.locator('#main .pda')).toBeVisible();
    // every stock pop-up is a full-width sheet with nothing hanging over an edge
    for (const fn of [
      () => stockForm('add'),
      () => stockForm('remove', products()[0].pid),
      () => stockForm('request'),
      () => pdaDamage(),
    ]) {
      await app.run(fn);
      const m = await app.run(() => {
        const b = document.querySelector('#mbox').getBoundingClientRect(),
          x = document.querySelector('#mbox');
        return {
          l: b.left,
          r: innerWidth - b.right,
          bt: innerHeight - b.bottom,
          sw: Math.max(
            0,
            ...[...x.querySelectorAll('input,select,textarea,button')]
              /* (v19.18.43) the colour swatches slide sideways inside their own row */
              .filter((e) => e.offsetParent && !e.closest('.sws-r'))
              .map((e) => e.getBoundingClientRect().right - innerWidth)
          ),
        };
      });
      expect(m.l).toBe(0);
      expect(Math.round(m.r)).toBe(0);
      expect(Math.round(m.bt)).toBe(0);
      expect(m.sw).toBeLessThanOrEqual(1);
      await app.closeAll();
    }
    expect(app.errors).toEqual([]);
  });
}

test('(v19.18.41) phone: Report Damaged Item For Job takes a typed product code and its colours, never touches stock, and tells the office', async ({
  app,
}) => {
  const p = app.page;
  await p.setViewportSize({ width: 393, height: 852 });
  await app.role('staff');
  await app.go('stock');
  const before = await app.run(() =>
    products()
      .map((r) => r.pid + ':' + r.stock)
      .join()
  );
  await p.click('#main .pda-b.d');
  await expect(p.locator('#mbox h2')).toHaveText('Report Damaged Item For Job');
  await expect(p.locator('#saveBtn')).toHaveText('Report Damage');
  // (v19.18.50) the colour swatches are cards in a grid that scrolls inside its tray, never past the window's edge
  const spill = await app.run(() =>
    [...document.querySelectorAll('#mbox .sws-r')].map((w) => w.scrollWidth - w.clientWidth)
  );
  expect(spill).toEqual([0, 0]);
  // (v19.18.50) a code that is not in Inventory is made as a new product with no stock
  await p.fill('#f_code', 'sash-horn-99');
  await p.fill('#f_desc', 'Sample sash horn');
  await p.selectOption('#f_unit', 'Each');
  await p.locator('#mbox .sws').first().locator('.sw[data-tip^=KL010]').click();
  await p.fill('#f_job', '1023421');
  await p.fill('#f_qty', '2');
  await p.fill('#f_why', 'Glass cracked');
  await p.click('#saveBtn');
  await expect(p.locator('#toast')).toContainText('damaged for job 1023421');
  const d = await app.run(() => state.damage[0]);
  expect([d.code, d.job, d.qty, d.why, d.by]).toEqual(['SASH-HORN-99', '1023421', 2, 'Glass cracked', 'Demo User']);
  expect(d.cIn).toBe('KL010 (RAL 9010M)');
  expect(
    await app.run(() =>
      products()
        .filter((r) => r.item != 'SASH-HORN-99')
        .map((r) => r.pid + ':' + r.stock)
        .join()
    )
  ).toBe(before);
  expect(await app.run(() => products().find((r) => r.item == 'SASH-HORN-99').stock)).toBe(0);
  expect(await app.run(() => state.audit[0].a)).toBe('Damaged item reported');
  // the office sees it on the bell
  await app.role('beta');
  expect(await app.run(() => ncData().alr.some((x) => x.k == 'Damaged' && /SASH-HORN-99/.test(x.t)))).toBe(true);
  expect(app.errors).toEqual([]);
});

test('a computer still shows every page and the Report A Problem button', async ({ app }) => {
  await app.page.setViewportSize({ width: 1280, height: 800 });
  await app.role('beta');
  await app.go('leads');
  expect(await app.run(() => view)).toBe('leads');
  await expect(app.page.locator('#rpb')).toBeVisible();
});
