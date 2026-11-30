// v19.18.23: the contract window like AdminBase, as the owner asked. Deliveries: one line per item ordered, with
// what has come in and what is still outstanding. Finance: every charge and payment with VAT, and AdminBase's totals.
// Customer: named contacts with one default. Stock take sheets: the colours have their own columns.
const { test, expect } = require('../helpers');

const con = (app) => app.run(() => JSON.parse(JSON.stringify(state.contracts.find((c) => c.id == '1023421'))));
const saveClose = (app) => app.page.click('#mbox .rw-bar button:has-text("Save & Close")');

test.beforeEach(async ({ app }) => {
  await app.role('staff');
  await app.call('recOpen', 'contract', '1023421');
});

test('Deliveries: lines from the products, Mark Received, balance outstanding, saved with the contract', async ({
  app,
}) => {
  const p = app.page;
  await app.step('deliveries');
  await app.call('dlFromProducts');
  const n = await p.locator('#abDel tbody tr').count();
  expect(n).toBeGreaterThan(1);
  /* part of the first line has come in */
  await p.locator('#abDel .dl[data-f=qty]').first().fill('5');
  await p.locator('#abDel .dl[data-f=rq]').first().fill('2');
  await p.locator('#abDel .dl[data-f=rq]').first().dispatchEvent('change');
  await expect(p.locator('#abDel tbody tr').first().locator('td.n b')).toHaveText('3');
  /* the second line all arrives */
  await p.locator('#abDel .dl-sel').nth(1).check();
  await app.call('dlReceived');
  await expect(p.locator('#abDel tbody tr').nth(1)).toHaveClass(/dl-done/);
  await expect(p.locator('#abDel .abt-n')).toContainText(`${n} lines, ${n - 1} still to come in`);
  await saveClose(app);
  const c = await con(app);
  expect(c.dlines.length).toBe(n);
  expect([c.dlines[0].qty, c.dlines[0].rq, c.dlines[1].rq == c.dlines[1].qty, !!c.dlines[1].rd]).toEqual([
    5,
    2,
    true,
    true,
  ]);
});

test('Finance: charges with VAT codes and payments in one list; the totals and contract value follow', async ({
  app,
}) => {
  const p = app.page;
  await app.run(() => {
    recordWin.v.pay = [{ amt: 1000, date: '2026-10-01', method: 'Card', kind: 'Deposit', ref: 'D1', by: 'Demo User' }];
  });
  await app.step('finance');
  await app.call('finAdd');
  await p.locator('#abFin .fl[data-f=det]').last().fill('Windows');
  await p.locator('#abFin .fl[data-f=chg]').last().fill('1000');
  await p.locator('#abFin .fl[data-f=chg]').last().dispatchEvent('change');
  await app.call('finAdd');
  await p.locator('#abFin .fl[data-f=det]').last().fill('Mobility grant work');
  await p.locator('#abFin .fl[data-f=chg]').last().fill('200');
  await p.locator('#abFin .fl[data-f=vc]').last().selectOption('T0');
  /* 1,000 at 20% + 200 at 0% = 1,400 gross */
  await expect(p.locator('#abFin .fl-tot')).toContainText('Gross Contract Value£1,400.00');
  await expect(p.locator('#abFin tr.fl-pay')).toContainText('£1,000.00');
  await expect(p.locator('#f_value')).toHaveValue('1400');
  await saveClose(app);
  const c = await con(app);
  expect([c.value, c.fin.length, c.fin[1].vc]).toEqual([1400, 2, 'T0']);
});

test('Contacts: named people with one default, saved with the contract', async ({ app }) => {
  const p = app.page;
  await p.click('#mbox .rw-bar button:has-text("Address")');
  await app.call('ctAdd');
  await p.locator('#abCts .ct[data-f=name]').last().fill('Sample Site Manager');
  await p.locator('#abCts .ct[data-f=email]').last().fill('site@example.com');
  await app.call('ctAdd');
  await p.locator('#abCts .ct[data-f=name]').last().fill('Sample Buyer');
  await p.locator('#abCts .ct[data-f=def]').last().check();
  await expect(p.locator('#abCts tr.ct-def')).toHaveCount(1);
  await expect(p.locator('#abCts a[href="mailto:site@example.com"]')).toHaveCount(1);
  await p.click('#mbox [data-act=recAddrDone]');
  await saveClose(app);
  const c = await con(app);
  expect(c.contacts.map((x) => [x.name, x.def])).toEqual([
    ['Sample Site Manager', false],
    ['Sample Buyer', true],
  ]);
});
