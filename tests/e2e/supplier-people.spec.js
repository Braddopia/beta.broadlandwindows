// (v19.18.108, the owner's requests) suppliers keep as many people as needed, shown as a contact tree; the price
// increase sits at the bottom of the Account step with its history; the stock take says an Administrator starts it
const { test, expect } = require('../helpers');

test('Edit Supplier: people with roles save, and the People tab shows them as a tree, top of the company first', async ({
  app,
}) => {
  await app.role('staff');
  const i = await app.run(() => {
    const i = state.suppliers.findIndex((s) => products().some((p) => p.supplier == s.name));
    Object.assign(state.suppliers[i], { cat: SUPCAT[0], rep: 'Old Rep', repTel: '07700 900111' });
    delete state.suppliers[i].people;
    return i;
  });
  const x0 = await app.page.evaluate((i) => window.CRM.state.suppliers[i], i);
  await app.call('editSup', i);
  await app.call('wzGo', 3);
  /* the main contact is the first person, then the older single Area Sales Rep */
  const names = app.page.locator('#supPpl .ppl-r [data-f=name]');
  await expect(names.nth(0)).toHaveValue(x0.contact);
  await expect(names.nth(1)).toHaveValue('Old Rep');
  await expect(app.page.locator('#f_contact, #f_email, #f_emails')).toHaveCount(0);
  await app.call('supPplAdd');
  await app.call('supPplAdd');
  await app.page.evaluate(() => {
    const R = [...document.querySelectorAll('#supPpl .ppl-r')];
    const D = [
      ['Customer Services', 'Max Main', '01603 000009', 'main@example.com'],
      ['Area Sales Rep', 'Alex Example', '07700 900123', 'alex@example.com'],
      ['Technical', 'Jo Tester', '01603 000002', 'tech@example.com'],
      ['CEO', 'Sam Sample', '01603 000001', 'ceo@example.com'],
    ];
    D.forEach((d, r) => ['role', 'name', 'tel', 'email'].forEach((f, j) => (R[r].querySelector('[data-f=' + f + ']').value = d[j])));
  });
  await app.call('wzSave');
  const x = await app.page.evaluate((i) => window.CRM.state.suppliers[i], i);
  expect(x.people.map((p) => p.role)).toEqual(['Customer Services', 'Area Sales Rep', 'Technical', 'CEO']);
  expect(x.rep).toBe('');
  /* the first person is kept as the supplier's main contact */
  expect([x.contact, x.role, x.email]).toEqual(['Max Main', 'Customer Services', 'main@example.com']);
  await app.closeAll();
  await app.call('supWin', x.name);
  await app.call('supTab', 'people');
  const levels = app.page.locator('.rw-p.on .ptr-l h4');
  await expect(levels).toHaveText(['Main Contact', 'Leadership', 'Sales', 'Technical']);
  await expect(app.page.locator('.rw-p.on .ptr-p a[href="tel:07700900123"]')).toHaveCount(1);
});

test('Edit Supplier: a person needs a name and a role', async ({ app }) => {
  await app.role('staff');
  const i = await app.run(() => {
    const i = 0;
    Object.assign(state.suppliers[i], { cat: SUPCAT[0], people: [], contact: '', emails: '' });
    return i;
  });
  await app.call('editSup', i);
  await app.call('wzGo', 3);
  await app.page.evaluate(() => (document.querySelector('#supPpl [data-f=tel]').value = '01603 000003'));
  await app.call('wzStep', 1);
  await expect(app.page.locator('.wz-d')).toContainText('Step 4');
  await expect(app.page.locator('.toast, #toast').last()).toContainText('needs a name');
  await expect(app.page.locator('#supPpl .ppl-r').first()).toHaveAttribute('open', '');
});

test('Edit Supplier, Account: the price increase is last, with the last increase and the earlier ones under it', async ({
  app,
}) => {
  await app.role('staff');
  const i = await app.run(() => {
    const i = state.suppliers.findIndex((s) => products().some((p) => p.supplier == s.name));
    Object.assign(state.suppliers[i], {
      cat: SUPCAT[0],
      rises: [
        { pct: 3.5, at: '2026-11-02', lines: 12 },
        { pct: 2, at: '2026-03-01', lines: 10 },
      ],
    });
    return i;
  });
  await app.call('editSup', i);
  await app.call('wzGo', 1);
  const last = await app.page.evaluate(() => [...document.querySelectorAll('#mbox .wz-b .grid > *')].pop().querySelector('[id]').id);
  expect(last).toBe('f_rise');
  await expect(app.page.locator('.rise-k')).toContainText('+3.5%');
  await expect(app.page.locator('.rise-h')).toContainText('+2% on');
});

test('Stock Take: a standard account reads that an Administrator starts the stock take', async ({ app }) => {
  await app.role('staff');
  const h = await app.run(() => String(vTake()));
  expect(h).toContain('An Administrator starts the stock take');
  expect(h).not.toContain('A manager');
});

test('Edit Supplier, People: no Other Emails box; emails kept there become people, and saving moves them', async ({
  app,
}) => {
  await app.role('staff');
  await app.run(() => {
    Object.assign(state.suppliers[0], {
      cat: SUPCAT[0],
      people: [],
      emails: 'sales@example.com\naccounts@example.com',
    });
  });
  await app.call('editSup', 0);
  await app.call('wzGo', 3);
  await expect(app.page.locator('#f_emails')).toHaveCount(0);
  const em = app.page.locator('#supPpl .ppl-r [data-f=email]');
  const n = await em.count();
  await expect(em.nth(n - 2)).toHaveValue('sales@example.com');
  await expect(em.nth(n - 1)).toHaveValue('accounts@example.com');
  await app.call('wzSave');
  const x = await app.page.evaluate(() => window.CRM.state.suppliers[0]);
  expect(x.emails).toBe('');
  expect(x.people.map((p) => p.email).slice(-2)).toEqual(['sales@example.com', 'accounts@example.com']);
});

test('Edit Supplier, People: one person leaves no empty space under the list', async ({ app }) => {
  await app.role('staff');
  await app.run(() => {
    Object.assign(state.suppliers[0], {
      cat: SUPCAT[0],
      contact: 'Max Main',
      people: [{ role: 'Customer Services', name: 'Max Main', tel: '', email: '' }],
    });
  });
  await app.call('editSup', 0);
  await app.call('wzGo', 3);
  const gap = await app.page.evaluate(() => {
    const b = document.querySelector('#mbox .wz-b').getBoundingClientRect(),
      p = document.querySelector('#mbox .ppl').getBoundingClientRect();
    return b.bottom - p.bottom;
  });
  expect(gap).toBeLessThan(20);
});
