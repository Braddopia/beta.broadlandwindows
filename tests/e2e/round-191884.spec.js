// (v19.18.84, the owner's request) taller colour previews; the Structured finishes show a grain
const { test, expect } = require('../helpers');

test('colour box: KL14ST and KL15ST show a grain, and every preview is taller', async ({ app }) => {
  await app.role('beta');
  await app.go('stock');
  const pid = await app.run(() => products()[0].pid);
  await app.call('editItem', pid);
  const tx = app.page.locator('#sws_cInName i.tx');
  await expect(tx).toHaveCount(2);
  for (const c of ['KL14ST', 'KL15ST'])
    await expect(app.page.locator(`#sws_cInName .sw[data-tip^=${c}] i`)).toHaveClass('tx');
  await expect(app.page.locator('#sws_cInName .sw[data-tip^=KL005] i')).not.toHaveClass('tx');
  const look = await app.page.locator('#sws_cInName .sw[data-tip^=KL14ST] i').evaluate((i) => {
    const s = getComputedStyle(i);
    return { img: s.backgroundImage, h: i.getBoundingClientRect().height, bg: s.backgroundColor };
  });
  expect(look.img).toContain('feTurbulence');
  expect(look.bg).toBe('rgb(43, 51, 53)'); // the colour stays underneath the grain
  expect(look.h).toBeGreaterThan(32) // was about 22px;
  expect(app.errors).toEqual([]);
});
