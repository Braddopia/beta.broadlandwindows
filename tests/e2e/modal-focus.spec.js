// A window opened from the keyboard hands the focus back to the button that opened it when it closes;
// one opened with the mouse leaves nothing highlighted (as before).
const { test, expect } = require('../helpers');

test('keyboard: closing a window puts the focus back on the button that opened it', async ({ app }) => {
  await app.role('beta');
  await app.go('staff');
  await app.page.waitForTimeout(500); // let the page finish drawing, so the button is not swapped for a new one
  const btn = app.page.locator('.head .tools button[data-act="editStaff"]');
  await btn.focus();
  await app.page.keyboard.press('Enter');
  await expect(app.page.locator('#modal.open')).toBeVisible();
  await app.page.keyboard.press('Escape');
  await expect(app.page.locator('#modal.open')).toHaveCount(0);
  await expect.poll(() => app.page.evaluate(() => document.activeElement.dataset.act)).toBe('editStaff');
});

test('mouse: closing a window leaves nothing focused on the page', async ({ app }) => {
  await app.role('beta');
  await app.go('staff');
  await app.page.click('.head .tools button[data-act="editStaff"]');
  await expect(app.page.locator('#modal.open')).toBeVisible();
  await app.page.keyboard.press('Escape');
  await expect(app.page.locator('#modal.open')).toHaveCount(0);
  expect(await app.page.evaluate(() => document.activeElement === document.body)).toBe(true);
});
