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
  // (v19.18.81) Colour B (inside) comes first, then Colour A (outside)
  await expect(r.locator('.sri-c').first()).toContainText(/^B /);
  await expect(r.locator('.sri-c').nth(1)).toContainText(/^A (Anthracite|RAL 7016)/);
  await expect(r.locator('small')).toContainText('in stock');
  await expect(r.locator('small')).toContainText('Stock ID');
  const d = await app.run(() => {
    // (v19.18.72) the ring holds still
    const b = getComputedStyle(document.querySelector('.top .sb'), '::before');
    return b.animationName;
  });
  expect(d).toBe('none');
  expect(app.errors).toEqual([]);
});

test('v19.18.72: Inventory holds still, and an Exact Match row keeps a solid RGB edge', async ({ app }) => {
  await app.page.emulateMedia({ reducedMotion: 'no-preference' });
  await app.role('staff');
  await app.go('stock');
  await app.page.click('#q');
  await app.page.keyboard.type('0003');
  await expect(app.page.locator('#main tr.xhit')).toHaveCount(1);
  // the page's one-off entry settles first
  await expect(app.page.locator('#main')).not.toHaveClass(/enter/);
  await app.page.waitForTimeout(500);
  const r = await app.run(
    () =>
      new Promise((res) => {
        let n = 0;
        const mo = new MutationObserver((L) => (n += L.length));
        mo.observe(document.getElementById('main'), {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        });
        setTimeout(() => {
          mo.disconnect();
          res({ n, running: document.getAnimations().filter((a) => a.playState == 'running').length });
        }, 3000);
      })
  );
  expect(r).toEqual({ n: 0, running: 0 });
  // (v19.18.73) one smooth ring round the whole row, the width of the row; "Exact Match" is plain text
  const ring = await app.run(() => {
    const tr = document.querySelector('#main tr.xhit');
    const a = getComputedStyle(tr.querySelector('td'), '::after');
    return {
      pos: a.position,
      w: Math.abs(parseFloat(a.width) - (tr.getBoundingClientRect().width - 10)) < 2,
      tag: getComputedStyle(tr.querySelector('.xtag')).animationName,
    };
  });
  expect(ring).toEqual({ pos: 'absolute', w: true, tag: 'none' });
});

test('v19.18.73: colours sit on the first line; the row picked in the search list lights up in RGB', async ({
  app,
}) => {
  await app.role('staff');
  await app.go('stock');
  await app.page.click('#q');
  await app.page.keyboard.type('kl005 white');
  const first = app.page.locator('#sres.open .sri').first();
  await expect(first.locator('b .sri-cs .sri-c')).toHaveCount(2);
  const pid = await first.getAttribute('data-pid');
  await expect(app.page.locator('#main tr.xsel')).toHaveAttribute('data-pid', pid);
  await app.page.keyboard.press('ArrowDown');
  const second = await app.page.locator('#sres .sri').nth(1).getAttribute('data-pid');
  await expect(app.page.locator('#main tr.xsel')).toHaveAttribute('data-pid', second);
  await app.page.keyboard.press('Escape');
  await expect(app.page.locator('#main tr.xsel')).toHaveCount(0);
});

test('v19.18.74: the Inventory box takes several words typed key by key, like the top search', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  await app.page.click('#invQ');
  await app.page.keyboard.type('kl005 anthracite', { delay: 30 });
  await expect(app.page.locator('#invQ')).toHaveValue('kl005 anthracite');
  await expect(app.page.locator('#main .t-inv tbody tr')).toHaveCount(1);
  // the one product left lights up with the ring
  await expect(app.page.locator('#main tr.xsel')).toHaveCount(1);
});

test('v19.18.74: the picked search result has the RGB ring and its length badge is centred', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  await app.page.click('#q');
  await app.page.keyboard.type('kl005 white');
  const on = app.page.locator('#sres.open .sri.on');
  await expect(on).toHaveCount(1);
  expect(await app.run(() => getComputedStyle(document.querySelector('#sres .sri.on'), '::after').content)).toBe('""');
  const mid = await app.run(() => {
    const b = document.querySelector('#sres .sri.on .sri-len').getBoundingClientRect(),
      t = document.querySelector('#sres .sri.on .sri-c').getBoundingClientRect();
    return Math.abs(b.top + b.height / 2 - (t.top + t.height / 2));
  });
  expect(mid).toBeLessThan(2);
});
