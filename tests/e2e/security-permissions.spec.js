// Security, part 2: actions check the account themselves (not only by hiding the button), the sign-in is read
// again on reload, odd account names in the session cannot break the app, and backups carry no PIN hashes.
const { test, expect } = require('../helpers');

test('a standard account calling money and delete actions directly is refused', async ({ app }) => {
  await app.run(() => {
    state.contracts[0].pay = [{ amt: 100, date: '2026-01-01', method: 'Cash', kind: 'Deposit', by: 'Sample' }];
    state.contracts[0].paid = 100;
    store();
  });
  await app.role('beta');
  await app.openContract(await app.run(() => state.contracts[0].id));
  await app.step('finance');
  await app.role('staff');
  const r = await app.run(() => {
    const id = state.contracts[0].id;
    // removing a payment without going through the (money-only) Remove button
    recPayGo(0);
    const keptInWindow = recordWin.v.pay.length;
    // a window that lost its payments some other way still saves the stored ones
    recordWin.v.pay = [];
    recordWin.dirty = 1;
    recSave(true);
    const c = state.contracts.find((x) => x.id == id);
    closeModal();
    const n = { d: state.deliveries.length, s: state.suppliers.length };
    state.bugs = state.bugs || [];
    state.bugs.push({ id: 'P9999', what: 'Sample problem', status: 'New' });
    const b = state.bugs.length;
    delDel(state.deliveries[0].id);
    delSup(0);
    bugDel('P9999');
    // nothing asked "are you sure?": the refusal comes first
    const asked = !!document.querySelector('#modal.open');
    closeModal();
    return {
      keptInWindow,
      pay: c.pay.length,
      paid: c.paid,
      same: [state.deliveries.length === n.d, state.suppliers.length === n.s, state.bugs.length === b],
      asked,
    };
  });
  expect(r.keptInWindow).toBe(1);
  expect(r.pay).toBe(1);
  expect(r.paid).toBe(100);
  expect(r.same).toEqual([true, true, true]);
  expect(r.asked).toBe(false);
});

test('a standard account sees no delete on deliveries; an administrator still can delete', async ({ app }) => {
  await app.role('staff');
  await app.run(() => editDel(state.deliveries[0].id));
  await expect(app.page.locator('#mbox [data-act=delDel]')).toHaveCount(0);
  await app.closeAll();
  await app.role('admin');
  const before = await app.run(() => state.deliveries.length);
  await app.run(() => editDel(state.deliveries[0].id));
  await app.page.click('#mbox [data-act=delDel]');
  await app.page.locator('#modal.open button', { hasText: 'Delete delivery' }).click();
  expect(await app.run(() => state.deliveries.length)).toBe(before - 1);
});

test('a button cannot switch the account without the PIN', async ({ app }) => {
  await app.role('staff');
  const r = await app.run(() => {
    const b = document.createElement('button');
    b.dataset.act = 'setRole';
    b.dataset.args = '["admin"]';
    document.body.appendChild(b);
    b.click();
    const c = document.createElement('button');
    c.dataset.act = 'ssoAccept';
    c.dataset.args = '["a@example.com","A","Google"]';
    document.body.appendChild(c);
    c.click();
    b.remove();
    c.remove();
    return {
      role: ROLE,
      sso: !!window.SSO,
      found: [actFind('setRole'), actFind('setRoleValue'), actFind('ssoAccept')],
    };
  });
  expect(r.role).toBe('staff');
  expect(r.sso).toBe(false);
  expect(r.found).toEqual([null, null, null]);
  app.errors.length = 0; // the console warning for the unknown action is expected
  // the Admin Console's Leave Admin Mode button still works
  await app.role('admin');
  await app.go('admin');
  await app.page.click('#main [data-act=leaveAdmin]');
  expect(await app.run(() => ROLE)).toBe('staff');
});

test('account names that are not account types fall back to standard without breaking the app', async ({ app }) => {
  const r = await app.run(() => ({
    can: [can('constructor', 'admin'), can('money', 'toString'), can('__proto__')],
    see: canSee('home', 'toString'),
    is: [isRole('admin'), isRole('toString'), isRole('constructor'), isRole(undefined)],
  }));
  expect(r.can).toEqual([false, false, false]);
  expect(r.see).toBe(true);
  expect(r.is).toEqual([true, false, false, false]);
  await app.run(() => {
    sessionStorage.setItem('bb_role', 'toString');
    sessionStorage.setItem('bb_role_at', String(Date.now()));
  });
  await app.page.reload();
  await app.page.waitForFunction(() => window.CRM && document.querySelector('#main').children.length > 0);
  expect(await app.run(() => ROLE)).toBe('staff');
  await app.run(() => {
    setRole('constructor');
    pickRole('toString');
    chkPin('toString');
  });
  expect(await app.run(() => ROLE)).toBe('staff');
});

test('a kept sign-in is checked against the approved list again, and lapses after the idle time', async ({ app }) => {
  const r = await app.run(() => {
    const A = {
      on: true,
      domain: 'example.com',
      autoStd: false,
      users: [
        { email: 'a@example.com', role: 'admin', sid: '' },
        { email: 'b@example.com', role: 'staff', sid: '' },
      ],
    };
    const now = Date.now(),
      exp = now + 36e5,
      s = (email, role, via = 'Google') => ({ email, role, via, exp });
    return [
      ssoRole(s('a@example.com', 'admin'), A, now, now),
      // an account lowered since signing in gets the lower one
      ssoRole(s('b@example.com', 'admin'), A, now, now),
      // a person taken off the list is signed out
      ssoRole(s('c@example.com', 'admin'), A, now, now),
      ssoRole(s('c@example.com', 'staff'), { ...A, autoStd: true }, now, now),
      // idle longer than the limit, or past the sign-in's end
      ssoRole(s('a@example.com', 'admin'), A, now, now - 31 * 6e4),
      ssoRole({ ...s('a@example.com', 'admin'), exp: now - 1 }, A, now, now),
      // a PIN sign-in only ever holds a PIN account
      ssoRole(s('', 'admin', 'PIN'), A, now, now),
      ssoRole(s('', 'toString', 'PIN'), A, now, now),
      ssoRole(null, A, now, now),
    ];
  });
  expect(r).toEqual(['admin', 'staff', null, 'staff', null, null, 'admin', null, null]);
});

test('with sign-in required and no sign-in, an earlier admin session does not skip the PIN', async ({ app }) => {
  await app.run(async () => {
    state.auth = {
      on: true,
      google: 'x.apps.googleusercontent.com',
      ms: '',
      tenant: 'organizations',
      domain: '',
      autoStd: false,
      users: [{ email: 'a@example.com', role: 'admin', sid: '' }],
    };
    store();
    setRole('admin');
    await whenSaved();
  });
  await app.page.reload();
  await app.page.waitForFunction(() => window.CRM && document.body.classList.contains('gated'));
  expect(await app.run(() => ROLE)).toBe('staff');
  await app.run(() => gatePin());
  // it asks for the PIN (before, the kept admin account let the PIN button straight in)
  await expect(app.page.locator('#modal.open #pin')).toHaveCount(1);
  await app.page.waitForTimeout(500);
  expect(await app.run(() => [ROLE, !!window.SSO])).toEqual(['staff', false]);
  app.errors.length = 0; // Google's sign-in script cannot load offline
});

test('a downloaded backup leaves out the PIN hashes', async ({ app }) => {
  await app.role('admin');
  const [dl] = await Promise.all([app.page.waitForEvent('download'), app.run(() => backupDl())]);
  const fs = require('fs');
  const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  expect(j.sec).toBeUndefined();
  expect(Array.isArray(j.contracts)).toBe(true);
  expect(await app.run(() => !!state.sec.pins.admin)).toBe(true);
});

test('a standard account cannot import or clear Smart Orders, even by calling the action', async ({ app }) => {
  await app.run(() => {
    state.orders = [{ ref: 'SO1', desc: 'Sample order', due: '2026-11-20', status: 'Ordered' }];
    ordSync();
    store();
  });
  await app.role('staff');
  await app.go('live');
  await expect(app.page.locator('#main [data-act=ordImport], #main [data-act=ordClear]')).toHaveCount(0);
  const r = await app.run(() => {
    ordImport();
    const opened = !!document.querySelector('#modal.open');
    ordClear();
    const asked = !!document.querySelector('#modal.open');
    closeModal();
    return { opened, asked, orders: state.orders.length, so: state.deliveries.filter((d) => d.so).length };
  });
  expect(r).toEqual({ opened: false, asked: false, orders: 1, so: 1 });
  await app.role('admin');
  await app.run(() => ordImport());
  await expect(app.page.locator('#modal.open #ordTxt')).toHaveCount(1);
});
