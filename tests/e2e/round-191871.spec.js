// v19.18.71 (the owner's requests, finishing Standard mode): Stock Value in place of the Out Of Stock card; Colour A/B
// say "Typically Outside/Inside" on hover; Inventory search results show the length, both colours, stock and place;
// the search bar's colours flow at one steady speed.
const { test, expect } = require('../helpers');

test('Standard: the Stock Value card replaces Out Of Stock', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const k = await app.run(() => [...document.querySelectorAll('#main .kpi small')].map((x) => x.innerText.trim()));
  expect(k).toContain('Stock Value');
  expect(k).not.toContain('Out Of Stock');
});

test('Colour A and B say which side they typically are', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  await expect(app.page.locator('#main .t-inv th.i-ca')).toHaveAttribute('title', 'Typically Outside');
  await expect(app.page.locator('#main .t-inv th.i-cb')).toHaveAttribute('title', 'Typically Inside');
  await expect(app.page.locator('#main .t-inv td.i-ca').first()).toHaveAttribute('title', /^Typically Outside/);
  await expect(app.page.locator('#main .t-inv td.i-cb').first()).toHaveAttribute('title', /^Typically Inside/);
});

test('an Inventory search result shows its length, both colours, stock, place and Stock ID', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  await app.page.click('#q');
  await app.page.keyboard.type('kl005 anthracite');
  const r = app.page.locator('#sres.open .sri .sri-p').first();
  await expect(r).toBeVisible();
  await expect(r.locator('.sri-len')).toHaveText('6.5M');
  await expect(r.locator('.sri-c')).toHaveCount(2);
  await expect(r.locator('.sri-c').first()).toContainText('A Anthracite');
  await expect(r.locator('small')).toContainText('in stock');
  await expect(r.locator('small')).toContainText('Stock ID');
  const d = await app.run(() => {
    const b = getComputedStyle(document.querySelector('.top .sb'), '::before');
    return b.animationDuration;
  });
  expect(d).toBe('6s');
  expect(app.errors).toEqual([]);
});
