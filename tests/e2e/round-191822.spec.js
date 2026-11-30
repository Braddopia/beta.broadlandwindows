// v19.18.22: from the owner's AdminBase screenshots. The Fitting tab has Directions and a Quality And Guarantee card
// (right first time, review approved, guarantee valid, number of frames, guarantee number and date, insurance backed
// guarantee ref); a customer has a flash note shown at the top of their records and a "moved away" tick.
const { test, expect } = require('../helpers');

test('Fitting: Directions and the Quality And Guarantee boxes save and stay after reopening', async ({ app }) => {
  await app.role('staff');
  await app.call('recOpen', 'contract', '1023421');
  await app.step('fitting');
  const p = app.page;
  await expect(p.locator('#mbox .rw-p.on')).toContainText('Quality And Guarantee');
  await p.fill('#mbox [name=directions], #mbox #f_directions', 'Second left after the church');
  await p.locator('#mbox .rw-p.on :text("Quality And Guarantee")').click();
  await p.check('#mbox #f_rightFirst');
  await p.fill('#mbox #f_frames', '7');
  await p.fill('#mbox #f_guarNo', 'G-1001');
  await p.click('#mbox [data-act=recSaveClose], #mbox button:has-text("Save & Close")');
  const c = await app.run(() => {
    const c = state.contracts.find((c) => c.id == '1023421');
    return [c.directions, c.rightFirst, +c.frames, c.guarNo];
  });
  expect(c).toEqual(['Second left after the church', 'Yes', 7, 'G-1001']);
});

test('a flash note shows at the top of the contract, with Moved Away when ticked', async ({ app }) => {
  await app.role('staff');
  await app.run(() => {
    const c = state.contracts.find((c) => c.id == '1023421');
    c.flashNote = 'Ring before arriving';
    c.movedAway = 'Yes';
  });
  await app.call('recOpen', 'contract', '1023421');
  await expect(app.page.locator('#mbox .rw-flash')).toHaveText('Ring before arriving');
  await expect(app.page.locator('#mbox .rw-hc .tag:has-text("Moved Away")')).toBeVisible();
});
