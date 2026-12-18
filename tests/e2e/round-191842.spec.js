// v19.18.42: the phone pop-ups checked box by box: 16px box text (no iPhone zoom), the subtitle clear of the close
// button, the scan icon inside the box on every form, the photo buttons sharing the width, no empty block under
// "No Match", and the yellow bird sun in the phone's top bar (v19.18.43: on the left, beside the menu).
const { test, expect } = require('../helpers');

test('phone: pop-ups are tidy and the sun sits beside the menu in the top bar', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 375, height: 667 });
  await p.reload();
  await p.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  await app.role('staff');
  await app.go('stock');
  // (v19.18.43, the owner's choice) the sun sits on the left, just after the menu button
  const sun = await app.run(() => {
    const s = document.querySelector('#tsun').getBoundingClientRect(),
      m = document.querySelector('#mnb').getBoundingClientRect();
    return { shown: s.width > 0, gap: s.left - m.right, mid: Math.abs(s.top + s.height / 2 - (m.top + m.height / 2)) };
  });
  expect(sun.shown).toBe(true);
  expect(sun.gap).toBeGreaterThanOrEqual(0);
  expect(sun.gap).toBeLessThanOrEqual(16);
  expect(sun.mid).toBeLessThanOrEqual(1);
  // Add Stock: the subtitle stops short of the close button; boxes are 16px; the photo buttons share the width
  await app.run(() => stockForm('add'));
  const a = await app.run(() => {
    const sub = document.querySelector('#ieSub').getBoundingClientRect(),
      x = document.querySelector('#mbox .mx').getBoundingClientRect(),
      B = [...document.querySelectorAll('#mbox .prow > .btn')].map((b) => b.getBoundingClientRect());
    return {
      clear: sub.right <= x.left,
      font: getComputedStyle(document.querySelector('#f_item')).fontSize,
      even: Math.abs(B[0].width - B[1].width) < 1 && B[0].top == B[1].top,
      rowsOk:
        document.querySelector('#mbox .ie-f').getBoundingClientRect().top >=
        document.querySelector('#mbox .ie-stats').getBoundingClientRect().bottom,
    };
  });
  expect(a).toEqual({ clear: true, font: '16px', even: true, rowsOk: true });
  await app.closeAll();
  // the damage report's Scan is an icon inside the box, like the rest of the CRM
  await app.run(() => pdaDamage());
  await expect(p.locator('#mbox .fscan #f_code')).toBeVisible();
  await expect(p.locator('#mbox .fscan-b')).toHaveCount(1); // (v19.18.89) no Stock ID box any more
  await expect(p.locator('#mbox .btn.scan')).toHaveCount(0);
  await app.closeAll();
  // No Match: just the message and its two buttons
  await app.run(() => found('NOT-A-CODE-9'));
  const h = await app.run(() => document.querySelector('#mbox .mact').getBoundingClientRect().height);
  expect(h).toBeLessThan(140);
  expect(app.errors).toEqual([]);
});
