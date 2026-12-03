// Inventory movements, requests, alerts and the pages linked to stock, used as the owner does (Standard User),
// with an administrator only for approving. Each test is a problem found and fixed, so it stays fixed.
const { test, expect } = require('../helpers');
const fs = require('fs');

const prodOf = (app, pid) =>
  app.run((k) => {
    const r = prod(k);
    return { stock: r.stock, type: r.type, n: products().length };
  }, pid);

test('a request typed by item code is for the product in stock, and goes request, approve, receive', async ({
  app,
}) => {
  const page = app.page;
  await app.role('staff');
  await app.go('stock');
  /* a code with just one product */
  const p = await app.run(() => {
    const r = products().find((r) => r.stock > 2 && products().filter((x) => x.item == r.item).length == 1);
    return { pid: r.pid, item: r.item, stock: r.stock, n: products().length };
  });
  await page.click('#main .tools button:has-text("Request")');
  await page.fill('#f_item', p.item);
  await page.locator('#f_item').dispatchEvent('input');
  /* the product is picked: its Stock ID, not a new one */
  await expect(page.locator('#f_pid')).toHaveValue(p.pid);
  // (v19.18.25) a request picks a product already in Inventory, as Remove does
  await expect(page.locator('#iePick')).toContainText('picked');
  await page.fill('#f_qty', '4');
  await page.click('#mbox [data-act=ieSave]');
  await expect(page.locator('#toast')).toContainText('sent for approval');
  expect(await app.run(() => products().length)).toBe(p.n);
  const uid = await app.run(
    (k) => state.items.find((r) => r.pid == k && r.type == 'request' && r.reqStatus == 'Pending').uid,
    p.pid
  );

  /* a Standard User cannot approve, even by calling the action */
  await app.call('reqApprove', uid);
  expect(await app.run((u) => byUid(u).reqStatus, uid)).toBe('Pending');
  await app.closeAll();

  /* the Pending Requests tile shows the pending requests */
  await app.run(() => setUI('inv.v', 'products'));
  await page.click('#main .kpi:has-text("Pending Requests")');
  expect(await app.run(() => uiState.mov.f)).toBe('pending');
  const pend = await app.run(() => state.items.filter((r) => r.type == 'request' && r.reqStatus == 'Pending').length);
  await expect(page.locator('#main tbody tr')).toHaveCount(pend);

  /* an administrator approves */
  await app.role('beta');
  await app.go('stock');
  await page.click(`#main tbody tr:has-text("${p.item}") button:has-text("Approve") >> nth=0`);
  expect(await app.run((u) => byUid(u).reqStatus, uid)).toBe('Approved');

  /* back as a Standard User: Receive adds the stock to the same product and closes the request */
  await app.role('staff');
  await app.go('stock');
  await app.run(() => setUI('mov.f', 'request'));
  await app.run(() => setUI('inv.v', 'moves'));
  const ord = await app.run((u) => byUid(u).ord, uid);
  await page.click(`#main tbody tr:has-text("${ord}") button:has-text("Receive")`);
  await expect(page.locator('#f_qty')).toHaveValue('4');
  await page.click('#mbox [data-act=ieSave]');
  await expect(page.locator('#toast')).toContainText('Added 4');
  /* the save reaches the browser's database a moment later: reload only once it has */
  await expect
    .poll(() =>
      page.evaluate(
        (u) =>
          new Promise((ok) => {
            const o = indexedDB.open('bb_state', 1);
            o.onsuccess = () => {
              const g = o.result.transaction('s', 'readonly').objectStore('s').getAllKeys();
              g.onsuccess = () => {
                const all = o.result.transaction('s', 'readonly').objectStore('s').get(g.result[0]);
                all.onsuccess = () => {
                  const it = (JSON.parse(all.result).items || []).find((x) => x.uid == u);
                  ok(it ? it.reqStatus : '');
                };
              };
            };
          }),
        uid
      )
    )
    .toBe('Cleared');
  await page.reload();
  await page.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  expect(await app.run((u) => byUid(u).reqStatus, uid)).toBe('Cleared');
  expect((await prodOf(app, p.pid)).stock).toBe(p.stock + 4);
  expect(await app.run(() => products().length)).toBe(p.n);
});

test('Add Stock for a code in stock with a new length asks before making a second line', async ({ app }) => {
  const page = app.page;
  await app.role('staff');
  await app.go('stock');
  const p = await app.run(() => {
    const r = products().find((r) => r.supplier && products().filter((x) => x.item == r.item).length == 1);
    return { pid: r.pid, item: r.item, n: products().length };
  });
  await app.call('stockForm', 'add');
  await page.fill('#f_item', p.item);
  await page.locator('#f_item').dispatchEvent('input');
  await expect(page.locator('#f_pid')).toHaveValue(p.pid);
  /* change the length: no product matches now */
  await page.selectOption('#f_unit', 'PCS');
  await page.locator('#f_unit').dispatchEvent('change');
  await page.fill('#f_length', '99');
  await page.locator('#f_length').dispatchEvent('input');
  await page.click('#mbox [data-act=ieSave]');
  await expect(page.locator('.aski')).toContainText('Make a new product line?');
  await page.click('.aski [data-a="0"]');
  expect(await app.run(() => products().length)).toBe(p.n);
  await page.click('#mbox [data-act=ieSave]');
  await page.click('.aski [data-a="1"]');
  await expect(page.locator('#toast')).toContainText('Added 1');
  expect(await app.run(() => products().length)).toBe(p.n + 1);
});

test('Overview stock tiles open Inventory showing what they count', async ({ app }) => {
  const page = app.page;
  await app.role('staff');
  /* a filter left on from before must not hide lines */
  await app.run(() => Object.assign(uiState.inv, { f: 'nosup', q: 'zzz', v: 'products' }));
  await app.run(() => {
    state.dash = state.dash || {};
    state.dash[USER] = { k: ['low', 'out', 'req'], p: [] };
  });
  await app.go('home');
  const low = await app.run(() => products().filter(isLow).length);
  await expect(page.locator('#main .kpi:has-text("Low Stock Lines") b')).toHaveText(String(low));
  await page.click('#main .kpi:has-text("Low Stock Lines")');
  await page.click('.aski [data-a="1"]');
  expect(await app.run(() => [view, uiState.inv.v, uiState.inv.f, uiState.inv.q])).toEqual([
    'stock',
    'products',
    'reorder',
    '',
  ]);
  await expect(page.locator('#main .t-inv tbody tr')).toHaveCount(low);
  await expect(page.locator('#main .chip:has-text("Clear filters")')).toBeVisible();

  await app.go('home');
  await page.click('#main .kpi:has-text("Out Of Stock")');
  await page.click('.aski [data-a="1"]');
  const out = await app.run(() => products().filter((r) => r.stock <= 0).length);
  expect(await app.run(() => uiState.inv.f)).toBe('out');
  await expect(page.locator('#main .t-inv tbody tr')).toHaveCount(out);

  await app.go('home');
  await page.click('#main .kpi:has-text("Stock Requests")');
  await page.click('.aski [data-a="1"]');
  expect(await app.run(() => [uiState.inv.v, uiState.mov.f])).toEqual(['moves', 'pending']);
});

test('supplier window: Request Low Items counts only lines not yet requested, and the window keeps up', async ({
  app,
}) => {
  const page = app.page;
  await app.role('staff');
  /* a supplier with one low line already requested and others not */
  const name = await app.run(() => {
    const x = state.suppliers.find((x) => {
      const s = supStats(x);
      return s.need.length && s.req.length;
    });
    return x.name;
  });
  const need = await app.run((n) => supStats(state.suppliers.find((x) => x.name == n)).need.length, name);
  await app.go('suppliers');
  await page.click(`#main .supw:has-text("${name}")`);
  await expect(page.locator('#mbox .rw-bar')).toContainText(`Request Low Items (${need})`);
  await page.click('#mbox button:has-text("Request Low Items")');
  await expect(page.locator('.aski')).toContainText(new RegExp(`Create ${need} stock request`, 'i'));
  await page.click('.aski [data-a="1"]');
  await expect(page.locator('#toast')).toContainText(need == 1 ? '1 request sent' : need + ' requests sent');
  /* the window is drawn again: nothing left to request, the new requests listed */
  await expect(page.locator('#mbox .rw-bar')).not.toContainText('Request Low Items');
  const reqN = await app.run((n) => supStats(state.suppliers.find((x) => x.name == n)).req.length, name);
  await page.click('#mbox .ab-tabs button[data-t=requests]');
  await expect(page.locator('#mbox .rw-p[data-t=requests] tbody tr')).toHaveCount(reqN);
  /* Stock tab: a requested line shows its request instead of a second Request button, stock as count x unit */
  await page.click('#mbox .ab-tabs button[data-t=stock]');
  await expect(page.locator('#mbox .rw-p[data-t=stock] button:has-text("Request")')).toHaveCount(0);
  await expect(page.locator('#mbox .rw-p[data-t=stock] tbody')).toContainText('Pending');
  await expect(page.locator('#mbox .rw-p[data-t=stock] tbody')).toContainText('×');
});

test('a supplier window brought back is its own: not the contract opened before it', async ({ app }) => {
  const page = app.page;
  await app.role('staff');
  const cid = await app.run(() => state.contracts.find((c) => state.deliveries.some((d) => d.contract == c.id)).id);
  await app.openContract(cid);
  await app.closeAll();
  await app.go('suppliers');
  const name = await app.run(
    () =>
      state.suppliers.find((x) => !state.deliveries.some((d) => d.supplier == x.name && d.status != 'Received')).name
  );
  await page.click(`#main .supw:has-text("${name}")`);
  await page.click('#mbox .ab-tabs button[data-t=deliveries]');
  await expect(page.locator('#mbox .rw-p[data-t=deliveries]')).toContainText('Nothing outstanding');
  await page.click('#mbox .rw-bar button:has-text("New Delivery")');
  await page.click('#mbox .mact [data-act=closeModal]');
  await expect(page.locator('#mbox > .rw')).toHaveAttribute('data-kind', 'supplier');
  await expect(page.locator('#mbox .rw-p[data-t=deliveries]')).toContainText('Nothing outstanding');
  await expect(page.locator('#mbox .rw-p[data-t=deliveries]')).not.toContainText('for this job');
});

test('printing a cutting list: full bars out, offcuts back as their own lines worth their share of a bar', async ({
  app,
}) => {
  const page = app.page;
  await app.role('staff');
  const p = await app.run(() => {
    const r = products().find((r) => (state.cutProf || {})[r.pid] && r.stock >= 3);
    return {
      pid: r.pid,
      item: r.item,
      stock: r.stock,
      cost: r.cost,
      bar: state.cutProf[r.pid].bar,
      had: products().map((x) => x.pid),
    };
  });
  await app.go('bars');
  await page.fill('#bar_p_0_code', p.item);
  await page.locator('#bar_p_0_code').dispatchEvent('input');
  await expect(page.locator('#bar_p_0_bar')).toHaveValue(String(p.bar));
  await page.fill('#bar_c_0_0_len', '2400');
  await page.locator('#bar_c_0_0_len').dispatchEvent('input');
  await page.fill('#bar_c_0_0_qty', '2');
  await page.locator('#bar_c_0_0_qty').dispatchEvent('input');
  await expect(page.locator('#barOut_0 .bar-sum')).toContainText('× ');
  /* (v19.18.38) what the plan shows: bars needed; printing takes them out and puts the offcuts back */
  const plan = {
    bars: +(await page.locator('#barOut_0 .bar-sum').innerText()).match(/(\d+) bars?/)[1],
    offs: await app.run(() =>
      [...document.querySelectorAll('#barOut_0 .bar-s .bw')]
        .map((t) => +t.textContent.replace(/[^\d]/g, ''))
        .filter((n) => n >= state.bars.keep)
    ),
  };
  expect(plan.offs.length).toBeGreaterThan(0);
  const [w] = await Promise.all([app.nextPopup(), page.click('#main >> text=Print Cutting List')]);
  await w.close();
  await expect(page.locator('#toast')).toContainText(plan.bars + ' bar');
  expect((await prodOf(app, p.pid)).stock).toBe(p.stock - plan.bars);
  const offs = await app.run(
    (a) =>
      products()
        .filter((r) => !a.had.includes(r.pid))
        .map((r) => ({ len: r.length, stock: r.stock, cost: r.cost, linked: !!(state.cutProf || {})[r.pid] })),
    p
  );
  expect(offs.length).toBe(new Set(plan.offs).size);
  for (const o of offs) {
    const mm = parseInt(o.len, 10);
    expect(plan.offs).toContain(mm);
    expect(o.linked).toBe(false);
    expect(o.cost).toBeCloseTo((p.cost * mm) / p.bar, 2);
  }
});

test('the bell: an out of stock line says so and Open shows the product', async ({ app }) => {
  const page = app.page;
  await app.role('staff');
  const pid = await app.run(() => {
    const r = products().find((r) => r.stock > 0 && r.reorder > 0);
    prodRows(r.pid).forEach((x) => (x.stock = 0));
    store();
    return r.pid;
  });
  const item = await app.run((k) => prod(k).item, pid);
  await app.go('stock');
  await app.call('ncToggle', true);
  const row = page.locator(`#nc .nrow:has(b:text-is("${item}"))`);
  await expect(row.locator('.tag')).toHaveText('Out Of Stock');
  await expect(row).toContainText('0 ×');
  await row.locator('button:has-text("Open")').click();
  await expect(page.locator('#nc')).not.toHaveClass(/open/);
  await expect(page.locator('#mbox .ie-h')).toContainText(item);
});

test('Export CSV has the description, area and group, and blank cells for "not set"', async ({ app }) => {
  const page = app.page;
  await app.role('staff');
  await app.go('stock');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#main [data-act=invCsv]')]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  const lines = text.replace(/^\uFEFF/, '').split('\r\n');
  expect(lines[0]).toContain('"Description"');
  expect(lines[0]).toContain('"Stock-Take Area"');
  expect(lines[0]).toContain('"Product Group"');
  expect(lines[0]).not.toContain('Cost Each');
  expect(text).not.toContain(`"'-"`);
  expect(lines.length - 1).toBe(await app.run(() => products().length));
});
