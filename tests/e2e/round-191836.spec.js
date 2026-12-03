// v19.18.36: Messages (New Group resets, Add People pictures and invites to accept or decline); Calendar (See The Day
// scrolls to the day, its menu closes when scrolled away, a holiday from the calendar is your own).
const { test, expect } = require('../helpers');

test('New Group: closing it without saving and picking it again opens it again', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 1440, height: 900 });
  await app.go('messages');
  await p.selectOption('.msn-lh select', '__group');
  await expect(p.locator('#mbox #f_name')).toBeVisible();
  await expect(p.locator('.msn-lh select')).toHaveValue('');
  await app.call('closeModal');
  await p.selectOption('.msn-lh select', '__group');
  await expect(p.locator('#mbox #f_name')).toBeVisible();
  /* the boxes are full width */
  expect(await app.run(() => document.querySelector('#f_access').closest('.ff').classList.contains('full'))).toBe(true);
});

test('Add People: pictures in each person’s colour; Add says Invited; the invite waits in their bell until answered', async ({
  app,
}) => {
  const p = app.page;
  await p.setViewportSize({ width: 1440, height: 900 });
  await app.go('messages');
  const me = await app.run(() => USER);
  await app.run(() => {
    (state.groups = state.groups || []).push({
      id: 'G1',
      name: 'Yard',
      desc: '',
      open: false,
      owner: USER,
      admins: [],
      members: [USER],
      muted: [],
      timeouts: {},
    });
    setUI('msg.to', 'g:G1');
  });
  await app.call('grpAdd', 'G1');
  const row = p.locator('.grp-ar', { hasText: 'Fitter A' });
  await expect(row.locator('.mav')).toHaveCount(1);
  expect(await row.locator('.mav').getAttribute('class')).toMatch(/\bc\d\b/);
  await row.locator('button').click();
  await expect(p.locator('.grp-ar', { hasText: 'Fitter A' }).locator('button')).toHaveText('Invited');
  await expect(p.locator('.grp-ar', { hasText: 'Fitter A' }).locator('button')).toBeDisabled();
  await app.call('closeModal');
  /* seen as Fitter A: the invite is in the bell, Clear All leaves it, Accept joins */
  await app.run(() => {
    state.groups[0].invites = { [USER]: { by: 'Fitter A', at: Date.now() } };
    state.groups[0].members = ['Fitter A'];
    state.groups[0].owner = 'Fitter A';
  });
  await app.call('ncToggle', true);
  await expect(p.locator('#nc .nrow', { hasText: 'invited you to Yard' })).toHaveCount(1);
  await app.call('ncAct', 'clrall');
  await app.call('ncToggle', true);
  await expect(p.locator('#nc .nrow', { hasText: 'invited you to Yard' })).toHaveCount(1);
  await p.locator('#nc .nrow', { hasText: 'invited you to Yard' }).locator('button:text-is("Accept")').click();
  expect(await app.run(() => state.groups[0].members)).toEqual(['Fitter A', me]);
  await expect(p.locator('#nc .nrow', { hasText: 'invited you to Yard' })).toHaveCount(0);
});

test('Calendar: See The Day brings the day into view; a holiday booked from the calendar is your own, locked', async ({
  app,
}) => {
  const p = app.page;
  await p.setViewportSize({ width: 1280, height: 700 });
  await app.role('beta');
  await app.go('fitting');
  await app.call('calNew', '2026-12-10');
  await p.click('#fpop >> text=See The Day');
  /* its heading is on screen (the test clock holds the entrance animation, so the position is read directly) */
  const top = await app.run(() => document.querySelector('#main .cal-day').getBoundingClientRect().top);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top).toBeLessThan(300);
  await app.call('calNewHol', '2026-12-11');
  await expect(p.locator('#hs')).toBeDisabled();
  expect(await app.run(() => document.querySelector('#hs').value)).toBe(await app.run(() => me().id));
});

test('Calendar: the day menu closes when the day is scrolled away', async ({ app }) => {
  const p = app.page;
  await p.setViewportSize({ width: 1280, height: 700 });
  await app.go('fitting');
  await p
    .locator('#main .cm .dc2')
    .nth(10)
    .click({ position: { x: 20, y: 60 } });
  await expect(p.locator('#fpop')).toHaveClass(/open/);
  await p.mouse.wheel(0, 400);
  await expect(p.locator('#fpop')).not.toHaveClass(/open/);
});
