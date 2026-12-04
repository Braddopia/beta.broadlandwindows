// v19.18.33: click a day on the Calendar to make something on it; the site works on an iPhone 7 (Safari 15).
const fs = require('fs');
const path = require('path');
const { test, expect } = require('../helpers');

const day = (app, k) => app.call('calNew', k);

test('Calendar: a day offers Holiday, Delivery, Service Visit, Appointment, Fitting and See The Day', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('fitting');
  await app.page
    .locator('#main .cm .dc2')
    .nth(10)
    .click({ position: { x: 20, y: 60 } });
  await expect(app.page.locator('#fpop .cal-new .pm-i b')).toHaveText([
    'Holiday',
    'Delivery',
    'Service Visit',
    'Appointment',
    'Fitting',
    'See The Day',
  ]);
});

test('Calendar: each choice opens its form with the day filled in, and saves', async ({ app }) => {
  const p = app.page;
  await app.role('beta');
  await app.go('fitting');
  /* delivery */
  await day(app, '2026-11-20');
  await p.click('#fpop >> text=Delivery');
  await expect(p.locator('#f_due')).toHaveValue('2026-11-20');
  await app.closeAll();
  /* service visit */
  await day(app, '2026-11-21');
  await p.click('#fpop >> text=Service Visit');
  await app.call('wzGo', 3).catch(() => {});
  expect(await app.run(() => document.querySelector('#mbox h2').textContent)).toMatch(/New Service Call/);
  await app.closeAll();
  /* appointment */
  const lead = await app.run(() => state.leads.find((l) => !['Won', 'Lost'].includes(l.stage)).id);
  await day(app, '2026-11-23');
  await p.click('#fpop >> text=Appointment');
  await expect(p.locator('#f_d')).toHaveValue('2026-11-23');
  await p.selectOption('#f_lead', lead);
  await p.fill('#f_tm', '10:30');
  await p.click('#saveBtn');
  expect(
    await app.run((id) => (state.leads.find((l) => l.id == id).appts || []).some((a) => a.d == '2026-11-23'), lead)
  ).toBe(true);
  /* fitting */
  const cid = await app.run(() => state.contracts.find((c) => c.stage != 'Complete').id);
  await day(app, '2026-11-24');
  await p.click('#fpop >> text=Fitting');
  await p.selectOption('#f_cid', cid);
  await p.click('#saveBtn');
  expect(await app.run((id) => state.contracts.find((c) => c.id == id).fit, cid)).toBe('2026-11-24');
  /* see the day */
  await day(app, '2026-11-24');
  await p.click('#fpop >> text=See The Day');
  await expect(p.locator('#main .cal-day')).toBeVisible();
});

test('a standard user only gets what they may make', async ({ app }) => {
  await app.role('staff');
  await app.go('fitting');
  await day(app, '2026-11-20');
  await expect(app.page.locator('#fpop .cal-new .pm-i', { hasText: 'Fitting' })).toHaveCount(0);
  await expect(app.page.locator('#fpop .cal-new .pm-i', { hasText: 'Holiday' })).toHaveCount(1);
});

test('iPhone 7 (Safari 15): nothing in the app code that Safari 15 cannot read, and older fallbacks are in the styles', async () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  /* a look-behind in a pattern stops the whole app starting on Safari before 16.4 */
  expect(/\(\?<[=!]/.test(html)).toBe(false);
  /* the screen height (--vh) is 100vh unless the browser knows dvh (Safari 15.4+), and colour blends a plain colour */
  expect(html).toMatch(/:root\{--vh:100vh\}@supports \(width:1dvw\)\{:root\{--vh:100vh;--vh:100dvh\}/);
  expect(html).toMatch(/background:var\(--blue-bg\);background:color-mix/);
  /* iPhone Safari does not zoom in on boxes */
  expect(html).toMatch(/@supports \(-webkit-touch-callout:\s?none\)/);
});

test('iPhone 7 size: no page runs wider than the screen', async ({ app }) => {
  await app.page.setViewportSize({ width: 375, height: 667 });
  for (const v of [
    'home',
    'leads',
    'contracts',
    'fitting',
    'service',
    'deliveries',
    'stock',
    'tags',
    'cutting',
    'bars',
  ]) {
    await app.role(v == 'contracts' ? 'beta' : 'staff');
    await app.go(v);
    expect(await app.run(() => document.documentElement.scrollWidth), v).toBeLessThanOrEqual(375);
  }
});
