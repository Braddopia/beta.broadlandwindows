// v19.18.31: service call Visit step evenly laid out, no name offered twice; No Colour marked softly; discounts and
// reorder boxes start at 0; drop-downs that can make a new choice say nothing about it, and Enter makes it; a length
// in metres needs both colours; the Job Stock Tags preview only pulls close to it.
const { test, expect } = require('../helpers');

test('service call Visit: no note under one engineer only, a name picked is not offered again, pairs line up', async ({
  app,
}) => {
  const p = app.page;
  await app.role('beta');
  await app.go('service');
  await app.call('editCall', await app.run(() => state.calls[0].id));
  await app.call('wzGo', 3);
  await expect(p.locator('#mbox .wz-b .hint')).toHaveCount(0);
  const lead = await p.locator('#f_fitter').inputValue();
  expect(lead).not.toBe('');
  expect(
    await app.run((v) => [...document.querySelectorAll('#f_fitter2 option')].find((o) => o.value == v).hidden, lead)
  ).toBe(true);
  const top = (id) => app.run((i) => Math.round(document.getElementById(i).getBoundingClientRect().top), id);
  // (v19.18.81) measured once the window has finished opening; under load it can still be moving
  await expect.poll(async () => (await top('f_visit')) - (await top('f_visitTime'))).toBe(0);
  await expect.poll(async () => (await top('f_arrived')) - (await top('f_left'))).toBe(0);
});

test('new product: reorder level, quantity and discount start at 0; No Colour is marked softly', async ({ app }) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  await app.call('stockForm', 'add');
  for (const k of ['reorder', 'reorderQty', 'disc']) await expect(p.locator('#f_' + k)).toHaveValue('0');
  const nb = p.locator('#mbox .ff:has(#f_cInName) .sws .mini');
  await nb.click();
  expect(await nb.evaluate((e) => getComputedStyle(e).color)).not.toBe('rgb(255, 255, 255)');
});

test('a new supplier starts with discounts of 0', async ({ app }) => {
  await app.role('beta');
  await app.go('suppliers');
  await app.run(() => {
    state.contacts.push({ id: 'cx-sample', type: 'Supplier', co: 'Sample Fixings Ltd', name: 'Sample Person' });
  });
  await app.call('editSup', null, 'Sample Fixings Ltd');
  await app.page.selectOption('#f_cat', { index: 1 });
  await app.call('wzStep', 1);
  for (const k of ['discProfile', 'discComp', 'disc']) await expect(app.page.locator('#f_' + k)).toHaveValue('0');
});

test('a length in metres needs both colours before the product can be saved', async ({ app }) => {
  const p = app.page;
  await app.role('beta');
  await app.go('stock');
  await app.call('stockForm', 'add');
  await p.fill('#f_item', 'SAMPLE-PROF');
  await p.fill('#f_desc', 'Sample profile');
  await p.selectOption('#f_unit', 'Meters (M)');
  await p.fill('#f_length', '6.5');
  await p.selectOption('#f_supplier', { index: 1 });
  await expect(p.locator('label[for=f_cInName] .rq')).toHaveCount(1);
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#toast')).toContainText('Pick the colour');
  await p.locator('#mbox .ff:has(#f_cInName) .sws .sw').first().click();
  await p.locator('#mbox .ff:has(#f_cOutName) .sws .mini').click();
  /* (v19.18.37) and its profile type */
  await p.selectOption('#f_material', 'Aluminium');
  await p.click('#mbox [data-act=ieSave]');
  await expect(p.locator('#modal')).not.toHaveClass(/open/);
  expect(await app.run(() => products().some((r) => r.item == 'SAMPLE-PROF'))).toBe(true);
});

test('a drop-down that can make a new choice: no note about it; Enter on a search with no match makes it', async ({
  app,
}) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'add');
  // (v19.18.75) the Sub Area is typed now, so the Location (stock-take area) drop-down shows this
  await p.click('#f_area');
  await expect(p.locator('#pkpop .pk-s input')).toBeVisible();
  await expect(p.locator('#pkpop .pk-hint')).toHaveCount(0);
  await p.locator('#pkpop .pk-s input').fill('Sample Yard 9');
  await expect(p.locator('#pkpop .pk-new')).toBeVisible();
  await p.locator('#pkpop .pk-s input').press('Enter');
  await expect(p.locator('#f_area')).toHaveValue('Sample Yard 9');
});

test('Job Stock Tags: far from the preview (beside it) there is no pull; close to it there is', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('tags');
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  const st = await p.locator('#main .jt-stage').boundingBox(),
    pv = await p.locator('#main .jt-pv').boundingBox();
  /* (v19.18.32: a 150px reach) well beyond it, level with the middle of the preview */
  void st;
  await p.mouse.move(pv.x - 200, pv.y + pv.height / 2);
  await p.mouse.move(pv.x - 198, pv.y + pv.height / 2);
  await p.waitForTimeout(100);
  expect(await app.run(() => document.querySelector('#main .jt-pv').style.transform)).toBe('');
  await p.mouse.move(pv.x - 20, pv.y + pv.height / 2);
  await p.mouse.move(pv.x - 18, pv.y + pv.height / 2);
  await expect
    .poll(() => app.run(() => document.querySelector('#main .jt-pv').style.transform))
    .toContain('translate(');
});
