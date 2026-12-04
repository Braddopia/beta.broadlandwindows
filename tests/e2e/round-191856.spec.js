// v19.18.55-56: the theme, Page Background and Mac title bar colour are fixed before the first paint (early-look.js),
// and opened from the iPhone Home Screen the app is sized to the real screen height (100lvh): iOS 26 measures the
// screen short by the clock area there (WebKit bug 301108), so the app stopped above the bottom of the screen.
const { test, expect } = require('../helpers');
const fs = require('fs');
const path = require('path');

test.use({ reducedMotion: 'no-preference' });

/* records every value the page colour and the title bar setting have, from the first frame until the start screen has gone */
const watch = (p, saved) =>
  p.addInitScript((saved) => {
    try {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        Object.entries(saved || {}).forEach(([k, v]) => localStorage.setItem(k, v));
      }
    } catch (e) {}
    window.__seen = { page: [], bar: [] };
    const add = (a, v) => v && a[a.length - 1] != v && a.push(v);
    const tick = () => {
      if (document.getElementById('splash')) add(window.__seen.page, getComputedStyle(document.body).backgroundColor);
      const m = document.querySelector('meta[name=theme-color]');
      if (m && document.getElementById('splash')) add(window.__seen.bar, m.content);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, saved);

const rgb = (h) => `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5), 16)})`;

const cases = [
  { name: 'dark phone, no saved choice', scheme: 'dark', saved: {}, pgc: '#0c1422' },
  { name: 'light phone, no saved choice', scheme: 'light', saved: {}, pgc: '#e4ebf6' },
  { name: 'light phone, dark chosen in the CRM', scheme: 'light', saved: { bb_theme: 'dark' }, pgc: '#0c1422' },
  {
    name: 'dark phone, light chosen, Plain background',
    scheme: 'dark',
    saved: { bb_theme: 'light', bb_bg: 'plain' },
    pgc: '#eef2f8',
  },
];
for (const k of cases) {
  test(`${k.name}: the page and the title bar are the right colour from the first frame and never change`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: k.scheme });
    await watch(page, k.saved);
    await page.goto('file://' + path.resolve(__dirname, '..', '..', 'index.html'));
    await page.waitForFunction(() => getComputedStyle(document.getElementById('splash')).visibility == 'hidden', null, {
      timeout: 15000,
    });
    const seen = await page.evaluate(() => window.__seen);
    expect(seen.page).toEqual([rgb(k.pgc)]);
    expect(seen.bar).toEqual([k.pgc]);
    // nothing sits over the top of the start screen: it fades away to show the page behind the clock
    expect(await page.locator('#tcap').count()).toBe(0);
  });
}

test('the app is sized by --vh: the visible height in a tab, the real screen height (100lvh) from the Home Screen', async ({
  app,
}) => {
  const r = await app.run(() => {
    const css = [...document.styleSheets].flatMap((s) => {
      try {
        return [...s.cssRules];
      } catch (e) {
        return [];
      }
    });
    const sa = css
      .map((c) => c.cssText)
      .filter((t) => /display-mode:\s*standalone/.test(t))
      .join(' ');
    return {
      vh: getComputedStyle(document.documentElement).getPropertyValue('--vh').trim(),
      app: document.querySelector('.app').getBoundingClientRect().height,
      inner: innerHeight,
      sa,
      dvh: css.some((c) => c.cssText && c.cssText.includes('100dvh') && !c.cssText.includes('--vh')),
    };
  });
  expect(r.vh).toBe('100dvh');
  expect(r.app).toBe(r.inner);
  expect(r.sa).toMatch(/--vh:\s*100lvh/);
  expect(r.sa).toContain('.ov');
  expect(r.sa).toContain('#splash');
  expect(r.dvh).toBe(false);
});

test('changing the theme or Page Background sets the Mac title bar to the page colour', async ({ app }) => {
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
