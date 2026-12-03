// v19.18.32: nothing made in one window is lost when another window saves (an older version still open, a second
// tab, the desktop app); a restart waits for saves and never reloads over an open window with boxes.
const { test, expect, APP_URL } = require('../helpers');

const open = async (context) => {
  const b = await context.newPage();
  await b.goto(APP_URL);
  await b.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  return b;
};

test('two windows: a service call made in one survives the other saving from an out-of-date copy', async ({
  app,
  context,
}) => {
  await app.role('beta');
  const b = await open(context);
  /* window B has a pop-up open, so it does not take in A's save (it is busy) */
  await b.evaluate(() => {
    CRM.setRole('beta');
    CRM.go('deliveries');
    CRM.editDel();
  });
  /* window A makes a service call and saves */
  await app.run(() => {
    const now = Date.now();
    state.calls.unshift({
      id: 'S-SAMPLE1',
      name: 'Sample Urgent Customer',
      status: 'Open',
      _meta: { createdAt: now, updatedAt: now },
    });
    store();
  });
  await expect.poll(() => app.run(() => whenSaved().then(() => 1))).toBe(1);
  /* window B saves its delivery from its older copy */
  await b.selectOption('#f_supplier', { index: 1 });
  await b.fill('#f_items', 'Sample frames');
  await b.click('#saveBtn');
  await b.waitForFunction(() => !document.querySelector('#modal').classList.contains('open'));
  await b.evaluate(() => CRM.whenSaved());
  /* both are kept: on disk, and in both windows */
  const has = (pg) =>
    pg.evaluate(() => [
      CRM.state.calls.some((c) => c.id == 'S-SAMPLE1'),
      CRM.state.deliveries.some((d) => d.items == 'Sample frames'),
    ]);
  expect(await has(b)).toEqual([true, true]);
  await app.page.reload();
  await app.page.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  expect(await has(app.page)).toEqual([true, true]);
});

test('Restart does not reload over an open window with boxes, and waits for saves', async ({ app }) => {
  await app.role('beta');
  await app.go('deliveries');
  await app.call('editDel');
  await app.call('updRestart');
  await expect(app.page.locator('#toast')).toContainText('Save or close the open window first');
  await expect(app.page.locator('#modal')).toHaveClass(/open/);
});

test('an older version that does not count saves: its new service call is still kept when this window saves', async ({
  app,
}) => {
  await app.role('beta');
  /* the older version wrote the data with a call added and a new save time, but the same save number */
  await app.run(() =>
    source.readAll().then((raw) => {
      const d = JSON.parse(raw);
      d.calls.unshift({ id: 'S-OLDVER', name: 'Sample From Old Version', status: 'Open' });
      d._saved = d._saved + 5;
      return source.saveAll(JSON.stringify(d));
    })
  );
  /* this window (not having taken it in) saves a change of its own */
  await app.run(() => {
    state.deliveries[0].items = 'Sample changed here';
    store();
    return whenSaved();
  });
  const d = await app.run(() => source.readAll().then((r) => JSON.parse(r)));
  expect(d.calls.some((c) => c.id == 'S-OLDVER')).toBe(true);
  expect(d.deliveries[0].items).toBe('Sample changed here');
});

test('Change Log: the version and its date under the title (v19.18.46); the list runs to the window edge', async ({
  app,
}) => {
  await app.role('staff');
  await app.go('settings');
  await app.call('changeLog');
  await expect(app.page.locator('#mbox .chlog h4')).toHaveText(/^Version \d+\.\d+\.\d+ · /);
  await expect(app.page.locator('#mbox .chlog .chl-v')).toHaveCount(0);
  const gap = await app.run(() => {
    const l = document.querySelector('#mbox .chlog').getBoundingClientRect(),
      b = document.querySelector('#mbox').getBoundingClientRect();
    return Math.round(b.right - l.right);
  });
  expect(gap).toBeLessThanOrEqual(2);
});

test('notes go inside the boxes: a form box shows its note faint inside, not under it', async ({ app }) => {
  await app.role('beta');
  await app.go('service');
  await app.call('editCall', await app.run(() => state.calls[0].id));
  await expect(app.page.locator('#f_pc')).toHaveAttribute('placeholder', 'Puts the call on the map');
  await expect(app.page.locator('#mbox .ff:has(#f_pc) .hint')).toHaveCount(0);
});

test('Panel Optimiser says 0 = ∞; sample stock colours carry their RAL', async ({ app }) => {
  await app.role('staff');
  await app.go('cutting');
  await expect(app.page.locator('#main .cut-card h2 small').first()).toContainText('0 = ∞');
  expect(await app.run(() => prod('0001').cInName)).toBe('White (RAL 9016)');
});
