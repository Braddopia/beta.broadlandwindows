// v19.18.16: dark blue number circles, links that stay in their boxes, a light Panel Optimiser board in day mode, the
// Fitting tab's new boxes (all six fitters, days, completed on, On Site) and the Office Ref always in view.
const { test, expect } = require('../helpers');

test.beforeEach(async ({ app }) => {
  await app.role('staff');
  await app.page.setViewportSize({ width: 1440, height: 900 });
});

test('number circles are the brand dark blue with white numbers, day and night', async ({ app }) => {
  for (const theme of ['light', 'dark']) {
    await app.call('setTh', theme);
    await app.openContract('1023421');
    const c = await app.page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('#mbox .abg-t b'), '::before');
      return [s.backgroundColor, s.color];
    });
    expect(c, theme).toEqual(['rgb(3, 78, 162)', 'rgb(255, 255, 255)']);
    await app.call('closeAllModals');
  }
  expect(app.errors).toEqual([]);
});

test('a long website or email stays inside its box in the supplier window', async ({ app }) => {
  await app.go('suppliers');
  await app.run(() => {
    const s = state.suppliers[0];
    s.url = 'https://www.example-profiles-trade-portal.co.uk/accounts/ordering/login?ref=sample';
    s.email = 'accounts.department.orders@profiles.example.com';
  });
  await app.call('supOpen', await app.run(() => state.suppliers[0].name));
  const r = await app.run(() =>
    [...document.querySelectorAll('#mbox .rf.calc output a')].map((a) => {
      const o = a.closest('output').getBoundingClientRect(),
        b = a.getBoundingClientRect();
      return b.right <= o.right + 1 && b.height < 30 && !!a.title;
    })
  );
  expect(r.length).toBeGreaterThan(1);
  expect(r.every(Boolean)).toBe(true);
  expect(app.errors).toEqual([]);
});

test('Panel Optimiser board is light in day mode', async ({ app }) => {
  await app.call('setTh', 'light');
  await app.run(() => {
    cutData().parts = [
      { label: 'Side', L: 720, W: 560, qty: 2, turn: true },
      { label: 'Shelf', L: 764, W: 540, qty: 3, turn: true },
    ];
  });
  await app.go('cutting');
  expect(await app.run(() => getComputedStyle(document.querySelector('#main .cut-b')).backgroundColor)).toBe(
    'rgb(233, 238, 246)'
  );
});

test('Fitting tab: six fitters, days needed, completed on and On Site; they save', async ({ app }) => {
  await app.openContract('1023421');
  await app.call('recTab', 'fitting');
  for (let i = 1; i <= 6; i++) await expect(app.page.locator('#f_fitter' + i)).toBeVisible();
  for (const k of [
    'fitDays',
    'fitDone',
    'signUp',
    'signUpDate',
    'signDown',
    'signDownDate',
    'skip',
    'skipNote',
    'signedOff',
    'signedOffDate',
  ])
    await expect(app.page.locator('#f_' + k)).toBeVisible();
  await app.page.fill('#f_fitDays', '2');
  await app.page.fill('#f_fitDone', '2026-11-20');
  await app.page.check('#f_signUp');
  await app.page.fill('#f_skipNote', 'Skip on the drive');
  await app.page.click('#mbox .rw-bar >> text=/^Save$/');
  const c = await app.run(() => state.contracts.find((x) => x.id == '1023421'));
  expect([String(c.fitDays), c.fitDone, !!c.signUp, c.skipNote]).toEqual([
    '2',
    '2026-11-20',
    true,
    'Skip on the drive',
  ]);
  expect(app.errors).toEqual([]);
});

test('Office Ref is in the main Contract card and at the top of the window', async ({ app }) => {
  await app.run(() => (state.contracts.find((x) => x.id == '1023421').officeRef = 'Sample Builders: Phase 2'));
  await app.openContract('1023421');
  await expect(app.page.locator('#mbox .rw-hc .rw-oref')).toContainText('Sample Builders: Phase 2');
  await expect(app.page.locator('#mbox .abd-l .abg-plain #f_officeRef')).toBeVisible();
  // the figures stay on the right of the heading
  const r = await app.run(() => {
    const h = document.querySelector('#mbox .rw-h').getBoundingClientRect(),
      k = document.querySelector('#mbox .rw-hk').getBoundingClientRect();
    return k.left > h.left + h.width / 2;
  });
  expect(r).toBe(true);
  expect(app.errors).toEqual([]);
});
