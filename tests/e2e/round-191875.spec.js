// v19.18.75 (the owner's request): no Sub Area drop-downs. The box is typed: the ones already used show as you type,
// one typed in any capitals takes its saved spelling, and a new one is added to Stock Lists when saved.
const { test, expect } = require('../helpers');

test('item window: Sub Area is a typed box that lists matches and adds a new one', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const P = app.page;
  const pid = await app.run(() => products().find((p) => p.location && p.location != '-').pid);
  await app.call('itemWindow', 'edit', pid);
  const box = P.locator('#f_location');
  expect(await box.evaluate((e) => e.tagName)).toBe('INPUT');
  await box.fill('');
  await box.pressSequentially('profile');
  await expect(P.locator('#pkpop.open .pk-i').first()).toContainText('Profile Rack');
  // a new one
  await box.fill('');
  await box.pressSequentially('Z99');
  await P.click('#mbox [data-act=ieSave]');
  const r = await app.run((k) => [prod(k).location, stockLists().locs.includes('Z99')], pid);
  expect(r).toEqual(['Z99', true]);
  // an existing one in other capitals keeps its saved spelling
  await app.closeAll();
  await app.call('itemWindow', 'edit', pid);
  await P.locator('#f_location').fill('profile rack 1');
  await P.click('#mbox [data-act=ieSave]');
  expect(await app.run((k) => prod(k).location, pid)).toBe('Profile Rack 1');
  expect(app.errors).toEqual([]);
});

test('Set Sub Area for selected items is typed too', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const pids = await app.run(() =>
    products()
      .slice(0, 2)
      .map((p) => p.pid)
  );
  for (const k of pids) await app.call('invSel', k, true);
  await app.call('invSetF', 'location');
  const box = app.page.locator('#f_v');
  expect(await box.evaluate((e) => e.tagName)).toBe('INPUT');
  await box.fill('Shelf Q');
  await app.page.click('#saveBtn');
  expect(await app.run((L) => L.map((k) => prod(k).location), pids)).toEqual(['Shelf Q', 'Shelf Q']);
});

test('v19.18.76: a selected row is coloured right to the end, behind its buttons too', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const k = await app.run(() => products()[0].pid);
  await app.call('invSel', k, true);
  const c = await app.run(() => {
    const t = document.querySelector('#main tr.sel');
    return [
      getComputedStyle(t.querySelector('td.i-st')).backgroundColor,
      getComputedStyle(t.querySelector('td.ac')).backgroundColor,
    ];
  });
  expect(c[1]).toBe(c[0]);
});
