// v19.18.59 (the owner's request): Job Stock Tags type the name and colours in capitals, the job number takes numbers
// only, and Tab from a job number goes straight to the job name (past the "Same As Tag" tick).
const { test, expect } = require('../helpers');

test('job stock tags: capitals as typed, numbers only in the job number, Tab skips the Same As tick', async ({
  app,
}) => {
  await app.role('staff');
  await app.go('tags');
  const p = app.page;
  await p.locator('#tag_0_jobNo').pressSequentially('12a-b34');
  await expect(p.locator('#tag_0_jobNo')).toHaveValue('1234');
  await expect(p.locator('#tag_0_jobNo')).toHaveAttribute('inputmode', 'numeric');
  await p.keyboard.press('Tab');
  await expect(p.locator('#tag_0_jobName')).toBeFocused();
  await p.keyboard.type('smith kitchen');
  await expect(p.locator('#tag_0_jobName')).toHaveValue('SMITH KITCHEN');
  await p.locator('#tag_0_cIn').pressSequentially('anthracite');
  await expect(p.locator('#tag_0_cIn')).toHaveValue('ANTHRACITE');
  // a typing slip in the middle keeps the cursor in place
  await p.locator('#tag_0_jobNo').click();
  await p.keyboard.press('Home');
  await p.keyboard.type('x9');
  await expect(p.locator('#tag_0_jobNo')).toHaveValue('91234');
  // tag 2: Tab from its job number skips the tick and lands on the job name
  await p.click('#main .jt-tab.add');
  await expect(p.locator('#tag_1_jobNo')).toBeFocused();
  await p.keyboard.type('55');
  await p.keyboard.press('Tab');
  await expect(p.locator('#tag_1_jobName')).toBeFocused();
  // the tick still works with a click
  await p.click('#tag_1_same');
  await expect(p.locator('#tag_1_jobNo')).toHaveValue('91234');
  await expect(p.locator('#tag_1_jobName')).toHaveValue('SMITH KITCHEN');
});
