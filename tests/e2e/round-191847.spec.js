// v19.18.47: phones and tablets: nothing sits under the notch / Dynamic Island or the side insets.
// (v19.18.53: the status bar itself is back to how it was up to v19.18.46: see round-191853.spec.js)
const { test, expect } = require('../helpers');

// the test browser has no notch: give it the insets an iPhone with a Dynamic Island reports
const island = (app) =>
  app.run(() => {
    const r = document.documentElement.style;
    r.setProperty('--safe-t', '62px');
    r.setProperty('--safe-b', '34px');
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
