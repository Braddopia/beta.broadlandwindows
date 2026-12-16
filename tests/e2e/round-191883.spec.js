// v19.18.83 (the owner's requests): the admin pages sit together in the side menu; Settings is in plain groups and is
// the one home for Account PINs, backups and the review scores; the desktop app's shortcuts open a page; the install
// help matches the browser being used.
const { test, expect } = require('../helpers');

const groups = (app) =>
  app.run(() => {
    const out = {};
    let g = '';
    for (const e of document.querySelectorAll('#nav > .nl, #nav > .nav, #nav .nfold .nav')) {
      if (e.classList.contains('nl')) out[(g = e.textContent.trim())] = [];
      else out[g].push(e.querySelector('span').textContent.trim());
    }
    return out;
  });

test('an administrator finds every admin page under Admin, and Settings under You; a Standard user’s menu has no Admin', async ({
  app,
}) => {
  await app.role('beta');
  const G = await groups(app);
  expect(G.Admin).toEqual(['Admin Console', 'Finance', 'Reports', 'Staff', 'Holiday Planner']);
  expect(G.You).toEqual(['Settings']);
  expect(G.Insights).toEqual(['Files']);
  expect(G.People).toBeUndefined();
  // resting the mouse on a page says what it is for
  expect(await app.page.locator('#nav .nav', { hasText: 'Admin Console' }).getAttribute('title')).toContain(
    'Approvals'
  );
  await app.role('staff');
  const S = await groups(app);
  expect(S.Admin).toBeUndefined();
  expect(S.You).toEqual(['Settings']);
  expect(S.Insights).toEqual(['Files']);
});

test('Settings is in plain groups; Data And Security holds PINs, backups, spreadsheets and reviews', async ({
  app,
}) => {
  await app.role('beta');
  await app.go('settings');
  const heads = await app.page
    .locator('#main .set-g')
    .evaluateAll((L) => L.map((e) => e.firstChild.textContent.trim()));
  expect(heads).toEqual(['Just For You', 'Company', 'Data And Security', 'Reported Problems']);
  const data = app.page.locator('#main .set-c', { has: app.page.locator('h2', { hasText: 'Security And Backups' }) });
  for (const act of ['chPin', 'backupDl', 'csvPick', 'phTidyGo'])
    await expect(data.locator(`[data-act=${act}]`)).toHaveCount(1);
  await expect(app.page.locator('#main [data-act=editRatings]')).toHaveCount(1);
  // each tool once on the page
  await expect(app.page.locator('#main [data-act=backupDl]')).toHaveCount(1);
  // the spreadsheet drop-down picks which list is exported
  await app.page.selectOption('#csvKind', 'contacts');
  const dl = app.page.waitForEvent('download');
  await app.page.click('#main [data-act=csvPick]');
  expect((await dl).suggestedFilename()).toMatch(/contact/i);
  // a Standard user sees only their own groups and the company details to refer to
  await app.role('staff');
  await app.go('settings');
  expect(
    await app.page.locator('#main .set-g').evaluateAll((L) => L.map((e) => e.firstChild.textContent.trim()))
  ).toEqual(['Just For You', 'Company']);
});

test('the Admin Console keeps approvals and checks, and points to Settings for PINs and backups', async ({ app }) => {
  await app.role('beta');
  await app.go('admin');
  const main = app.page.locator('#main');
  await expect(main.locator('h2', { hasText: 'Quick Actions' })).toHaveCount(0);
  await expect(main.locator('h2', { hasText: /^Reviews/ })).toHaveCount(0);
  await expect(main.locator('h2', { hasText: 'Security Check' })).toHaveCount(1);
  await main.locator('button', { hasText: 'PINs And Backups In Settings' }).click();
  expect(await app.run(() => view)).toBe('settings');
  // the warning at the top says where PINs are changed now
  await expect(app.page.locator('#secbar')).toContainText('Settings');
});

test('a link with ?open= opens that page (the desktop app shortcuts), then tidies the address', async ({ app }) => {
  const url = app.page.url().split('?')[0];
  await app.page.goto(url + '?open=deliveries');
  await app.page.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  expect(await app.page.evaluate(() => document.body.dataset.view)).toBe('deliveries');
  expect(await app.page.evaluate(() => location.search)).toBe('');
  // a page the account cannot open is ignored
  await app.page.goto(url + '?open=finance');
  await app.page.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  expect(await app.page.evaluate(() => document.body.dataset.view)).not.toBe('finance');
});

test('the install help matches the browser', async ({ app }) => {
  const how = (ua, touch = 0) => app.run(([u, t]) => installHow(u, t), [ua, touch]);
  expect(await how('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1')).toContain('Add to Home Screen');
  expect(await how('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15', 5)).toContain(
    'Add to Home Screen'
  );
  expect(await how('Mozilla/5.0 (Macintosh) Version/17.0 Safari/605.1.15')).toContain('Add to Dock');
  expect(await how('Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36 Edg/120.0')).toContain('Edge');
  expect(await how('Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36')).toContain('Chrome');
  expect(await how('Mozilla/5.0 (Windows NT 10.0; rv:121.0) Gecko/20100101 Firefox/121.0')).toContain('cannot');
});

/* a fresh window on the same site, with the browser's storage broken in some way before the app starts */
async function brokenWindow(app, init) {
  const p = await app.page.context().newPage();
  await p.addInitScript(init);
  await p.goto(app.page.url().split('?')[0]);
  await p.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  return p;
}
const addNote = (p, t) =>
  p.evaluate(async (t) => {
    CRM.state.profile = { ...(CRM.state.profile || {}), name: t };
    CRM.store();
    await CRM.whenSaved();
  }, t);

test('no browser database (private window): saves go to the small copy, and come back after a reload', async ({
  app,
}) => {
  const p = await brokenWindow(app, () =>
    Object.defineProperty(window, 'indexedDB', { get: () => undefined, configurable: true })
  );
  await addNote(p, 'Sample Saver');
  await expect(p.locator('body')).not.toContainText('Could not save');
  await p.reload();
  await p.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  expect(await p.evaluate(() => CRM.state.profile.name)).toBe('Sample Saver');
  await p.close();
});

test('storage blocked altogether: the first change says plainly that it cannot be saved', async ({ app }) => {
  const p = await brokenWindow(app, () => {
    Object.defineProperty(window, 'indexedDB', { get: () => undefined, configurable: true });
    Storage.prototype.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await addNote(p, 'Sample Lost');
  await expect(p.locator('body')).toContainText('Could not save: this browser is blocking storage');
  await p.close();
});

test('things counted in pieces are added and removed in whole numbers', async ({ app }) => {
  await app.role('staff');
  await app.go('stock');
  const pid = await app.run(() => products().find((r) => r.stock > 3 && unitOf(r) == 'Each').pid);
  const stock = () => app.run((p) => products().find((r) => r.pid == p).stock, pid);
  const before = await stock();
  for (const mode of ['add', 'remove']) {
    await app.call('itemWindow', mode, pid);
    await app.page.fill('#f_qty', '2.5');
    await app.page.click('#mbox [data-act=ieSave]');
    await expect(app.page.locator('body')).toContainText('Quantity must be a whole number for Each');
    await app.closeAll();
  }
  expect(await stock()).toBe(before);
  await app.call('itemWindow', 'add', pid);
  await app.page.fill('#f_qty', '2');
  await app.page.click('#mbox [data-act=ieSave]');
  await expect.poll(stock).toBe(before + 2);
});
