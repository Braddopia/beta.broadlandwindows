// v19.18.53 (the owner's decision): the top of the screen is back to how it was up to v19.18.46. The phone's status
// bar and the Mac app's title bar are navy, set once in the page and the app manifests, and never changed while the
// app runs (a change showed late, after the page had appeared).
const { test, expect } = require('../helpers');
const fs = require('fs');
const path = require('path');

test.use({ reducedMotion: 'no-preference' });

test('the status bar is navy from the start and never changes: start screen, light, dark, every background', async ({
  app,
}) => {
  const p = app.page;
  const bar = p.locator('meta[name=theme-color]');
  await expect(bar).toHaveAttribute('content', '#012b59');
  await expect(p.locator('meta[name=apple-mobile-web-app-status-bar-style]')).toHaveCount(0);
  await expect(p.locator('meta[name=apple-mobile-web-app-capable]')).toHaveCount(0);
  // through the start screen's fade
  await p.waitForTimeout(3000);
  await expect(bar).toHaveAttribute('content', '#012b59');
  for (const th of ['light', 'dark']) {
    await app.call('setTh', th);
    for (const bg of ['aurora', 'glow', 'plain']) {
      await app.run((bg) => {
        document.body.dataset.bg = bg;
      }, bg);
      await expect(bar).toHaveAttribute('content', '#012b59');
    }
  }
  expect(app.errors).toEqual([]);
});

test('the app manifests use the same navy', async () => {
  for (const f of ['manifest.webmanifest', 'manifest-mac.webmanifest']) {
    const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8'));
    expect([m.theme_color, m.background_color]).toEqual(['#012b59', '#ffffff']);
  }
});
