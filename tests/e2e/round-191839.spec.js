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
    await app.go('calendar');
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
              .filter((e) => e.offsetParent)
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

test('phone: Report Damaged Item For Job takes them out of stock and raises an alert for the office', async ({
  app,
}) => {
  const p = app.page;
  await p.setViewportSize({ width: 393, height: 852 });
  await app.role('staff');
  await app.go('stock');
  const r = await app.run(() => {
    const x = products().find((x) => x.stock >= 3);
    return { pid: x.pid, item: x.item, stock: x.stock };
  });
  await p.click('#main .pda-b.d');
  await expect(p.locator('#mbox h2')).toHaveText('Report Damaged Item For Job');
  await expect(p.locator('#saveBtn')).toHaveText('Report Damage');
  // an unknown code is refused
  await p.fill('#f_item', 'NOT-A-CODE');
  await p.fill('#f_job', '1023421');
  await p.fill('#f_qty', '2');
  await p.fill('#f_why', 'Glass cracked');
  await p.click('#saveBtn');
  await expect(p.locator('#mbox .ferr')).toContainText('not in Inventory');
  await p.fill('#f_item', r.pid);
  await p.click('#saveBtn');
  await expect(p.locator('#toast')).toContainText('damaged for job 1023421');
  const row = await app.run(() => state.items[0]);
  expect([row.pid, row.type, row.qty, row.flag, row.why, row.job]).toEqual([
    r.pid,
    'remove',
    2,
    true,
    'Damaged for job 1023421',
    '1023421',
  ]);
  expect(await app.run((pid) => prod(pid).stock, r.pid)).toBe(r.stock - 2);
  expect(await app.run(() => state.audit[0].a)).toBe('Damaged item reported');
  // the last move shows under the buttons, with Undo
  await expect(p.locator('#main .pda-last')).toContainText(r.item);
  expect(app.errors).toEqual([]);
});

test('a computer still shows every page and the Report A Problem button', async ({ app }) => {
  await app.page.setViewportSize({ width: 1280, height: 800 });
  await app.role('beta');
  await app.go('leads');
  expect(await app.run(() => view)).toBe('leads');
  await expect(app.page.locator('#rpb')).toBeVisible();
});
