// v19.18.55 (measured frame by frame from the owner's iPhone recordings): the iPhone paints the strip behind its clock
// in a colour copied from the layer at the very top (#tcap) and does not follow it while it animates, so v19.18.54's
// fading strip stayed navy until the start screen had gone. Now the strip is the page colour from the first frame and
// never changes, and the theme, Page Background and Mac title bar colour are fixed before the first paint.
const { test, expect } = require('../helpers');
const fs = require('fs');
const path = require('path');

test.use({ reducedMotion: 'no-preference' });

/* records every colour the strip and the title bar setting have, from the first frame until the start screen has gone */
const watch = (p, saved) =>
  p.addInitScript((saved) => {
    try {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        Object.entries(saved || {}).forEach(([k, v]) => localStorage.setItem(k, v));
      }
    } catch (e) {}
    window.__seen = { cap: [], bar: [] };
    const add = (a, v) => v && a[a.length - 1] != v && a.push(v);
    const tick = () => {
      const c = document.getElementById('tcap');
      if (c) {
        document.documentElement.style.setProperty('--safe-t', '62px');
        add(window.__seen.cap, getComputedStyle(c).backgroundColor);
      }
      const m = document.querySelector('meta[name=theme-color]');
      if (m && document.body && document.body.dataset.theme) add(window.__seen.bar, m.content);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, saved);

const rgb = (h) => `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5), 16)})`;

const cases = [
  { name: 'dark phone, no saved choice', scheme: 'dark', saved: {}, pgc: '#0c1422' },
  { name: 'light phone, no saved choice', scheme: 'light', saved: {}, pgc: '#e4ebf6' },
  { name: 'light phone, dark chosen in the CRM', scheme: 'light', saved: { bb_theme: 'dark' }, pgc: '#0c1422' },
  { name: 'dark phone, light chosen, Plain background', scheme: 'dark', saved: { bb_theme: 'light', bb_bg: 'plain' }, pgc: '#eef2f8' },
];
for (const k of cases) {
  test(`${k.name}: the strip behind the clock and the title bar are the page colour from the first frame and never change`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: k.scheme });
    await watch(page, k.saved);
    await page.goto('file://' + path.resolve(__dirname, '..', '..', 'index.html'));
    await page.waitForFunction(() => getComputedStyle(document.getElementById('splash')).visibility == 'hidden', null, {
      timeout: 15000,
    });
    const seen = await page.evaluate(() => window.__seen);
    expect(seen.cap).toEqual([rgb(k.pgc)]);
    expect(seen.bar).toEqual([k.pgc]);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(rgb(k.pgc));
    expect(await page.locator('#tcap').evaluate((e) => e.getBoundingClientRect().height)).toBe(62);
    // the start screen's top fades out of the page colour, so the strip sits on it without a hard line
    expect(await page.evaluate(() => getComputedStyle(document.getElementById('splash')).backgroundImage)).toContain(
      rgb(k.pgc)
    );
  });
}

test('on a computer the strip takes no room; changing the theme or Page Background sets the Mac title bar to the page colour', async ({
  app,
}) => {
  expect(await app.run(() => document.getElementById('tcap').getBoundingClientRect().height)).toBe(0);
  const bar = app.page.locator('meta[name=theme-color]').first();
  await app.call('setLook', 'bg', 'aurora');
  await app.call('setTh', 'dark');
  await expect(bar).toHaveAttribute('content', '#0c1422');
  await app.call('setTh', 'light');
  await expect(bar).toHaveAttribute('content', '#e4ebf6');
  await app.call('setLook', 'bg', 'plain');
  await expect(bar).toHaveAttribute('content', '#eef2f8');
  await app.call('setLook', 'bg', 'aurora');
  await expect(bar).toHaveAttribute('content', '#e4ebf6');
});

test('the app manifests start the Mac and phone apps on the start screen navy with a page-coloured title bar', async () => {
  for (const f of ['manifest.webmanifest', 'manifest-mac.webmanifest']) {
    const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8'));
    expect([m.theme_color, m.background_color]).toEqual(['#0c1422', '#012b59']);
  }
});

test.describe('phone', () => {
  test.use({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true });
  test('scrolled colour swatches never show through above the range heading', async ({ app }) => {
    await app.call('pdaDamage');
    const r = app.page.locator('#mbox .sws-r').first();
    await expect(r).toBeVisible();
    for (const y of [37, 61, 133, 260]) {
      const leak = await r.evaluate((el, y) => {
        el.scrollTop = y;
        const top = el.getBoundingClientRect().top,
          h = [...el.querySelectorAll('.sws-rh')].find((x) => Math.abs(x.getBoundingClientRect().top - top) < 6);
        if (!h) return 'no stuck heading';
        const x = el.getBoundingClientRect().left + 40,
          hit = [];
        for (let yy = Math.floor(top) + 0.5; yy < h.getBoundingClientRect().top; yy += 0.5) {
          const e = document.elementFromPoint(x, yy);
          if (e && e.closest('.sw')) hit.push(yy);
        }
        return hit.length ? 'swatch above heading at ' + hit.join() : '';
      }, y);
      expect(leak, `scrolled ${y}px`).toBe('');
    }
  });
});
