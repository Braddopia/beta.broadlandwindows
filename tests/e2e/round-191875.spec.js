// v19.18.75 (the owner's request): no Sub Area drop-downs. The box is typed: the ones already used show as you type,
// one typed in any capitals takes its saved spelling, and a new one is added to Stock Lists when saved.
const { test, expect } = require('../helpers');

test('v19.18.77 item window: Sub Area is a drop-down like Location: search it, or add a new one', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const P = app.page;
  const pid = await app.run(() => products().find((p) => p.location && p.location != '-').pid);
  await app.call('itemWindow', 'edit', pid);
  expect(await P.locator('#f_location').evaluate((e) => e.tagName)).toBe('SELECT');
  await P.locator('#f_location').scrollIntoViewIfNeeded();
  await P.click('#f_location');
  await expect(P.locator('#pkpop.open .pk-s input')).toBeFocused();
  await P.keyboard.type('Z99');
  await P.click('#pkpop .pk-new');
  await expect(P.locator('#f_location')).toHaveValue('Z99');
  await P.click('#mbox [data-act=ieSave]');
  const r = await app.run((k) => [prod(k).location, stockLists().locs.includes('Z99')], pid);
  expect(r).toEqual(['Z99', true]);
  expect(app.errors).toEqual([]);
});

test('v19.18.77 Set Sub Area for selected items is the same drop-down', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const pids = await app.run(() =>
    products()
      .slice(0, 2)
      .map((p) => p.pid)
  );
  for (const k of pids) await app.call('invSel', k, true);
  await app.call('invSetF', 'location');
  expect(await app.page.locator('#f_v').evaluate((e) => e.tagName)).toBe('SELECT');
  await app.page.selectOption('#f_v', 'Profile Rack 1');
  await app.page.click('#saveBtn');
  expect(await app.run((L) => L.map((k) => prod(k).location), pids)).toEqual(['Profile Rack 1', 'Profile Rack 1']);
});

test('v19.18.77: Colour B (inside) comes before Colour A (outside); Our Cost hint is short', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const th = await app.run(() =>
    [...document.querySelectorAll('#main .t-inv thead th')].map((t) => t.innerText.trim())
  );
  expect(th.indexOf('Colour B')).toBe(th.indexOf('Colour A') - 1);
  const td = await app.run(() => [...document.querySelector('#main .t-inv tbody tr').children].map((t) => t.className));
  expect(td.findIndex((c) => c.includes('i-cb'))).toBe(td.findIndex((c) => c.includes('i-ca')) - 1);
  await app.call('itemWindow', 'add');
  await expect(app.page.locator('#f_netCost')).toHaveAttribute('placeholder', 'Auto');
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
