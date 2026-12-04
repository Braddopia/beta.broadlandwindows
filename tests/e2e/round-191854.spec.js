// v19.18.54 (measured from the owner's iPhone screen recording): the iPhone took the colour of the strip behind its
// clock from the start screen, ignored the start screen fading, and only changed once it had gone, so the top caught
// up after the page. A strip (#tcap) on top of everything at the very top is navy like the start screen and turns to
// the page colour in step with the fade; the bar colour setting itself never changes while the app starts.
const { test, expect } = require('../helpers');
const fs = require('fs');
const path = require('path');

test.use({ reducedMotion: 'no-preference' });

const notch = (p) =>
  p.addInitScript(() =>
    document.addEventListener('DOMContentLoaded', () =>
      document.documentElement.style.setProperty('--safe-t', '62px')
    )
  );

for (const scheme of ['dark', 'light']) {
  test(`${scheme}: the strip at the top is navy with the start screen and fades to the page colour with it`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await notch(page);
    await page.goto('file://' + path.resolve(__dirname, '..', '..', 'index.html'));
    const cap = page.locator('#tcap');
    const bg = () => cap.evaluate((e) => getComputedStyle(e).backgroundColor);
    const bar = () =>
      page.evaluate(() => [...document.querySelectorAll('meta[name=theme-color]')].map((m) => m.content).join());
    const bar0 = await bar();
    expect(await cap.evaluate((e) => e.getBoundingClientRect().height)).toBe(62);
    expect(await bg()).toBe('rgb(0, 36, 78)');
    // the strip starts changing as the start screen starts to fade, and is the page colour when it has faded
    const at = await page.evaluate(
      () =>
        new Promise((res) =>
          document.getElementById('splash').addEventListener('animationend', (e) => {
            if (e.animationName == 'spOut') res(getComputedStyle(document.getElementById('tcap')).backgroundColor);
          })
        )
    );
    const pg = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--pgc').trim());
    const rgb = (h) => `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5), 16)})`;
    expect(at).toBe(rgb(pg));
    // nothing changed the bar colour setting while it started
    expect(await bar()).toBe(bar0);
    expect(bar0).toContain(scheme == 'dark' ? '#0c1422' : '#e4ebf6');
  });
}

test('on a computer the strip takes no room; the light/dark switch sets the Mac title bar to the page colour', async ({
  app,
}) => {
  expect(await app.run(() => document.getElementById('tcap').getBoundingClientRect().height)).toBe(0);
  await app.call('setTh', 'dark');
  await expect(app.page.locator('meta[name=theme-color]').first()).toHaveAttribute('content', '#0c1422');
  await app.call('setTh', 'light');
  await expect(app.page.locator('meta[name=theme-color]').first()).toHaveAttribute('content', '#e4ebf6');
});

test('the app manifests start the Mac and phone apps on the start screen navy with a page-coloured title bar', async () => {
  for (const f of ['manifest.webmanifest', 'manifest-mac.webmanifest']) {
    const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8'));
    expect([m.theme_color, m.background_color]).toEqual(['#0c1422', '#012b59']);
  }
});
