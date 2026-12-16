// v19.18.81 (the owner's requests): stock search understands sizes, codes, colour names and which side a colour is
// on, in the Inventory box and the top search; search results show Colour B (inside) before Colour A (outside).
const { test, expect } = require('../helpers');

test('"85mm cill white (wp) inside grey(kl005) outside" finds that cill and not the one the other way round', async ({
  app,
}) => {
  await app.role('staff');
  await app.run(() => {
    const base = state.items.find((r) => r.pid == products()[0].pid);
    [
      ['9901', '(WP) KL009 (SA018E)', 'KL005 (RAL 7016M)'],
      ['9902', 'KL005 (RAL 7016M)', '(WP) KL009 (SA018E)'],
    ].forEach(([pid, cInName, cOutName]) => {
      const r = { ...base, uid: 'u' + pid, pid, item: 'ETC999', desc: '85MM CILL', len: null };
      delete r._meta;
      stockRows.add(Object.assign(r, { cInName, cOutName, cIn: '', cOut: '' }));
    });
    store();
  });
  const P = app.page,
    Q = '85mm cill white (wp) inside grey(kl005) outside',
    pids = (sel) => P.locator(sel).evaluateAll((l) => l.map((e) => e.dataset.pid));
  await app.go('stock');
  // the Inventory box
  for (const [q, want] of [
    [Q, ['9901']],
    ['etc999 kl005', ['9901', '9902']],
  ]) {
    await P.fill('#invQ', q);
    await P.dispatchEvent('#invQ', 'input');
    await expect.poll(() => pids('#main .t-inv tbody tr[data-pid]').then((l) => l.sort())).toEqual(want);
  }
  // the top search: the same cill, Colour B before Colour A
  await P.fill('#invQ', '');
  await P.dispatchEvent('#invQ', 'input');
  await P.click('#q');
  await P.keyboard.type(Q);
  await expect(P.locator('#sres.open .sri[data-pid]').first()).toHaveAttribute('data-pid', '9901');
  expect(await pids('#sres .sri[data-pid]')).not.toContain('9902');
  const sides = await P.locator('#sres .sri[data-pid]').first().locator('.sri-c').allTextContents();
  expect(sides.map((t) => t.trim()[0])).toEqual(['B', 'A']);
});
