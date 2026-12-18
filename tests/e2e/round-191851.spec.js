// v19.18.51: colour codes scroll straight through KL into SEN and CWD (the range button follows, and jumps); the note
// on Report Damaged sits evenly between its two boxes; the phone's top strip is the start screen's navy while it
// shows, then the page colour as it starts to fade.
const { test, expect } = require('../helpers');

test('phone: scrolling the colours runs from KL into SEN then CWD, and the range button follows', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 402, height: 874 });
  await app.role('staff');
  await app.go('stock');
  await app.call('pdaDamage');
  const w = p.locator('#sws_cInName'),
    row = w.locator('.sws-r');
  await expect(w.locator('.sws-rh')).toHaveText(['KL', 'SEN', 'CWD', 'RAL']);
  // every range is in the list, none hidden
  expect(await w.locator('.sw:visible').count()).toBe(56 + 213);
  await expect(w).toHaveAttribute('data-g', 'KL');
  const top = (r) =>
    row.evaluate((e, r) => e.querySelector(`.sw[data-g=${r}]`).offsetTop - e.querySelector('.sw').offsetTop, r);
  await row.evaluate((e, y) => (e.scrollTop = y + 30), await top('SEN'));
  await expect(w).toHaveAttribute('data-g', 'SEN');
  await expect(w.locator('.sws-gs:not(.sws-fin) .sgt.on')).toHaveText('SEN');
  await row.evaluate((e, y) => (e.scrollTop = y + 30), await top('CWD'));
  await expect(w).toHaveAttribute('data-g', 'CWD');
  // (v19.18.86) the RAL colours come last
  await row.evaluate((e) => (e.scrollTop = e.scrollHeight));
  await expect(w).toHaveAttribute('data-g', 'RAL');
  // a range button jumps the list to that range
  await w.locator('.sgt', { hasText: 'KL' }).click();
  await expect.poll(() => row.evaluate((e) => e.scrollTop)).toBeLessThan(5);
  await expect(w).toHaveAttribute('data-g', 'KL');
  // the tray never spills sideways
  expect(await row.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  expect(app.errors).toEqual([]);
});

test('a colour box holding a SEN code opens scrolled to SEN', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const pid = await app.run(() => products()[0].pid);
  await app.call('editItem', pid);
  await app.page.click('#sws_cInName .sw[data-tip^=SEN028]');
  await app.page.click('#mbox [data-act=ieSave]');
  await app.page.waitForTimeout(300);
  await app.call('editItem', pid);
  await expect(app.page.locator('#sws_cInName')).toHaveAttribute('data-g', 'SEN');
  await expect.poll(() => app.page.locator('#sws_cInName .sws-r').evaluate((e) => e.scrollTop)).toBeGreaterThan(50);
});

test('Report Damaged: the note sits evenly between Stock ID and Product Code', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 402, height: 874 });
  await app.role('staff');
  await app.go('stock');
  await app.call('pdaDamage');
  await p.fill('#f_code', 'NEWPART7');
  await expect(p.locator('#dmgNote')).toBeVisible();
  const g = await app.run(() => {
    const id = document.querySelector('#f_pid').closest('.ff').getBoundingClientRect(),
      n = document.querySelector('#dmgNote').getBoundingClientRect(),
      cd = document.querySelector('#f_code').closest('.ff').getBoundingClientRect();
    return [Math.round(n.top - id.bottom), Math.round(cd.top - n.bottom)];
  });
  expect(Math.abs(g[0] - g[1])).toBeLessThanOrEqual(1);
});
