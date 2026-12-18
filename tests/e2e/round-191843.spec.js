// v19.18.43: the owner's colour sheet in every colour box (KL, SEN, CWD with their RAL, pointed-at swatch read out),
// "Same As Tag 1" on Job Stock Tags, the unit picked rather than assumed, "Our cost each" locked, Remove Stock locked
// until a product is found (and its barcode matching it), the Change Log showing the newest version only, and phone
// footer buttons sharing the width.
const { test, expect } = require('../helpers');

test('colour boxes offer the KL, SEN and CWD codes; picking one writes its code and RAL', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'add');
  const w = p.locator('#sws_cInName');
  await expect(w).toHaveAttribute('data-g', 'KL');
  // WW is gone, KL017 is new, KL008 and KL009 carry BL and WP
  const tips = await app.run(() => [...document.querySelectorAll('#sws_cInName .sw')].map((b) => b.dataset.tip));
  expect(tips.some((t) => /^WW\b/.test(t))).toBe(false);
  expect(tips).toContain('KL017 · Agate Grey · RAL 7038M');
  expect(tips).toContain('(BL) KL008 · Black · RAL 9005M');
  expect(tips).toContain('(WP) KL009 · SA018E');
  expect(tips.filter((t) => /^SEN/.test(t)).length).toBe(24);
  expect(tips.filter((t) => /^CWD/.test(t)).length).toBe(15);
  // (v19.18.51) every range is in one scrolling list; a range button jumps to its range
  // (v19.18.86) then a RAL tab with every RAL colour
  await expect(w.locator('.sw:not([data-g=RAL])')).toHaveCount(56);
  await expect(w.locator('.sw[data-g=RAL]')).toHaveCount(213);
  await w.locator('.sgt', { hasText: 'CWD' }).click();
  await expect(w).toHaveAttribute('data-g', 'CWD');
  // picking a swatch writes the code with its RAL (v19.18.46: no read-out when one is pointed at)
  await w.locator('.sgt', { hasText: 'KL' }).click();
  await w.locator('.sw[data-tip^=KL005]').click();
  await expect(p.locator('#f_cInName')).toHaveValue('KL005 (RAL 7016M)');
  await expect(w.locator('.sw.on')).toHaveCount(1);
  // the tray sits clear of the box above it
  const gap = await app.run(
    () =>
      document.querySelector('#sws_cInName').getBoundingClientRect().top -
      document.querySelector('#f_cInName').getBoundingClientRect().bottom
  );
  expect(gap).toBeGreaterThanOrEqual(10);
  // typing a code or short name writes it out
  await p.fill('#f_cOutName', 'bl');
  await p.dispatchEvent('#f_cOutName', 'change');
  await expect(p.locator('#f_cOutName')).toHaveValue('(BL) KL008 (RAL 9005M)');
  await p.fill('#f_cOutName', 'sen002');
  await p.dispatchEvent('#f_cOutName', 'change');
  await expect(p.locator('#f_cOutName')).toHaveValue('SEN002 (Beige)');
  await expect(p.locator('#sws_cOutName')).toHaveAttribute('data-g', 'SEN');
  expect(app.errors).toEqual([]);
});

test('Job Stock Tags: "Same As Tag 1" takes its job number and name, and follows it', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('tags');
  await expect(p.locator('#tag_0_same')).toHaveCount(0);
  await p.fill('#tag_0_jobNo', '1023421');
  await expect(p.locator('#tag_0_jobName')).toHaveValue('SAMPLE CUSTOMER E');
  await p.fill('#tag_0_cIn', 'KL005');
  await p.click('#main .jt-tab.add');
  await p.check('#tag_1_same');
  await expect(p.locator('#tag_1_jobNo')).toHaveValue('1023421');
  await expect(p.locator('#tag_1_jobName')).toHaveValue('SAMPLE CUSTOMER E');
  await expect(p.locator('#tag_1_jobNo')).not.toBeEditable();
  // its own colour
  await p.fill('#tag_1_cIn', 'KL008');
  await expect(p.locator('#tagPv_1')).toContainText('1023421');
  // tag 1 changes: tag 2 follows
  await p.click('#main .jt-tab >> nth=0');
  await p.fill('#tag_0_jobName', 'SAMPLE JOB');
  const t = await app.run(() => state.jobTags.list.map((x) => [x.jobNo, x.jobName, x.cIn]));
  expect(t).toEqual([
    ['1023421', 'SAMPLE JOB', 'KL005'],
    ['1023421', 'SAMPLE JOB', 'KL008'],
  ]);
  // untick: the boxes can be typed in again
  await p.click('#main .jt-tab >> nth=1');
  await p.uncheck('#tag_1_same');
  await expect(p.locator('#tag_1_jobNo')).toBeEditable();
  await expect(p.locator('#main .jt-tab').nth(1)).toContainText('1023421');
  expect(app.errors).toEqual([]);
});

test('item window: the unit is picked, not assumed; "Our cost each" is a locked figure', async ({ app }) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  await app.call('stockForm', 'add');
  await expect(p.locator('#f_unit')).toHaveValue('');
  await expect(p.locator('#f_unit option').first()).toHaveText('-');
  await expect(p.locator('label[for=f_unit] .rq')).toHaveCount(1);
  await expect(p.locator('#f_netCost')).toHaveAttribute('readonly', '');
  await expect(p.locator('#f_netCost')).toHaveAttribute('tabindex', '-1');
  await expect(p.locator('#f_netCost')).toHaveCSS('cursor', 'not-allowed');
  await p.fill('#f_listCost', '10');
  await expect(p.locator('#f_netCost')).toHaveValue(/10/);
  expect(app.errors).toEqual([]);
});

test("Remove Stock: every box is locked until a Stock ID or item code is found; the barcode is that product's", async ({
  app,
}) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'remove');
  await expect(p.locator('#f_pid')).toBeEditable();
  await expect(p.locator('#f_item')).toBeEditable();
  for (const id of ['#f_qty', '#f_desc', '#f_barcode', '#f_cInName']) await expect(p.locator(id)).not.toBeEditable();
  await expect(p.locator('#f_unit')).toBeDisabled();
  const r = await app.run(() => {
    const x = products().find((q) => q.barcode && q.barcode != q.item) || products()[0];
    return { pid: x.pid, bc: x.barcode || x.item };
  });
  await p.fill('#f_pid', r.pid);
  await expect(p.locator('#f_barcode')).toHaveValue(r.bc);
  await expect(p.locator('#f_qty')).toBeEditable();
  await expect(p.locator('#f_desc')).not.toBeEditable();
  // a second product picked: its barcode, not the last one's
  const r2 = await app.run((a) => {
    const x = products().find((q) => q.pid != a);
    return { pid: x.pid, bc: x.barcode || x.item };
  }, r.pid);
  await p.fill('#f_pid', r2.pid);
  await expect(p.locator('#f_barcode')).toHaveValue(r2.bc);
  // cleared: locked again
  await p.fill('#f_pid', '');
  await expect(p.locator('#f_qty')).not.toBeEditable();
  expect(app.errors).toEqual([]);
});

test('Change Log shows only the newest version; phone footers share the width', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('settings');
  await app.call('changeLog');
  await expect(p.locator('#mbox .chlog .updw-rel')).toHaveCount(1);
  await app.closeAll();
  await p.setViewportSize({ width: 375, height: 667 });
  await app.go('stock');
  await app.call('stockForm', 'add');
  const b = await app.run(() =>
    [...document.querySelectorAll('#mbox .mact > .btn')].map((e) => {
      const r = e.getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.top)];
    })
  );
  expect(b.length).toBe(2);
  expect(Math.abs(b[0][0] - b[1][0])).toBeLessThanOrEqual(1);
  expect(b[0][1]).toBe(b[1][1]);
  const span = await app.run(() => {
    const m = document.querySelector('#mbox .mact').getBoundingClientRect(),
      L = [...document.querySelectorAll('#mbox .mact > .btn')].map((e) => e.getBoundingClientRect());
    return [L[0].left - m.left, m.right - L[1].right];
  });
  expect(Math.abs(span[0] - span[1])).toBeLessThanOrEqual(1);
  expect(app.errors).toEqual([]);
});
