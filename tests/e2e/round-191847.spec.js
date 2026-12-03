// v19.18.47: phones and tablets: the page fills the whole screen under the status bar (as the start screen does), with
// room for the notch / Dynamic Island and the side insets; the status bar takes the page's colour, light or dark.
const { test, expect } = require('../helpers');

// the test browser has no notch: give it the insets an iPhone with a Dynamic Island reports
const island = (app) =>
  app.run(() => {
    const r = document.documentElement.style;
    r.setProperty('--safe-t', '62px');
    r.setProperty('--safe-b', '34px');
  });

test('the home-screen app draws under the status bar; the status bar is the page colour, light and dark', async ({
  app,
}) => {
  const p = app.page;
  await expect(p.locator('meta[name=apple-mobile-web-app-status-bar-style]')).toHaveAttribute(
    'content',
    'black-translucent'
  );
  await expect(p.locator('meta[name=viewport]')).toHaveAttribute('content', /viewport-fit=cover/);
  await app.call('setTh', 'light');
  await expect(p.locator('meta[name=theme-color]')).toHaveAttribute('content', '#e4ebf6');
  await app.call('setTh', 'dark');
  await expect(p.locator('meta[name=theme-color]')).toHaveAttribute('content', '#0c1422');
});

for (const [w, h] of [
  [402, 874],
  [440, 956],
  [375, 667],
  [820, 1180],
]) {
  test(`${w}x${h}: nothing sits under the Dynamic Island and the screen does not scroll`, async ({ app }) => {
    const p = app.page;
    await p.setViewportSize({ width: w, height: h });
    await app.role('staff');
    await app.go('stock');
    await island(app);
    // the page slides in when it opens: wait for it to settle
    await expect
      .poll(() => app.run(() => document.querySelector('.top').getBoundingClientRect().top))
      .toBeGreaterThanOrEqual(62);
    const r = await app.run(() => ({
      top: Math.round(document.querySelector('.top').getBoundingClientRect().top),
      page: document.documentElement.scrollHeight - innerHeight,
      wide: document.documentElement.scrollWidth - innerWidth,
    }));
    expect(r.top).toBeGreaterThanOrEqual(62);
    expect(r.page).toBeLessThanOrEqual(0);
    expect(r.wide).toBeLessThanOrEqual(0);
    // a full-screen window starts below the island too
    await app.openContract(await app.run(() => state.contracts[0].id));
    const hd = await app.run(() => Math.round(document.querySelector('#mbox .rw-h').getBoundingClientRect().top));
    expect(hd).toBeGreaterThanOrEqual(62);
    expect(app.errors).toEqual([]);
  });
}
