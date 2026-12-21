// v19.18.27: the delivery window asks for what it needs in order and flags anything missing or damaged To Sort Out
// until it is sorted; the next required box in any popup glows, one at a time; the supplier window is square (cards in
// pairs, Title Case labels, orders email full width), its Stock and Requests use the Products table, and its notes
// save as you type; the supplier's discount is one box.
const { test, expect } = require('../helpers');

test('delivery: the arrival checks are asked for in order; something missing flags it To Sort Out until sorted', async ({
  app,
}) => {
  const p = app.page;
  await app.role('staff');
  await app.go('deliveries');
  const id = await app.run(() => state.deliveries.find((d) => d.status != 'Received').id);
  await app.call('editDel', id);
  /* the arrival checks only show once it is marked Received */
  await expect(p.locator('#f_checkedBy')).toBeHidden();
  await p.selectOption('#f_status', 'Received');
  await expect(p.locator('#f_checkedBy')).toBeVisible();
  await expect(p.locator('#f_recvDate')).not.toHaveValue('');
  await expect(p.locator('#f_damage')).toBeHidden();
  /* asked for one at a time, in order */
  await p.click('#saveBtn');
  await expect(p.locator('#toast')).toContainText('Who checked it in?');
  await p.selectOption('#f_checkedBy', { index: 1 });
  await p.click('#saveBtn');
  await expect(p.locator('#toast')).toContainText('quality check');
  await p.selectOption('#f_qc', 'Passed');
  await p.selectOption('#f_complete', 'Some missing');
  await p.selectOption('#f_damaged', 'No');
  await expect(p.locator('#f_damage')).toBeVisible();
  await p.click('#saveBtn');
  await expect(p.locator('#toast')).toContainText('Say what is missing or damaged');
  await p.fill('#f_damage', '2 x KL005 short');
  await p.click('#saveBtn');
  await expect(p.locator('#modal')).not.toHaveClass(/open/);
  expect(await app.run((i) => dToSort(state.deliveries.find((d) => d.id == i)), id)).toBe(true);
  /* on the notifications list, and a red To Sort Out tag */
  expect(await app.run((i) => ncData().alr.some((a) => a.key == 'delsort:' + i), id)).toBe(true);
  await app.run(() => setUI('del.v', 'list'));
  /* sorted: says how, and the flag goes */
  await app.call('editDel', id);
  await expect(p.locator('#mbox h3.fsec', { hasText: 'To Sort Out' })).toBeVisible();
  await p.selectOption('#f_sorted', 'Yes');
  await p.click('#saveBtn');
  await expect(p.locator('#toast')).toContainText('Say how it was sorted');
  await p.fill('#f_sortNote', 'Replacements came, sample');
  await p.click('#saveBtn');
  await expect(p.locator('#modal')).not.toHaveClass(/open/);
  const d = await app.run((i) => {
    const x = state.deliveries.find((y) => y.id == i);
    return { s: dToSort(x), by: x.sortedBy };
  }, id);
  expect(d.s).toBe(false);
  expect(d.by).toBeTruthy();
});

test('the next required box glows, one at a time, and moves on when it is filled', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('deliveries');
  await app.call('editDel');
  await expect(p.locator('#mbox .nx-glow')).toHaveCount(1);
  await expect(p.locator('#mbox .nx-glow #f_supplier')).toHaveCount(1);
  await p.selectOption('#f_supplier', { index: 1 });
  await expect(p.locator('#mbox .nx-glow #f_items')).toHaveCount(1);
  await p.fill('#f_items', 'Sample frames');
  /* (v19.18.35) every box in turn: the glow moves on to the next empty box below, never back up to one filled */
  await expect(p.locator('#mbox .nx-glow')).toHaveCount(1);
  await expect(p.locator('#mbox .nx-glow #f_items, #mbox .nx-glow #f_supplier, #mbox .nx-glow #f_due')).toHaveCount(0);
});

test('supplier window: square cards with Title Case labels, Products-style tables, notes saved as you type', async ({
  app,
}) => {
  const p = app.page;
  await app.role('beta');
  await app.go('suppliers');
  const n = await app.run(() => state.suppliers[0].name);
  await app.call('supWin', n);
  /* (v19.18.96) the details are a preview in the Edit Supplier form's style: two sections a row */
  await expect(p.locator('#mbox .sfp')).toBeVisible();
  await expect(p.locator('#mbox .sfp .ff', { hasText: 'What They Supply' })).toHaveCount(1);
  await expect(p.locator('#mbox .sfp .ff.full', { hasText: 'Orders Email' })).toHaveCount(1);
  const t = await p
    .locator('#mbox .sfp > .sfp-s')
    .evaluateAll((L) => L.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(t[0]).toBe(t[1]);
  expect(t[2]).toBe(t[3]);
  await app.call('supTab', 'stock');
  await expect(p.locator('#mbox .sw-t.t-inv thead th').first()).toHaveText('ID');
  await app.call('supTab', 'requests');
  await expect(p.locator('#mbox .sw-r.t-inv')).toBeVisible();
  await app.call('supTab', 'notes');
  await p.fill('#swNotes', 'Ask for the trade counter, sample');
  await expect(p.locator('#swNoteSt')).toHaveText('Saved', { timeout: 3000 });
  expect(await app.run((x) => state.suppliers.find((s) => s.name == x).notes, n)).toBe(
    'Ask for the trade counter, sample'
  );
});

test('the supplier form has one discount box, in Title Case, and the item window uses it', async ({ app }) => {
  await app.role('beta');
  await app.go('suppliers');
  await app.call('editSup', 0);
  await app.page.selectOption('#f_cat', { index: 1 });
  await app.call('wzGo', 1);
  await expect(app.page.locator('#mbox #f_disc')).toHaveCount(1);
  await expect(app.page.locator('#mbox')).toContainText('General Discount (%)');
  await expect(app.page.locator('#mbox #f_discount')).toHaveCount(0);
  await app.closeAll();
  /* an older supplier with the discount kept the v19.18.26 way still works */
  await app.run(() => {
    const s = state.suppliers.find((x) => x.name == prod('0002').supplier);
    delete s.disc;
    s.discount = 15;
  });
  await app.go('stock');
  await app.call('itemWindow', 'edit', '0002');
  await expect(app.page.locator('#f_disc')).toHaveValue('15');
});
