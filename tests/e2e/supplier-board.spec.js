// (v19.18.113, the owner's request) Suppliers, Contact Board: tick suppliers, get an A3 wall board filled in from
// Edit Supplier (People and Contact Board steps)
const { test, expect } = require('../helpers');

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const person = (n, o = {}) => ({ role: 'Technical', name: 'Person ' + n, tel: '', email: `p${n}@example.com`, ...o });
const seed = (app) =>
  app.page.evaluate(
    (L) => {
      window.CRM.state.suppliers.splice(0, 99, ...L);
      window.CRM.go('suppliers');
    },
    [
      {
        name: 'Example Alu Ltd',
        cat: 'Aluminium',
        boardName: 'Example Alu',
        boardCol: '#a2093a',
        phone: '01632 960 000',
        hours: 'Mon To Thu, 8am To 5pm\nFri, 8am To 12pm',
        people: [
          person(1, { tel: '01632 960 001', job: 'Orders <b>And</b> Deliveries' }),
          person(2, { note: 'Ext. 415' }),
          person(3, { board: 'Leave Off' }),
          person(4, { board: 'Contact Second', job: 'Sales' }),
          ...[5, 6, 7, 8, 9, 10, 11].map((n) => person(n)),
        ],
      },
      { name: 'Example Glass Ltd', phone: '01632 960 100', people: [person(20), person(21)] },
      { name: 'Example Empty Ltd', people: [] },
    ]
  );

test('Contact Board: ticked suppliers print on an A3 board from their own fields', async ({ app }) => {
  await app.role('staff');
  await seed(app);
  await app.page.click('#main .tools [data-act=supBoard]');
  /* a supplier with no people cannot be ticked */
  await expect(app.page.locator('#bdp input:checked')).toHaveCount(2);
  await expect(app.page.locator('#bdp input:disabled')).toHaveCount(1);
  await expect(app.page.locator('#bdpN')).toHaveText('2 Suppliers · 1 A3 Page');
  await app.page.click('#bdpA');
  await expect(app.page.locator('#bdpGo')).toBeDisabled();
  await app.page.click('#bdpA');
  const [w] = await Promise.all([app.nextPopup(), app.page.click('#bdpGo')]);
  await expect(w.locator('.bd')).toHaveCount(1);
  await expect(w.locator('h2')).toHaveText(['Example Alu', 'Example Glass Ltd']);
  const a = w.locator('article').first();
  await expect(a.locator('.first')).toContainText('Person 1');
  await expect(a.locator('.first')).toContainText('Orders <b>And</b> Deliveries');
  await expect(a.locator('.first .x')).toContainText('01632 960 000');
  await expect(a.locator('.first .x')).toContainText('Fri, 8am To 12pm');
  /* the second contact comes first in the cards; the person left off is not there */
  await expect(a.locator('.cd')).toHaveCount(9);
  await expect(a.locator('.cd').first()).toContainText('Contact Second');
  await expect(a.locator('.cd').first()).toContainText('Person 4');
  await expect(a.locator('.cd', { hasText: 'Ext. 415' })).toContainText('Person 2');
  await expect(a).not.toContainText('Person 3');
  /* no phone of their own: the main number is the one to ring */
  await expect(w.locator('article').nth(1).locator('.first strong')).toHaveText('01632 960 100');
  /* nothing runs off the page and every card is the same height */
  const m = await w.evaluate(() => {
    const b = document.querySelector('.bd'),
      H = [...document.querySelectorAll('.cd')].map((c) => Math.round(c.getBoundingClientRect().height));
    return [b.scrollHeight - b.clientHeight, b.scrollWidth - b.clientWidth, Math.max(...H) - Math.min(...H)];
  });
  expect(m[0]).toBeLessThanOrEqual(0);
  expect(m[1]).toBeLessThanOrEqual(0);
  expect(m[2]).toBeLessThanOrEqual(1);
});

test('Contact Board: Last Updated stays at the foot of the page and nothing overlaps it, whatever is ticked', async ({
  app,
}) => {
  await app.role('staff');
  for (const mix of [[0], [1, 0], [3, 3, 3], [0, 0, 0, 0, 0, 0, 0], [12, 4, 8], [2, 9, 0, 5, 1, 7]]) {
    await app.page.evaluate(
      (L) => window.CRM.state.suppliers.splice(0, 99, ...L),
      mix.map((n, i) => ({
        name: 'Example ' + i,
        phone: '01632 960 000',
        hours: i % 2 ? 'Mon To Thu, 8am To 5pm\nFri, 8am To 12pm' : '',
        people: Array.from({ length: n + 1 }, (_, j) => person(j, { tel: j % 3 ? '' : '01632 960 00' + (j % 9) })),
      }))
    );
    await app.call('supBoard');
    const [w] = await Promise.all([app.nextPopup(), app.call('supBoardRun')]);
    await w.evaluate(() => document.fonts.ready);
    const pages = await w.evaluate(() => {
      const z = +document.body.style.getPropertyValue('--z') || 1;
      return [...document.querySelectorAll('.bd')].map((b) => {
        const B = b.getBoundingClientRect(),
          mm = (v) => v / z / (96 / 25.4),
          foot = b.querySelector('footer').getBoundingClientRect(),
          low = Math.max(...[...b.querySelectorAll('article')].map((a) => a.getBoundingClientRect().bottom)),
          cut = [...b.querySelectorAll('.cd')].filter((c) => c.scrollHeight > c.clientHeight + 1).length;
        return { foot: Math.round(mm(B.bottom - foot.bottom) * 10) / 10, clear: mm(foot.top - low), cut };
      });
    });
    for (const p of pages) {
      expect(p.foot, String(mix)).toBeCloseTo(5.5, 0);
      expect(p.clear, String(mix)).toBeGreaterThan(1);
      expect(p.cut, String(mix)).toBe(0);
    }
    await w.close();
  }
});

test('Edit Supplier: the Contact Board step and each person’s board line save, and Move Up reorders', async ({
  app,
}) => {
  await app.role('staff');
  await seed(app);
  await app.page.evaluate(() => (window.CRM.state.suppliers[1].cat = window.CRM.SUPCAT[0]));
  await app.call('supBoard');
  await app.page.click('#bdp [aria-label="Edit Example Glass Ltd"]');
  await expect(app.page.locator('.wz-d')).toContainText('Contact Board');
  await app.page.fill('#f_boardName', 'Example Glass');
  await expect(app.page.locator('#bdsHead')).toContainText('Example Glass');
  await app.page.fill('#f_hours', 'Mon To Fri, 9am To 5pm');
  await app.page.fill('#f_phone', '01632 960 199');
  await app.page.fill('#f_boardCol', '#3182ba');
  await app.page.setInputFiles('#bds input[type=file]', {
    name: 'logo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(PNG, 'base64'),
  });
  await expect(app.page.locator('#bdsHead img')).toHaveCount(1);
  await expect(app.page.locator('#f_boardCol')).toHaveValue('#3182ba');
  await app.call('wzGo', 3);
  const rows = app.page.locator('#supPpl .ppl-r');
  /* one quiet line each; a click opens one person's boxes and closes the last */
  await expect(app.page.locator('#supPpl [data-f=name]:visible')).toHaveCount(0);
  await rows.nth(0).locator('summary').click();
  await rows.nth(0).locator('[data-f=board]').selectOption('Contact Second');
  await rows.nth(1).locator('summary').click();
  await expect(app.page.locator('#supPpl [data-f=name]:visible')).toHaveCount(1);
  await rows.nth(1).locator('[data-f=job]').fill('Glass Orders');
  await rows.nth(1).locator('[data-f=note]').fill('Ext. 12');
  await expect(rows.nth(1).locator('summary')).toContainText('Glass Orders');
  await rows.nth(1).locator('.up').click();
  await expect(rows.nth(0).locator('[data-f=name]')).toHaveValue('Person 21');
  await app.call('wzSave');
  const x = await app.page.evaluate(() => window.CRM.state.suppliers[1]);
  expect(x).toMatchObject({
    boardName: 'Example Glass',
    hours: 'Mon To Fri, 9am To 5pm',
    phone: '01632 960 199',
    boardCol: '#3182ba',
    contact: 'Person 21',
  });
  expect(x.boardLogo).toMatch(/^data:image\/(webp|png);base64,/);
  expect(x.people[0]).toMatchObject({ job: 'Glass Orders', note: 'Ext. 12', board: 'Show' });
  expect(x.people[1]).toMatchObject({ name: 'Person 20', board: 'Contact Second' });
});
