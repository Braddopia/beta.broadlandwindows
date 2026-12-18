// v19.18.78 (the owner's requests): a RAL colour carries its finish, "RAL 7021M" (M Matt), typed or picked, and the
// columns show the RAL, not its name; SEN and CWD colours are in number order; the same bar in another Sub Area is its
// own product.
const { test, expect } = require('../helpers');

test('typing 7021m in a colour box gives RAL 7021M; the column shows RAL 7021M', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const P = app.page;
  const pid = await app.run(() => products()[0].pid);
  await app.call('itemWindow', 'edit', pid);
  await P.fill('#f_cOutName', '7021m');
  await P.dispatchEvent('#f_cOutName', 'change');
  await expect(P.locator('#f_cOutName')).toHaveValue('RAL 7021M');
  await P.click('#mbox [data-act=ieSave]');
  await app.closeAll();
  const cell = await app.run(
    (k) =>
      [...document.querySelectorAll('#main .t-inv tbody tr')]
        .find((t) => t.dataset.pid == k)
        .querySelector('td.i-ca')
        .innerText.trim(),
    pid
  );
  expect(cell).toBe('RAL 7021M');
  expect(
    await app.run(() => [
      colShort('Black Grey (RAL 7021)'),
      colShort('White (RAL 9016)'),
      colShort('KL005 (RAL 7016M)'),
    ])
  ).toEqual(['RAL 7021', 'RAL 9016', 'KL005']);
});

test('the colour picker writes the RAL with its finish', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  await app.call('itemWindow', 'add');
  await app.call('cpOpen', 'cInName');
  await app.page.fill('#cpRal', '7021');
  await app.page.dispatchEvent('#cpRal', 'input');
  // (v19.18.86) the finish is pill buttons, Matt to start with
  await expect(app.page.locator('#cpFin .sgt.on')).toHaveText('M');
  await app.page.click('#cpFin .sgt[data-fin="S"]');
  await app.page.click('#cpop [data-act=cpUse]');
  await expect(app.page.locator('#f_cInName')).toHaveValue('RAL 7021S');
});

test('SEN and CWD colour cards are in number order', async ({ app }) => {
  const r = await app.run(() =>
    ['SEN', 'CWD'].map((g) => CODES.filter((c) => c[0].startsWith(g)).map((c) => +c[0].slice(g.length)))
  );
  for (const L of r) expect(L).toEqual([...L].sort((a, b) => a - b));
});

test('the same bar in another Sub Area is a new product of its own', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const P = app.page;
  const x = await app.run(() => {
    const p = products().find(
      (y) => y.unit == 'Meters (M)' && y.location && y.location != '-' && y.cInName && y.cInName != '-'
    );
    return {
      pid: p.pid,
      item: p.item,
      len: p.length,
      cin: p.cInName,
      cout: p.cOutName,
      area: p.area,
      loc: p.location,
      n: products().length,
    };
  });
  await app.call('itemWindow', 'add');
  await P.locator('#f_item').pressSequentially(x.item);
  await P.locator('#f_item').blur();
  await app.run((x) => {
    pickC('cInName', x.cin, '#ffffff');
    pickC('cOutName', x.cout, '#ffffff');
  }, x);
  await P.fill('#f_length', String(x.len).replace(/m$/i, ''));
  await P.dispatchEvent('#f_length', 'input');
  // same everything: found
  await expect(P.locator('#f_pid')).toHaveValue(x.pid);
  // another Sub Area: a new Stock ID
  await app.run(() => {
    const s = document.querySelector('#f_location');
    s.add(new Option('Z77', 'Z77'));
    s.value = 'Z77';
    s.dispatchEvent(new Event('change'));
  });
  await expect(P.locator('#f_pid')).not.toHaveValue(x.pid);
  await P.click('#mbox [data-act=ieSave]');
  await expect(P.locator('.toast')).toContainText('Added');
  expect(await app.run((it) => products().filter((p) => p.item == it && p.location == 'Z77').length, x.item)).toBe(1);
  expect(await app.run(() => products().length)).toBe(x.n + 1);
});

test('the colour ranges stay in their order: KL, then SEN, then CWD', async ({ app }) => {
  const r = await app.run(() => [...new Set(CODES.map((c) => c[0].replace(/\d.*/, '')))]);
  expect(r).toEqual(['KL', 'SEN', 'CWD']);
});
