// v19.18.81 (the owner's requests): stock search understands how the office talks, sizes, codes, colour names,
// and which colour is inside and which is outside; search results show Colour B (inside) before Colour A (outside).
const { test, expect } = require('../helpers');

/* two cills the same in every way but which side is white and which is grey */
async function twoCills(app) {
  return app.run(() => {
    const base = state.items.find((r) => r.pid == products()[0].pid);
    const mk = (pid, cIn, cOut) => {
      const r = JSON.parse(JSON.stringify(base));
      delete r._meta;
      Object.assign(r, {
        uid: 'uid-' + pid,
        pid,
        item: 'ETC999',
        desc: '85MM CILL',
        len: null,
        cInName: cIn,
        cOutName: cOut,
        cIn: '',
        cOut: '',
        area: 'Red Container',
        location: 'R1',
      });
      stockRows.add(r);
    };
    mk('9901', '(WP) KL009 (SA018E)', 'KL005 (RAL 7016M)');
    mk('9902', 'KL005 (RAL 7016M)', '(WP) KL009 (SA018E)');
    store();
    return true;
  });
}

const Q = '85mm cill white (wp) inside grey(kl005) outside';

test('the Inventory box finds the cill by size, colour and side, and not the one with the colours swapped', async ({
  app,
}) => {
  await app.role('staff');
  await twoCills(app);
  await app.go('stock');
  await app.page.fill('#invQ', Q);
  await app.page.dispatchEvent('#invQ', 'input');
  const rows = app.page.locator('#main .t-inv tbody tr[data-pid]');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute('data-pid', '9901');
  // the plain words still work
  await app.page.fill('#invQ', 'etc999 kl005');
  await app.page.dispatchEvent('#invQ', 'input');
  await expect(rows).toHaveCount(2);
});

test('the top search finds the same cill and shows Colour B before Colour A', async ({ app }) => {
  await app.role('staff');
  await twoCills(app);
  await app.go('stock');
  await app.page.click('#q');
  await app.page.keyboard.type(Q);
  const hits = app.page.locator('#sres.open .sri[data-pid]');
  await expect(hits.first()).toHaveAttribute('data-pid', '9901');
  expect(
    await app.run(() => [...document.querySelectorAll('#sres .sri[data-pid]')].map((e) => e.dataset.pid))
  ).not.toContain('9902');
  const sides = await hits
    .first()
    .locator('.sri-c')
    .evaluateAll((l) => l.map((e) => e.textContent.trim()[0]));
  expect(sides).toEqual(['B', 'A']);
});
