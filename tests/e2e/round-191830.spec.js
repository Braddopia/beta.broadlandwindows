// v19.18.30: Request / Remove follow the Stock ID as it changes (no match clears the last product) and pick by item
// code every time; No Colour is an answer (the glow moves on); the Panel Optimiser glow goes top to bottom, left to
// right; no Save / Saved Lists on the optimisers; the Job Stock Tags preview follows the pointer; the Calendar month
// fills the screen; every lead and contract tab is full width.
const { test, expect } = require('../helpers');

const vals = (app) => app.run(() => ['pid', 'item', 'desc'].map((k) => document.querySelector('#f_' + k).value));

test('Request: the window follows the Stock ID as it changes; no match clears the last product and says so', async ({
  app,
}) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'request');
  await p.fill('#f_pid', '0002');
  await expect.poll(() => vals(app)).toEqual(['0002', 'KL010', 'Sash 70mm']);
  await p.fill('#f_pid', '000');
  await expect.poll(() => vals(app)).toEqual(['000', '', '']);
  await expect(p.locator('#iePick')).toContainText('No product has Stock ID 000');
  await p.fill('#f_pid', '0006');
  await expect.poll(() => vals(app)).toEqual(['0006', 'GB-24', 'Bulb gasket']);
  await p.fill('#f_pid', '');
  await expect.poll(() => vals(app)).toEqual(['', '', '']);
  await expect(p.locator('#iePick')).toHaveText('');
});

test('Request: an item code picks its product every time, not only the first', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'request');
  for (let i = 0; i < 2; i++) {
    await p.fill('#f_pid', '0002');
    await expect.poll(() => vals(app)).toEqual(['0002', 'KL010', 'Sash 70mm']);
    await p.fill('#f_item', 'GB-24');
    await expect.poll(() => vals(app)).toEqual(['0006', 'GB-24', 'Bulb gasket']);
  }
});

test('No Colour is an answer: the box says so and the glow moves on', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('stock');
  await app.call('stockForm', 'add');
  await p.locator('#mbox .ff:has(#f_cInName) .sws .mini').click();
  await expect(p.locator('#f_cInName')).toHaveAttribute('placeholder', 'No Colour');
  await expect(p.locator('#mbox .ff:has(#f_cInName) .sws .mini')).toHaveClass(/on/);
  await expect.poll(() => app.run(() => !!document.querySelector('#mbox .nx-glow #f_cInName'))).toBe(false);
});

test('Panel Optimiser: no Save or Saved Lists; Cutting Optimiser: none under More', async ({ app }) => {
  await app.role('staff');
  await app.go('cutting');
  await expect(app.page.locator('#main .tools button', { hasText: /^Save$|Saved Lists/ })).toHaveCount(0);
  await expect(app.page.locator('#main .tools button', { hasText: 'New List' })).toHaveCount(1);
  await app.go('bars');
  await app.page.click('#barMoreB');
  await expect(app.page.locator('#fpop .pm-i', { hasText: 'Saved Lists' })).toHaveCount(0);
});

test('Job Stock Tags: the preview leans towards the pointer and springs back', async ({ app }) => {
  const p = app.page;
  await app.role('staff');
  await app.go('tags');
  /* the tests run with reduced motion, which keeps the preview still: this one has motion on */
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  /* (v19.18.31) the pull is only close to the preview */
  const st = await p.locator('#main .jt-pv').boundingBox();
  await p.mouse.move(st.x + st.width - 10, st.y + 10);
  await p.mouse.move(st.x + st.width - 12, st.y + 12);
  await expect
    .poll(() => app.run(() => document.querySelector('#main .jt-pv').style.transform))
    .toContain('translate(');
  await p.mouse.move(5, 5);
  await expect.poll(() => app.run(() => document.querySelector('#main .jt-pv').style.transform)).toBe('');
});

test('Calendar: the month reaches the bottom of the screen, level with the side menu', async ({ app }) => {
  await app.role('staff');
  await app.go('fitting');
  await expect
    .poll(() =>
      app.run(() => {
        const g = document.querySelector('#main .cm').getBoundingClientRect().bottom,
          s = document.querySelector('.side').getBoundingClientRect().bottom;
        return Math.abs(g - s) < 12;
      })
    )
    .toBe(true);
});

test('every lead and contract tab is the full width of the window', async ({ app }) => {
  await app.role('beta');
  for (const [open, tabs] of [
    ['openContract', ['finance', 'notes', 'docs']],
    ['openLead', ['appts', 'notes', 'docs']],
  ]) {
    await app.closeAll();
    await app.run((o) => window.CRM[o](o == 'openLead' ? state.leads[0].id : state.contracts[0].id), open);
    for (const t of tabs) {
      await app.step(t);
      const w = await app.run(() => {
        const pane = document.querySelector('#mbox .rw-p.on');
        const pw = pane.getBoundingClientRect().width;
        return [...pane.children].filter((e) => e.offsetHeight).every((e) => e.getBoundingClientRect().width >= pw - 4);
      });
      expect(w, open + ' ' + t).toBe(true);
    }
  }
});
